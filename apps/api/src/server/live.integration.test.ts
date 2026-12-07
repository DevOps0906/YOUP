import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AdminLiveEvent } from '@youp/core/contracts';
import { LiveBus, memorySource } from './live';
import { memoryDb, memoryTx } from './memory-db';

/**
 * 0004 트리거 → pg_notify → LISTEN → 기관별 전달을 메모리 DB(PGlite, 실제 마이그레이션)로 확인한다.
 * 명세 11 수용 기준: 인증이 생기면 콘솔 숫자가 5초 안에 바뀐다(여기서는 알림 도착 시간으로 본다).
 */
const ORG = '00000000-0000-0000-0000-0000000000a1';

function collect(bus: LiveBus, orgId: string) {
  const got: AdminLiveEvent[] = [];
  return { got, off: bus.subscribe(orgId, (e) => got.push(e)) };
}

// 메모리 DB 첫 부팅(마이그레이션 적용)은 다른 테스트와 겹치면 수 초 걸린다. 5초 기준은 부팅 뒤부터 잰다.
describe('live (memory DB)', { timeout: 60_000 }, () => {
  it('org_live_counters 증가가 같은 기관 구독자에게 5초 안에 도착한다', async () => {
    const bus = new LiveBus(memorySource);
    const { got, off } = collect(bus, ORG);
    const other = collect(bus, randomUUID());
    await off;
    await other.off;

    const started = Date.now();
    await memoryTx(async (db) => {
      await db.query(
        `insert into org_live_counters (org_id, metric, day, value) values ($1, 'checkins_today', seoul_today(), 1)
         on conflict (org_id, metric, day) do update set value = org_live_counters.value + 1, updated_at = now()`,
        [ORG],
      );
    });
    await expect.poll(() => got.length, { timeout: 5_000 }).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(got[0]).toMatchObject({ orgId: ORG, metric: 'checkins_today' });
    expect(got[0]?.value).toBeGreaterThan(0);
    expect(other.got).toEqual([]);

    (await off)();
    (await other.off)();
  });

  it('롤백된 변경은 알리지 않는다', async () => {
    const bus = new LiveBus(memorySource);
    const { got, off } = collect(bus, ORG);
    const unsubscribe = await off;
    await memoryTx(async (db) => {
      await db.query(
        `insert into org_live_counters (org_id, metric, day, value) values ($1, 'rollback_probe', seoul_today(), 1)`,
        [ORG],
      );
      throw new Error('rollback');
    }).catch(() => undefined);
    // 이어서 커밋되는 쿼리로 알림 처리 기회를 준 뒤 확인
    await memoryDb.query('select 1');
    await new Promise((r) => setTimeout(r, 100));
    expect(got.filter((e) => e.metric === 'rollback_probe')).toEqual([]);
    unsubscribe();
  });
});
