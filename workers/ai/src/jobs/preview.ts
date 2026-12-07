import { runAgent, type AgentDeps, type AgentRun } from '../agents/orchestrator';
import { withTx } from '../db';
import { extractJson } from '../providers/llm';
import {
  PREVIEW_KEYS,
  PREVIEW_PROMPT_VERSION,
  PREVIEW_SYSTEM,
  previewUser,
  rulePreview,
  validatePreview,
  type PreviewOutput,
} from '../prompts/preview';
import { parseNotice } from './notice';

/**
 * 현장 미리보기 초안 (새 행사마다 · 상위 모델 · L2).
 * 원문이 있고 미리보기가 없는 행사에 4문항 + 근거 초안(status='draft')을 만든다. 초안은 청년 앱에 보이지 않는다.
 * 이미 게시된 행사면 반영을 승인함에 제안(preview_publish). 승인 대기 행사는 게시 제안이 승인될 때 함께 반영된다.
 */
interface Target {
  id: string;
  org_id: string;
  title: string;
  status: string;
  raw_text: string;
  url: string | null;
}

async function draft(run: AgentRun, raw: string): Promise<{ value: PreviewOutput; model: string; viaLlm: boolean }> {
  const fallback = rulePreview(parseNotice(raw));
  try {
    const res = await run.llm.complete({
      tier: 'large',
      promptVersion: PREVIEW_PROMPT_VERSION,
      system: PREVIEW_SYSTEM,
      user: previewUser(raw),
      maxTokens: 800,
      mock: () => JSON.stringify(fallback),
    });
    const v = validatePreview(extractJson(res.text), raw);
    if (v.ok) return { value: v.value, model: res.model, viaLlm: true };
  } catch {
    // LLM 실패·월 상한 → 규칙 기반
  }
  return { value: fallback, model: `rules@${PREVIEW_PROMPT_VERSION}`, viaLlm: false };
}

export interface PreviewResult {
  summary: string;
  drafted: number;
  viaLlm: number;
  proposed: number;
}

export async function previewJob(deps: AgentDeps, limit = 10): Promise<PreviewResult & { runId: number }> {
  return runAgent(deps, 'previewer', async (run) => {
    const { rows } = await deps.db.query<Target>(
      `select e.id, e.org_id, e.title, e.status::text as status, s.raw_text, s.url
         from events e
         join event_sources s on s.id = e.source_id
         left join event_previews p on p.event_id = e.id
        where p.event_id is null and e.status in ('draft', 'pending_approval', 'published')
        order by e.created_at
        limit $1`,
      [limit],
    );
    let viaLlm = 0;
    let proposed = 0;
    for (const t of rows) {
      const d = await draft(run, t.raw_text);
      if (d.viaLlm) viaLlm++;
      const evidence = Object.fromEntries(
        PREVIEW_KEYS.map((k) => [k, t.url ? { quote: d.value[k].quote, url: t.url } : { quote: d.value[k].quote }]),
      );
      const outcome = await withTx(deps.db, async (tx) => {
        await tx.query(
          `insert into event_previews (event_id, entry, duration, crowd, talk, evidence, model, status)
           values ($1, $2, $3, $4, $5, $6::jsonb, $7, 'draft')
           on conflict (event_id) do nothing`,
          [t.id, d.value.entry.text, d.value.duration.text, d.value.crowd.text, d.value.talk.text, JSON.stringify(evidence), d.model],
        );
        if (t.status !== 'published') return null;
        return run.act(
          {
            action: 'events.publish',
            orgId: t.org_id,
            targetType: 'event',
            targetId: t.id,
            proposal: {
              kind: 'preview_publish',
              title: `「${t.title}」 현장 미리보기 반영`,
              rationale: '원문 문장을 근거로 입장·시간·인원·말할 일 4문항 초안을 만들었어요. 근거 인용은 원문과 대조했어요.',
              payload: { eventId: t.id, preview: d.value, model: d.model },
              impact: '청년 앱 현장 미리보기에 4문항이 보여요',
            },
          },
          tx,
        );
      });
      if (outcome?.outcome === 'proposed') proposed++;
    }
    return {
      summary: `미리보기 초안 ${rows.length}건 · 근거 검증 통과(LLM) ${viaLlm}건 · 규칙 대체 ${rows.length - viaLlm}건 · 반영 제안 ${proposed}건(L2)`,
      drafted: rows.length,
      viaLlm,
      proposed,
    };
  });
}
