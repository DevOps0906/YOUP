import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Db } from '../db';
import { mapPgError } from '../errors';
import { memoryTx } from '../memory-db';
import { submitFeedback } from './checkin';
import { applyToEvent, cancelApplication, getDiary, getLadder, getNextStep, getTravelCost, listApplications } from './journey';

/**
 * PGlite(메모리 DB)에 0001 + seed + 시연 데이터를 올려 실제 SQL로 확인한다.
 * 각 테스트는 트랜잭션 안에서 돌고 끝에 일부러 실패시켜 rollback 한다.
 */
const ORG = '00000000-0000-0000-0000-0000000000a1';
const NBH_A = '00000000-0000-0000-0000-0000000000b1';
const EV_WALK = '00000000-0000-0000-0000-0000000000d1'; // 1단계 · 걸어서 8분
const EV_BUS = '00000000-0000-0000-0000-0000000000d2'; // 2단계 · 버스 15분 · 왕복 3,000원
const EV_ONLINE = '00000000-0000-0000-0000-0000000000d3';
const SITE_WALK = '00000000-0000-0000-0000-0000000000e1';

class Rollback extends Error {}

async function inTx(fn: (db: Db) => Promise<void>): Promise<void> {
  await expect(
    memoryTx(async (db) => {
      await fn(db);
      throw new Rollback();
    }),
  ).rejects.toBeInstanceOf(Rollback);
}

async function youth(db: Db, stage = 1, climate = false): Promise<string> {
  const id = randomUUID();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  await db.query(
    `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id, current_stage)
     values ($1, '[테스트]', '25-29', 'kakao', $2, $3, $4)`,
    [id, ORG, NBH_A, stage],
  );
  if (climate) await db.query('insert into user_preferences (user_id, has_climate_card) values ($1, true)', [id]);
  return id;
}

