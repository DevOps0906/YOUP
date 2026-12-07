import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { setAuthClaims } from '../db';
import { HttpError } from '../errors';
import { memoryDb, memoryTx } from '../memory-db';
import { getAdminSurveys, getProfilePrefs, getSurvey, saveMbti, saveSurvey, updateProfilePrefs } from './survey';

/**
 * 명세 02·03 수용 기준을 시연용 메모리 DB(PGlite: 마이그레이션 + seed + demo)로 확인한다.
 * DB 함수(complete_survey·candidate_events)가 실제로 돈다.
 */
const ORG = '00000000-0000-0000-0000-0000000000a1';
const NBH_B = '00000000-0000-0000-0000-0000000000b2';
const VENUE_LIB = '00000000-0000-0000-0000-0000000000c1';
const EVENT_LIB = '00000000-0000-0000-0000-0000000000d1';
const ANSWERS = { q1: 'E', q2: 'S', q3: 'T', q4: 'J', q5: 'I', q6: 'N', q7: 'F', q8: 'P', q9: 'E', q10: 'N', q11: 'T', q12: 'P' } as const;

async function newYouth(): Promise<string> {
  const id = randomUUID();
  await memoryDb.query(`insert into auth.users (id) values ($1)`, [id]);
  await memoryDb.query(
    `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
     values ($1, '테스트', '25-29', 'kakao', $2, $3, 1)`,
    [id, ORG, NBH_B],
  );
  return id;
}

async function ledger(userId: string, reason: string): Promise<number[]> {
  const { rows } = await memoryDb.query<{ amount: number }>(
    `select amount from points_ledger where user_id = $1 and reason = $2::ledger_reason order by id`,
    [userId, reason],
  );
  return rows.map((r) => r.amount);
}

