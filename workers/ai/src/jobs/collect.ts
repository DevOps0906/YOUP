import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { runAgent, type AgentDeps, type AgentRun } from '../agents/orchestrator';
import { withTx, type Db } from '../db';
import { extractJson } from '../providers/llm';
import { COLLECT_PROMPT_VERSION, COLLECT_SYSTEM, collectUser, ruleCollect, validateCollect, type CollectOutput } from '../prompts/collect';
import { burdenRubric, burdenScore, contentHash, parseNotice, ruleKind, stageFor, type ParsedNotice } from './notice';

/**
 * 행사 수집 (1시간 · 소형 모델 · 원문 저장 L1 · 게시 L2).
 * 지금은 실제 외부 수집 대신 fixtures/notices.json 공지 원문을 읽는다.
 * 원문은 event_sources에 그대로(같은 content_hash면 건너뜀), 행사는 승인 대기로 만들고 게시는 승인함 제안.
 * 공지 1건 = 트랜잭션 1개 (원문만 저장되고 행사가 빠지는 일이 없게).
 */
export const Notice = z.object({
  sourceType: z.enum(['culture_portal', 'public_data_api', 'district_notice', 'foundation_notice', 'center_mission', 'agency_link', 'manual']),
  url: z.string().url().nullable(),
  orgId: z.string(),
  venueId: z.string().nullable(),
  rawText: z.string().min(10),
});
export type Notice = z.infer<typeof Notice>;

export function loadFixtureNotices(): Notice[] {
  const raw = readFileSync(new URL('./fixtures/notices.json', import.meta.url), 'utf8');
  return z.array(Notice).parse(JSON.parse(raw));
}

async function classify(run: AgentRun, raw: string, parsed: ParsedNotice): Promise<{ value: CollectOutput; viaLlm: boolean; notes: string[] }> {
  const fallback = ruleCollect(parsed);
  try {
    const res = await run.llm.complete({
      tier: 'small',
      promptVersion: COLLECT_PROMPT_VERSION,
      system: COLLECT_SYSTEM,
      user: collectUser(raw),
      maxTokens: 300,
      mock: () => JSON.stringify(fallback),
    });
    const v = validateCollect(extractJson(res.text), parsed);
    if (v.ok) return { value: v.value, viaLlm: true, notes: v.notes };
  } catch {
    // LLM 실패·상한 → 규칙 기반
  }
  return { value: fallback, viaLlm: false, notes: [] };
}

/** 단계별 기본 포인트는 point_rules(stageN.amount_min)에서 읽는다 (금액을 코드에 박지 않는다) */
async function stagePoints(db: Db): Promise<Map<number, number>> {
  const { rows } = await db.query<{ code: string; amount_min: number }>(
    `select code, amount_min from point_rules where code in ('stage0', 'stage1', 'stage2', 'stage3')`,
  );
  return new Map(rows.map((r) => [Number(r.code.slice(5)), r.amount_min]));
}

type NoticeOutcome = 'duplicate' | 'denied' | 'stored' | 'proposed';