async function okCheckin(db: Db, userId: string, eventId: string, daysAgo: number): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into checkins (user_id, event_id, qr_site_id, token_step, device_id, local_date, status)
     values ($1, $2, $3, $4::bigint, 'itest', seoul_today() - $5::int, 'ok') returning id`,
    [userId, eventId, SITE_WALK, daysAgo, daysAgo],
  );
  return rows[0]!.id;
}

describe('명세 06 · 09 (PGlite)', { timeout: 120_000 }, () => {
  it('2단계 이동 비용: 버스 15분 · 왕복 3,000원 · 받는 포인트 · 보전 안내', async () => {
    await inTx(async (db) => {
      const u = await youth(db);
      const r = await getTravelCost(db, u, EV_BUS);
      expect(r.travel).toMatchObject({ mode: 'bus', minutes: 15, fareRoundTrip: 3000, baseFareOneWay: 1500, estimated: true });
      expect(r.event.rewardPoints).toBe(1000);
      expect(r.subsidyNotice).toBe(true);
      expect(r.totalCostWon).toBe(3000);
    });
  });

  it('기후동행카드가 있으면 교통비 0원', async () => {
    await inTx(async (db) => {
      const u = await youth(db, 1, true);
      const r = await getTravelCost(db, u, EV_BUS);
      expect(r.travel?.fareRoundTrip).toBe(0);
      expect(r.travel?.fareRoundTripRegular).toBe(3000);
      expect(r.travel?.climateCardApplied).toBe(true);
    });
  });

  it('온라인 행사는 이동 정보 없이 이유만', async () => {
    await inTx(async (db) => {
      const u = await youth(db);
      const r = await getTravelCost(db, u, EV_ONLINE);
      expect(r.travel).toBeNull();
      expect(r.unavailableReason).toBe('online');
    });
  });

  it('신청 → 중복 ALREADY_APPLIED → 취소(cancelled) → 다시 취소 NOT_APPLIED → 재신청', async () => {
    await inTx(async (db) => {
      const u = await youth(db);
      const a = await applyToEvent(db, u, EV_BUS);
      expect(a.status).toBe('applied');
      // 시연 데이터가 행사 날짜를 오늘 기준으로 옮기므로 기대값도 DB에서 계산한다
      const { rows } = await db.query<{ d: string; until: Date }>(
        `select (starts_at at time zone 'Asia/Seoul')::date::text as d,
                (date_trunc('day', starts_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') - interval '1 day' + interval '24 hours' - interval '24 hours' as until
           from events where id = $1`,
        [EV_BUS],
      );
      expect(a.eventDate).toBe(rows[0]!.d);
      expect(typeof a.freeCancelUntil).toBe('string');
      await expect(applyToEvent(db, u, EV_BUS)).rejects.toMatchObject({ code: 'ALREADY_APPLIED' });

      const c = await cancelApplication(db, u, EV_BUS);
      expect(c.status).toBe('cancelled');
      await expect(cancelApplication(db, u, EV_BUS)).rejects.toMatchObject({ code: 'NOT_APPLIED' });
      await expect(cancelApplication(db, u, EV_WALK)).rejects.toMatchObject({ code: 'NOT_APPLIED' });

      expect((await applyToEvent(db, u, EV_BUS)).status).toBe('applied');
      const list = await listApplications(db, u);
      expect(list.items.map((i) => i.eventId)).toEqual([EV_BUS]);
    });
  });

  it('없는 행사 신청 → NOT_FOUND', async () => {
    await inTx(async (db) => {
      const u = await youth(db);
      await expect(applyToEvent(db, u, randomUUID())).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
  });

  it('좋았어요 2번 → 다음 걸음 step_up(같은 단계 1 + 한 칸 위 1)', async () => {
    await inTx(async (db) => {
      const u = await youth(db, 1);
      const c1 = await okCheckin(db, u, EV_WALK, 3);
      const c2 = await okCheckin(db, u, EV_WALK, 1);
      await submitFeedback(db, u, { checkinId: c1, choice: 'good' });
      expect((await getNextStep(db, u)).case).toBe('same');
      await submitFeedback(db, u, { checkinId: c2, choice: 'good' });
      const next = await getNextStep(db, u);
      expect(next.case).toBe('step_up');
      const alt = next.items.find((i) => i.role === 'alt');
      expect(alt?.event.stage).toBe(2);
      expect(next.items.map((i) => i.event.id)).not.toContain(EV_WALK);
    });
  });

  it('조금 힘들었어요 → 단계 −1, 다음 걸음 easier + 다이어리에 기록', async () => {
    await inTx(async (db) => {
      const u = await youth(db, 1);
      const c1 = await okCheckin(db, u, EV_WALK, 0);
      await submitFeedback(db, u, { checkinId: c1, choice: 'hard', comment: '사람이 많았어요' });
      const next = await getNextStep(db, u);
      expect(next.case).toBe('easier');
      expect(next.currentStage).toBe(0);
      expect(next.items.every((i) => i.event.stage === 0)).toBe(true);

      const diary = await getDiary(db, u, undefined);
      expect(diary.stats.totalCheckins).toBe(1);
      expect(diary.entries[0]).toMatchObject({ eventId: EV_WALK, choice: 'hard', comment: '사람이 많았어요' });
      expect(diary.stageChanges[0]).toMatchObject({ fromStage: 1, toStage: 0, ruleCode: 'hard_once' });
      expect(diary.stageCounts.find((s) => s.stage === 1)?.count).toBe(1);
    });
  });

  it('기록 0건 다이어리', async () => {
    await inTx(async (db) => {
      const u = await youth(db);
      const d = await getDiary(db, u, '2026-01');
      expect(d.month).toBe('2026-01');
      expect(d.stats.totalCheckins).toBe(0);
      expect(d.entries).toEqual([]);
      expect(d.stageCounts).toHaveLength(5);
    });
  });

  it('사다리: 단계별 인원은 5명 미만이면 null, 포인트는 point_rules', async () => {
    await inTx(async (db) => {
      const ladder = await getLadder(db, { userId: randomUUID(), orgId: ORG, role: 'admin' });
      expect(ladder.stages).toHaveLength(5);
      expect(ladder.stages.find((s) => s.stage === 1)?.users).toBeGreaterThanOrEqual(5); // 시연 청년 8명이 1단계
      expect(ladder.stages.find((s) => s.stage === 3)?.users).toBeNull();
      expect(ladder.stages.find((s) => s.stage === 2)).toMatchObject({ pointsMin: 1000, pointsMax: 1000 });
    });
  });

  it('PATCH 경로가 쓰는 unique 매핑은 그대로', () => {
    expect(mapPgError({ code: '23505' }, { uniqueViolation: 'ALREADY_APPLIED' })).toBe('ALREADY_APPLIED');
  });
});
