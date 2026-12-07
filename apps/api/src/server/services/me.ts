import {
  AttendanceMonthQuery,
  LedgerReason,
  type AttendanceMonthResponse,
  type MeResponse,
  type PointsResponse,
} from '@youp/core/contracts';
import { iso, type Db } from '../db';
import { enumOr } from '../enum';
import { HttpError } from '../errors';

export async function getMe(db: Db, userId: string): Promise<MeResponse> {
  const { rows } = await db.query<{
    id: string;
    nickname: string;
    current_stage: number;
    balance: number;
    checked_in_today: boolean;
    attended_today: boolean;
  }>(
    `select p.id, p.nickname, p.current_stage,
            coalesce((select b.balance from point_balances b where b.user_id = p.id), 0) as balance,
            exists (select 1 from checkins c where c.user_id = p.id and c.local_date = seoul_today() and c.status = 'ok') as checked_in_today,
            exists (select 1 from attendance a where a.user_id = p.id and a.att_date = seoul_today()) as attended_today
       from profiles p
      where p.id = $1 and p.deleted_at is null`,
    [userId],
  );
  const r = rows[0];
  if (!r) throw new HttpError('NOT_FOUND');
  return {
    id: r.id,
    nickname: r.nickname,
    currentStage: r.current_stage,
    balance: r.balance,
    checkedInToday: r.checked_in_today,
    attendedToday: r.attended_today,
  };
}

/** 계약 정규식(YYYY-MM) + 연도 2000~2100 · 월 01~12 */
export const MonthQuery = AttendanceMonthQuery.refine(({ month }) => {
  const year = Number(month.slice(0, 4));
  const mm = Number(month.slice(5, 7));
  return year >= 2000 && year <= 2100 && mm >= 1 && mm <= 12;
});

/** month는 MonthQuery를 통과한 값 */
export async function getAttendanceMonth(db: Db, userId: string, month: string): Promise<AttendanceMonthResponse> {
  const { rows } = await db.query<{ date: string; event_title: string | null }>(
    `select a.att_date::text as date, e.title as event_title
       from attendance a
       left join checkins c on c.id = a.checkin_id
       left join events e on e.id = c.event_id
      where a.user_id = $1 and a.att_date >= $2::date and a.att_date < ($2::date + interval '1 month')
      order by a.att_date`,
    [userId, `${month}-01`],
  );
  return { month, days: rows.map((r) => ({ date: r.date, eventTitle: r.event_title })) };
}

/** 소멸 예정 = 30일 안에 만료되는 적립분 합계(이미 쓴 몫이 섞일 수 있어 잔액으로 상한). 소멸 처리 자체는 DB 몫 */
export async function getPoints(db: Db, userId: string): Promise<PointsResponse> {
  const summary = await db.query<{ balance: number; expiring: number }>(
    `select coalesce((select balance from point_balances where user_id = $1), 0) as balance,
            least(coalesce((select sum(amount) from points_ledger
                       where user_id = $1 and amount > 0
                         and expires_on between seoul_today() and seoul_today() + 30), 0),
                  coalesce((select balance from point_balances where user_id = $1), 0))::int as expiring`,
    [userId],
  );
  const ledger = await db.query<{
    id: number;
    amount: number;
    reason: string;
    balance_after: number;
    created_at: Date;
    expires_on: string | null;
  }>(
    `select id::int as id, amount, reason::text as reason, balance_after, created_at, expires_on::text as expires_on
       from points_ledger where user_id = $1
      order by created_at desc, id desc
      limit 50`,
    [userId],
  );
  const holds = await db.query<{ id: string; amount: number; created_at: Date; status: 'held' | 'released' | 'kept' }>(
    `select id, amount, created_at, status::text as status
       from point_holds where user_id = $1
      order by created_at desc
      limit 50`,
    [userId],
  );
  const s = summary.rows[0];
  const balance = s?.balance ?? 0;
  return {
    balance,
    expiringIn30Days: s?.expiring ?? 0,
    ledger: ledger.rows.map((l) => ({
      id: l.id,
      amount: l.amount,
      reason: enumOr(LedgerReason, l.reason, 'adjust', 'LedgerReason'),
      balanceAfter: l.balance_after,
      createdAt: iso(l.created_at),
      expiresOn: l.expires_on,
    })),
    holds: holds.rows.map((h) => ({ id: h.id, amount: h.amount, createdAt: iso(h.created_at), status: h.status })),
  };
}