describe('설문 · MBTI (메모리 DB)', { timeout: 120_000 }, () => {
  let A: string;

  beforeAll(async () => {
    A = await newYouth();
  }, 120_000);

  it('MBTI 12문항 → 유형 + 300P 1회, 다시 하거나 직접 고쳐도 0P', async () => {
    const first = await memoryTx((db) => saveMbti(db, A, { source: 'test', answers: ANSWERS }));
    expect(first.type).toBe('ENTP');
    expect(first.awarded).toBe(300);
    expect(first.axisScores).toMatchObject({ E: 2, I: 1, N: 2, T: 2, P: 2 });

    const again = await memoryTx((db) => saveMbti(db, A, { source: 'test', answers: { ...ANSWERS, q1: 'I', q9: 'I' } }));
    expect(again.type).toBe('INTP');
    expect(again.awarded).toBe(0);
    const manual = await memoryTx((db) => saveMbti(db, A, { source: 'manual', type: 'ISFJ' }));
    expect(manual.type).toBe('ISFJ');
    expect(manual.awarded).toBe(0);
    expect(await ledger(A, 'mbti_test')).toEqual([300]);

    const prefs = await getProfilePrefs(memoryDb, A);
    expect(prefs.surveys.mbti).toBe(true);
    expect(prefs.mbti?.type).toBe('ISFJ');
  });

  it('MBTI 문항이 빠지면 BAD_REQUEST', async () => {
    const { q12: _skip, ...partial } = ANSWERS;
    await expect(memoryTx((db) => saveMbti(db, A, { source: 'test', answers: partial }))).rejects.toBeInstanceOf(HttpError);
  });

  it('생활 설문 3번 ‘걸어서 15분 안’ → 1단계 후보에서 걸어서 15분 넘는 곳이 빠진다, 건너뛴 문항은 상관없음', async () => {
    const B = await newYouth();
    // [동네 B] → [구립도서관] 걸어서 20분
    await memoryDb.query(
      `insert into travel_estimates (neighborhood_id, venue_id, mode, minutes, transfers, fare_round_trip)
       values ($1, $2, 'walk', 20, 0, 0) on conflict do nothing`,
      [NBH_B, VENUE_LIB],
    );
    const candidates = async () =>
      (await memoryDb.query<{ event_id: string }>(`select event_id from candidate_events($1)`, [B])).rows.map((r) => r.event_id);
    expect(await candidates()).toContain(EVENT_LIB);

    const saved = await memoryTx((db) =>
      saveSurvey(db, B, 'life', { answers: { distance: 'walk15', budget: null }, toggles: ['climate_card'], complete: true }),
    );
    expect(saved).toEqual({ completed: true, awarded: 300 });
    expect(await candidates()).not.toContain(EVENT_LIB);

    const pref = await memoryDb.query(`select max_travel, monthly_budget, time_slot, has_climate_card from user_preferences where user_id = $1`, [B]);
    expect(pref.rows[0]).toEqual({ max_travel: 'walk15', monthly_budget: null, time_slot: 'any', has_climate_card: true });

    const detail = await getSurvey(memoryDb, B, 'life');
    expect(detail.completed).toBe(true);
    expect(detail.answers).toEqual({ distance: 'walk15' });
    expect(detail.toggles).toEqual(['climate_card']);

    const fixed = await memoryTx((db) => saveSurvey(db, B, 'life', { answers: { distance: 'any' }, complete: true }));
    expect(fixed.awarded).toBe(0);
    expect(await candidates()).toContain(EVENT_LIB);
    expect(await ledger(B, 'life_survey')).toEqual([300]);
  });

  it('상태 체크 3문항 → 100P, 같은 달 다시 하면 0P, 덜 고르면 완료 안 됨', async () => {
    const C = await newYouth();
    await expect(
      memoryTx((db) => saveSurvey(db, C, 'status_check', { answers: { went_out: 'rare' }, complete: true })),
    ).rejects.toBeInstanceOf(HttpError);
    const answers = { went_out: 'sometimes', new_activity: '1', next_month: 'more' };
    expect(await memoryTx((db) => saveSurvey(db, C, 'status_check', { answers, complete: true }))).toEqual({ completed: true, awarded: 100 });
    expect(await memoryTx((db) => saveSurvey(db, C, 'status_check', { answers, complete: true }))).toEqual({ completed: true, awarded: 0 });
    expect(await ledger(C, 'status_check')).toEqual([100]);
  });

  it('PUT /api/survey/mbti 는 받지 않는다', async () => {
    await expect(memoryTx((db) => saveSurvey(db, A, 'mbti', { answers: {} }))).rejects.toBeInstanceOf(HttpError);
  });

  it('첫 화면: 관심·오늘의 방식 저장', async () => {
    const r = await memoryTx((db) => updateProfilePrefs(db, A, { todayMode: 2, interests: ['book', 'walk', 'book'] }));
    expect(r.todayMode).toBe(2);
    expect(r.interests).toEqual(['book', 'walk']);
    const r2 = await memoryTx((db) => updateProfilePrefs(db, A, { interests: [] }));
    expect(r2).toMatchObject({ todayMode: 2, interests: [] });
  });

  it('콘솔 집계: 5명 이상만 숫자, 아니면 null', async () => {
    const OP = randomUUID();
    await memoryDb.query(`insert into auth.users (id) values ($1)`, [OP]);
    await memoryDb.query(`insert into org_members (org_id, user_id, role) values ($1, $2, 'viewer')`, [ORG, OP]);
    const r = await memoryTx(async (db) => {
      await setAuthClaims(db, OP);
      return getAdminSurveys(db, { userId: OP, orgId: ORG, role: 'viewer' });
    });
    expect(r.totals.mbtiUsers).toBeGreaterThanOrEqual(8);
    expect(r.mbtiAxes.map((a) => a.axis)).toEqual(['EI', 'SN', 'TF', 'JP']);
    // 시연 데이터 E 2명(숨김) · I 7명 → 합계로 E를 되짚지 못하게 I도 숨김
    expect(r.mbtiAxes[0]!.letters.map((l) => l.users)).toEqual([null, null]);
    const distance = r.questions.find((q) => q.code === 'distance')!;
    expect(distance.options.map((o) => o.value)).toEqual(['walk15', 'bus1', 'any']);
    for (const q of r.questions) for (const o of q.options) expect(o.users === null || o.users >= 5).toBe(true);
    // 보조 숨김: 어느 묶음에도 숨긴 칸이 정확히 1개인 경우는 없다
    const groups = [...r.mbtiAxes.map((a) => a.letters.map((l) => l.users)), ...r.questions.map((q) => q.options.map((o) => o.users))];
    for (const g of groups) expect(g.filter((v) => v === null).length).not.toBe(1);
    expect(r.questions.some((q) => q.options.some((o) => o.users !== null))).toBe(true);
  });
});