async function storeNotice(
  run: AgentRun,
  tx: Db,
  notice: Notice,
  hash: string,
  parsed: ParsedNotice,
  cls: CollectOutput,
  llm: { used: boolean; kind: string; notes: string[] },
  points: Map<number, number>,
): Promise<NoticeOutcome> {
  const rubric = burdenRubric(parsed);
  const score = burdenScore(rubric);
  const stage = stageFor(cls.kind, score);
  const reward = points.get(stage);
  if (reward === undefined) throw new Error(`point_rules stage${stage} missing`);

  // L1: 원문 저장 (실행 후 보고)
  const saved: { id: string | null } = { id: null };
  const store = await run.act(
    {
      action: 'event_sources.store',
      orgId: notice.orgId,
      targetType: 'event_source',
      targetId: hash.slice(0, 16),
      detail: { sourceType: notice.sourceType, llm: llm.used, notes: llm.notes },
      execute: async () => {
        const ins = await tx.query<{ id: string }>(
          `insert into event_sources (source_type, url, raw_text, extracted, content_hash)
           values ($1::source_type, $2, $3, $4::jsonb, $5)
           on conflict (content_hash) do nothing
           returning id`,
          [
            notice.sourceType,
            notice.url,
            notice.rawText,
            JSON.stringify({
              date: { startsAt: parsed.startsAt, endsAt: parsed.endsAt },
              place: parsed.place,
              cost: parsed.costWon,
              apply: parsed.requiresApplication,
              capacity: parsed.capacity,
              classify: { ...cls, llmKind: llm.kind, notes: llm.notes },
              promptVersion: COLLECT_PROMPT_VERSION,
            }),
            hash,
          ],
        );
        saved.id = ins.rows[0]?.id ?? null;
      },
    },
    tx,
  );
  if (store.outcome === 'denied') return 'denied';
  const sourceId = saved.id;
  if (!sourceId) return 'duplicate';

  // 행사는 승인 대기로 만든다 (청년 앱에는 published만 보인다). 값은 원문에서 코드가 뽑은 그대로.
  const ev = await tx.query<{ id: string }>(
    `insert into events (org_id, venue_id, source_id, title, kind, categories, stage, burden_score, burden_rubric,
                         starts_at, ends_at, cost_won, capacity, requires_application, online_url, reward_points,
                         status, created_by_agent)
     values ($1, $2, $3, $4, $5::event_kind, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14, $15, $16, 'pending_approval', 'collector')
     returning id`,
    [
      notice.orgId,
      cls.kind === 'online' ? null : notice.venueId,
      sourceId,
      cls.title,
      cls.kind,
      cls.categories,
      stage,
      score,
      JSON.stringify(rubric),
      parsed.startsAt,
      parsed.endsAt,
      parsed.costWon ?? 0,
      parsed.capacity,
      parsed.requiresApplication ?? false,
      parsed.onlineUrl,
      reward,
    ],
  );
  const eventId = ev.rows[0]?.id;
  if (!eventId) throw new Error('events insert failed');

  // L2: 게시는 승인함 제안
  const pub = await run.act(
    {
      action: 'events.publish',
      orgId: notice.orgId,
      targetType: 'event',
      targetId: eventId,
      proposal: {
        kind: 'event_publish',
        title: `공지 「${cls.title}」 게시`,
        rationale: `원문에서 일시·장소·비용을 그대로 옮겼어요. 부담도 ${score}(말할 일 ${rubric.talk} · 인원 ${rubric.crowd} · 시간 ${rubric.duration} · 신청 ${rubric.apply}).`,
        payload: {
          eventId,
          sourceId,
          title: cls.title,
          stage,
          cost_won: parsed.costWon ?? 0,
          reward_points: reward,
          starts_at: parsed.startsAt,
          source: notice.sourceType,
        },
        impact: `${stage}단계 활동이 1개 늘어요`,
      },
    },
    tx,
  );
  return pub.outcome === 'proposed' ? 'proposed' : 'stored';
}

export interface CollectResult {
  summary: string;
  checked: number;
  stored: number;
  duplicates: number;
  proposed: number;
  /** LLM kind가 코드 판정과 달라 코드 값을 쓴 건수 */
  kindMismatch: number;
  /** LLM 제목이 원문 제목과 달라 원문 제목으로 바꾼 건수 */
  titleReplaced: number;
}

export async function collectJob(deps: AgentDeps, notices: Notice[] = loadFixtureNotices()): Promise<CollectResult & { runId: number }> {
  return runAgent(deps, 'collector', async (run) => {
    const points = await stagePoints(deps.db);
    let stored = 0;
    let duplicates = 0;
    let proposed = 0;
    let kindMismatch = 0;
    let titleReplaced = 0;

    for (const notice of notices) {
      const hash = contentHash(notice.rawText);
      const dup = await deps.db.query(`select 1 from event_sources where content_hash = $1`, [hash]);
      if ((dup.rowCount ?? 0) > 0) {
        duplicates++;
        continue;
      }
      const parsed = parseNotice(notice.rawText);
      const { value, viaLlm, notes } = await classify(run, notice.rawText, parsed);
      // 종류·단계·보상은 코드 판정만 쓴다. LLM kind는 참고(불일치면 기록)
      const cls: CollectOutput = { ...value, kind: ruleKind(parsed) };
      if (notes.includes('kind_mismatch')) kindMismatch++;
      if (notes.includes('title_replaced')) titleReplaced++;
      const llm = { used: viaLlm, kind: value.kind, notes };
      const outcome = await withTx(deps.db, (tx) => storeNotice(run, tx, notice, hash, parsed, cls, llm, points));
      if (outcome === 'duplicate') duplicates++;
      if (outcome === 'stored' || outcome === 'proposed') stored++;
      if (outcome === 'proposed') proposed++;
    }

    const adjusted = [
      kindMismatch ? `분류 불일치 ${kindMismatch}건(코드 값 사용)` : '',
      titleReplaced ? `제목 원문 대체 ${titleReplaced}건` : '',
    ].filter(Boolean);
    return {
      summary: [
        `공지 ${notices.length}건 확인 · 새 원문 ${stored}건 저장(L1) · 중복 ${duplicates}건 · 게시 제안 ${proposed}건(L2)`,
        ...adjusted,
      ].join(' · '),
      checked: notices.length,
      stored,
      duplicates,
      proposed,
      kindMismatch,
      titleReplaced,
    };
  });
}
