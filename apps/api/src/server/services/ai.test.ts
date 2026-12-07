import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operator } from '../auth';
import { memoryDb } from '../memory-db';
import {
  distanceFact,
  dismissRecommendation,
  getAdminAgents,
  getRecommendWhy,
  habitFact,
  listAdminEvents,
  mbtiFact,
  modeFact,
  monthlyBudget,
  surveyFact,
  updateEventPreview,
} from './ai';

const ORG = '00000000-0000-0000-0000-0000000000a1';
const D1 = '00000000-0000-0000-0000-0000000000d1';
const D4 = '00000000-0000-0000-0000-0000000000d4';
/** 시연 청년 2 (동네 A → 도서관 걸어서 8분, 지난 2주 인증 5번) */
const YOUTH = '00000000-0000-0000-0000-000000000102';

describe('추천 이유 근거 문장 (코드)', () => {
  it('오늘의 방식 · 성향 · 설문 · 4주 · 거리', () => {
    expect(modeFact(0)).toContain('0단계');
    expect(modeFact(2)).toBe('방식 2 · 2단계 활동까지');
    expect(mbtiFact(null)).toBe('아직 성향 테스트 전이에요');
    expect(mbtiFact('ISFP')).toBe('ISFP · 혼자 천천히가 편한 편 · 그날 기분대로 정하는 편');
    expect(surveyFact({ max_travel: 'walk15', monthly_budget: 0, crowd_tolerance: 'quiet', talk_tolerance: 'none' })).toBe(
      '걸어서 15분 안 · 무료만 · 한산한 곳',
    );
    expect(surveyFact({ max_travel: null, monthly_budget: null, crowd_tolerance: null, talk_tolerance: null })).toBe('아직 답하지 않았어요');
    expect(habitFact(0, null, 0)).toBe('최근 4주 참여 기록이 없어요');
    expect(habitFact(3, 'exhibition', 2)).toBe('참여 3번 · 전시 2번');
    expect(distanceFact({ kind: 'class', cost_won: 5000, t_mode: 'bus', t_minutes: 15, t_fare: 3000 })).toBe(
      '버스 15분 · 왕복 교통비 3,000원 · 참가비 5,000원',
    );
    expect(distanceFact({ kind: 'online', cost_won: 0, t_mode: null, t_minutes: null, t_fare: null })).toBe('온라인 · 이동 없음 · 참가비 무료');
  });

  it('LLM_MONTHLY_BUDGET_KRW 해석', () => {
    expect(monthlyBudget(undefined)).toBeNull();
    expect(monthlyBudget('abc')).toBeNull();
    expect(monthlyBudget('0')).toBeNull();
    expect(monthlyBudget(' 50000 ')).toBe(50_000);
  });
});

/** 시연 메모리 DB(PGlite: 마이그레이션 + seed + demo)에 실제 SQL을 돌린다 */
describe('AI API (메모리 DB)', () => {
  const OP = randomUUID();
  const OTHER_OP = randomUUID();
  let op: Operator;
  let other: Operator;

  beforeAll(async () => {
    const OTHER_ORG = randomUUID();
    await memoryDb.query(`insert into auth.users (id) values ($1), ($2)`, [OP, OTHER_OP]);
    await memoryDb.query(`insert into orgs (id, name, kind, region) values ($1, '[다른 기관]', 'youth_center', '[다른 구]')`, [OTHER_ORG]);
    await memoryDb.query(`insert into org_members (org_id, user_id, role) values ($1, $2, 'manager'), ($3, $4, 'admin')`, [
      ORG,
      OP,
      OTHER_ORG,
      OTHER_OP,
    ]);
    op = { userId: OP, orgId: ORG, role: 'manager' };
    other = { userId: OTHER_OP, orgId: OTHER_ORG, role: 'admin' };
  }, 120_000);

  it('GET /api/recommend/why: 코드가 만든 사실 5개 + 단계 위치 + why_view 기록', async () => {
    const res = await getRecommendWhy(memoryDb, YOUTH, D1);
    expect(res.event.id).toBe(D1);
    expect(res.reasonSource).toBe('rules');
    expect(res.reason).toBe('걸어서 8분 · 무료 · +500P');
    expect(res.facts.map((f) => f.key)).toEqual(['mode', 'mbti', 'survey', 'habit', 'distance']);
    expect(res.facts.find((f) => f.key === 'distance')?.value).toBe('걸어서 8분 · 왕복 교통비 무료 · 참가비 무료');
    expect(res.facts.find((f) => f.key === 'habit')?.value).toMatch(/^참여 \d+번 · 전시 \d+번$/);
    expect(res.stage).toEqual({ current: 1, event: 1 });
    const log = await memoryDb.query(`select 1 from activity_log where user_id = $1 and type = 'why_view' and event_id = $2`, [YOUTH, D1]);
    expect(log.rowCount).toBeGreaterThan(0);
  });

  it('저장된 추천이 있으면 그 이유 한 줄(stored)', async () => {
    await memoryDb.query(
      `insert into recommendations (user_id, rec_date, rank, event_id, reason, model) values ($1, seoul_today(), 1, $2, '조용히 둘러보기 좋아요', 'test')`,
      [YOUTH, D1],
    );
    const res = await getRecommendWhy(memoryDb, YOUTH, D1);
    expect(res).toMatchObject({ reason: '조용히 둘러보기 좋아요', reasonSource: 'stored' });
  });

  it('게시 전(승인 대기) 행사는 NOT_FOUND', async () => {
    await expect(getRecommendWhy(memoryDb, YOUTH, D4)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('맞지 않아요: dismiss 1건만 · 오늘 추천에서 빠짐 · 다음 후보에서 빠짐', async () => {
    await dismissRecommendation(memoryDb, YOUTH, { eventId: D1, reason: 'far' });
    await dismissRecommendation(memoryDb, YOUTH, { eventId: D1, reason: 'far' });
    const logs = await memoryDb.query<{ reason: string }>(
      `select meta->>'reason' as reason from activity_log where user_id = $1 and type = 'dismiss' and event_id = $2`,
      [YOUTH, D1],
    );
    expect(logs.rows).toEqual([{ reason: 'far' }]);
    const rec = await memoryDb.query(`select 1 from recommendations where user_id = $1 and rec_date = seoul_today() and event_id = $2`, [
      YOUTH,
      D1,
    ]);
    expect(rec.rowCount).toBe(0);
    const cands = await memoryDb.query<{ event_id: string }>(`select event_id from candidate_events($1)`, [YOUTH]);
    expect(cands.rows.map((r) => r.event_id)).not.toContain(D1);
    await expect(dismissRecommendation(memoryDb, YOUTH, { eventId: D4, reason: 'far' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('GET /api/admin/events: 승인 대기 먼저 · 원문 · 미리보기 초안 · 루브릭', async () => {
    const res = await listAdminEvents(memoryDb, op);
    expect(res.items[0]).toMatchObject({ id: D4, status: 'pending_approval', createdByAgent: 'collector' });
    expect(res.items[0]?.source?.rawText).toContain('겨울 골목 사진 산책');
    expect(res.items[0]?.preview?.status).toBe('draft');
    expect(res.items[0]?.burdenRubric).toEqual({ talk: 0, crowd: 0, duration: 1, apply: 0 });
    expect(res.previewStats.total).toBeGreaterThanOrEqual(3);
    expect((await listAdminEvents(memoryDb, other)).items).toEqual([]);
  });

  it('PATCH 미리보기: status=edited · 근거 유지 · 감사 로그 · 다른 기관은 NOT_FOUND', async () => {
    const body = { entry: '신청 없이 도서관 정문 앞으로 가요.', duration: '한 시간 반 정도 걸어요.', crowd: '혼자 걸어요.', talk: '말할 일은 없어요. 지도만 받아요.' };
    const preview = await updateEventPreview(memoryDb, op, D4, body);
    expect(preview).toMatchObject({ ...body, status: 'edited' });
    expect(preview.editedAt).not.toBeNull();
    expect(preview.evidence.entry?.quote).toBe('신청: 필요 없음');
    const audit = await memoryDb.query<{ detail: { fields: string[] } }>(
      `select detail from audit_log where action = 'preview.edit' and target_id = $1 and actor_id = $2`,
      [D4, OP],
    );
    expect(audit.rows[0]?.detail.fields).toEqual(['entry', 'crowd']);
    const stats = (await listAdminEvents(memoryDb, op)).previewStats;
    expect(stats.edited).toBeGreaterThanOrEqual(1);
    await expect(updateEventPreview(memoryDb, other, D4, body)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    // 원문 값은 그대로
    const ev = await memoryDb.query<{ cost_won: number; reward_points: number }>(`select cost_won, reward_points from events where id = $1`, [D4]);
    expect(ev.rows[0]).toEqual({ cost_won: 0, reward_points: 300 });
  });

  it('GET /api/admin/agents: 권한 · 마지막 실행 · 이번 달 비용과 상한', async () => {
    const res = await getAdminAgents(memoryDb, 1000);
    const recommender = res.agents.find((a) => a.code === 'recommender');
    expect(recommender?.permissions).toEqual([{ action: 'recommendations.generate', level: 'L0' }]);
    expect(recommender?.lastRun?.status).toBe('ok');
    expect(res.monthCostWon).toBe(res.agents.reduce((s, a) => s + a.monthCostWon, 0));
    expect(res.overBudget).toBe(res.monthCostWon >= 1000);
    expect(res.recentRuns.length).toBeGreaterThan(0);
    expect(res.month).toMatch(/^\d{4}-\d{2}$/);
    expect((await getAdminAgents(memoryDb, null)).overBudget).toBe(false);
  });
});
