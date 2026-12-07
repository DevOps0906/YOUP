import type {
  CheckinRequest,
  CheckinResponse,
  FeedbackRequest,
  FeedbackResponse,
} from '@youp/core/contracts';
import type {
  AttendanceV2Response,
  CheckinCodeRequest,
  CheckinSitesResponse,
  HoldAppealResponse,
  HoldDetailResponse,
  KioskQrV2Response,
} from '@youp/core/contracts/checkin-code';
import { currentStep, formatQrPayload } from '@youp/core/domain';
import { iso, type Db } from '../db';
import { HttpError } from '../errors';
import { matchSiteCode, qrToken, siteCode, stepExpiresAt, verifyQrToken } from '../qr';

async function loadSiteSecret(db: Db, site: string): Promise<Buffer | null> {
  const { rows } = await db.query<{ secret: Buffer }>(`select secret from qr_sites where id = $1 and active`, [site]);
  return rows[0]?.secret ?? null;
}

/** DB 함수가 돌려준 인증 행 → 응답. 금액은 원장에 실제로 들어간 값(하루 상한 반영, 보류면 0)만 읽는다. */
async function checkinResult(db: Db, userId: string, row: { checkin_id: string; status: 'ok' | 'held' } | undefined): Promise<CheckinResponse> {
  if (!row) throw new Error('checkin function returned no row');
  const info = await db.query<{ points: number; event_id: string; event_title: string }>(
    `select coalesce((select sum(l.amount) from points_ledger l
                       where l.user_id = $2 and l.ref_type = 'checkin' and l.ref_id = c.id::text
                         and l.reason in ('participation','first_visit_bonus')), 0)::int as points,
            e.id as event_id, e.title as event_title
       from checkins c join events e on e.id = c.event_id
      where c.id = $1 and c.user_id = $2`,
    [row.checkin_id, userId],
  );
  const r = info.rows[0];
  if (!r) throw new Error('checkin row missing after checkin function');
  return { checkinId: row.checkin_id, status: row.status, points: r.points, eventId: r.event_id, eventTitle: r.event_title };
}

/**
 * QR 인증: HMAC 토큰 검증(±1단계) → do_checkin().
 * 위치·같은 스팟 하루 1회·같은 기기 규칙·적립은 모두 DB 함수가 판정한다.
 */
export async function checkin(db: Db, userId: string, input: CheckinRequest, nowMs = Date.now()): Promise<CheckinResponse> {
  const site = input.site.toLowerCase();
  const secret = await loadSiteSecret(db, site);
  if (!secret) throw new HttpError('QR_INVALID');

  const check = verifyQrToken(secret, site, input.step, input.token, currentStep(nowMs));
  if (check === 'invalid') throw new HttpError('QR_INVALID');
  if (check === 'expired') throw new HttpError('QR_EXPIRED');

  const done = await db.query<{ checkin_id: string; status: 'ok' | 'held' }>(
    `select checkin_id, status::text as status from do_checkin($1, $2, $3, $4, $5, $6)`,
    [userId, site, input.step, input.lat, input.lng, input.deviceId],
  );
  return checkinResult(db, userId, done.rows[0]);
}

/**
 * 6자리 코드는 맞힐 확률이 단계당 백만분의 3이라 틀린 횟수를 제한한다.
 * 임시: 프로세스 메모리 기준(여러 인스턴스면 인스턴스별). 운영 전에 공용 저장소로 옮긴다.
 */
export const CODE_MAX_FAILURES = 5;
export const CODE_WINDOW_MS = 10 * 60_000;
const codeFailures = new Map<string, { count: number; since: number }>();

/**
 * 시도 1회를 동기로 먼저 예약한다(await 전). 한도에 닿았으면 false.
 * 동시 요청도 예약 순서대로 세므로 한도를 넘겨 통과하지 못한다. 코드가 맞으면 releaseCodeAttempt로 되돌린다.
 */
export function reserveCodeAttempt(userId: string, nowMs: number): boolean {
  let f = codeFailures.get(userId);
  if (!f || nowMs - f.since > CODE_WINDOW_MS) {
    f = { count: 0, since: nowMs };
    codeFailures.set(userId, f);
  }
  if (f.count >= CODE_MAX_FAILURES) return false;
  f.count += 1;
  return true;
}

export function releaseCodeAttempt(userId: string): void {
  const f = codeFailures.get(userId);
  if (f && f.count > 0) f.count -= 1;
}

export function resetCodeFailures(userId?: string): void {
  if (userId) codeFailures.delete(userId);
  else codeFailures.clear();
}

/**
 * 현장 6자리 코드 인증 (ADR 0008): 코드 HMAC 검증(±1단계, 일정 시간 비교) → do_checkin_code().
 * 거리 확인만 건너뛰고 나머지 규칙(하루 1회·같은 기기·적립)은 DB 함수가 같은 방식으로 판정한다.
 * 틀리면 CODE_INVALID(= P0011).
 */
export async function checkinByCode(db: Db, userId: string, input: CheckinCodeRequest, nowMs = Date.now()): Promise<CheckinResponse> {
  // 반드시 첫 await 전에 예약한다 (동시 요청 우회 방지)
  if (!reserveCodeAttempt(userId, nowMs)) throw new HttpError('RATE_LIMITED');
  const site = input.site.toLowerCase();
  const secret = await loadSiteSecret(db, site);
  if (!secret) throw new HttpError('QR_INVALID');

  const step = matchSiteCode(secret, site, input.code, currentStep(nowMs));
  if (step === null) throw new HttpError('CODE_INVALID');
  releaseCodeAttempt(userId);

  const done = await db.query<{ checkin_id: string; status: 'ok' | 'held' }>(
    `select checkin_id, status::text as status from do_checkin_code($1, $2, $3, $4)`,
    [userId, site, step, input.deviceId],
  );
  return checkinResult(db, userId, done.rows[0]);
}

/**
 * 코드 인증에서 고를 스팟 (published 행사의 active 스팟 id·이름만).
 * eventId가 있으면 그 행사, 없으면 내가 신청한 행사 + 오늘 열리는(상시 포함) 행사.
 */
export async function listCheckinSites(db: Db, userId: string, eventId?: string): Promise<CheckinSitesResponse> {
  const { rows } = await db.query<{ id: string; label: string; event_id: string; event_title: string }>(
    `select s.id, s.label, e.id as event_id, e.title as event_title
       from qr_sites s join events e on e.id = s.event_id
      where s.active and e.status = 'published'
        and case when $2::uuid is not null then e.id = $2::uuid
                 else exists (select 1 from applications a
                               where a.user_id = $1 and a.event_id = e.id and a.status in ('applied','attended'))
                      or e.is_ongoing
                      or (e.starts_at at time zone 'Asia/Seoul')::date <= seoul_today()
                         and (coalesce(e.ends_at, e.starts_at) at time zone 'Asia/Seoul')::date >= seoul_today()
            end
      order by exists (select 1 from applications a where a.user_id = $1 and a.event_id = e.id) desc, e.title, s.label
      limit 30`,
    [userId, eventId ?? null],
  );
  return { sites: rows.map((r) => ({ id: r.id, label: r.label, eventId: r.event_id, eventTitle: r.event_title })) };
}

/** 현장 QR 화면용 토큰 + 6자리 코드. 비밀값은 서버 밖으로 나가지 않는다. */
export async function kioskQrToken(db: Db, site: string, nowMs = Date.now()): Promise<KioskQrV2Response> {
  const { rows } = await db.query<{ id: string; label: string; secret: Buffer; event_title: string }>(
    `select s.id, s.label, s.secret, e.title as event_title
       from qr_sites s join events e on e.id = s.event_id
      where s.id = $1 and s.active`,
    [site.toLowerCase()],
  );
  const s = rows[0];
  if (!s) throw new HttpError('NOT_FOUND');
  const step = currentStep(nowMs);
  const token = qrToken(s.secret, s.id, step);
  return {
    site: s.id,
    label: s.label,
    eventTitle: s.event_title,
    step,
    token,
    payload: formatQrPayload({ site: s.id, step, token }),
    expiresAt: stepExpiresAt(step),
    code: siteCode(s.secret, s.id, step),
  };
}

/**
 * 출석 도장 (stamp_attendance). 보류 인증이면 DB 함수가 출석 포인트를 원장 대신 보류 건에 더하므로
 * points 0 + pendingPoints(보류 건 금액이 늘어난 만큼). 정상 인증인데 원장 행이 없으면 하루 상한.
 */
export async function stampAttendance(db: Db, userId: string): Promise<AttendanceV2Response> {
  const before = await db.query<{ checkin_id: string; amount: number }>(
    `select h.checkin_id, h.amount from point_holds h join checkins c on c.id = h.checkin_id
      where h.user_id = $1 and h.status = 'held' and c.local_date = seoul_today()`,
    [userId],
  );
  const stamped = await db.query<{ n: number }>(`select stamp_attendance($1)::int as n`, [userId]);
  const after = await db.query<{ checkin_id: string; status: 'ok' | 'held'; hold_amount: number | null; points: number }>(
    `select a.checkin_id, c.status::text as status,
            (select h.amount from point_holds h where h.checkin_id = a.checkin_id and h.status = 'held' limit 1) as hold_amount,
            coalesce((select sum(l.amount) from points_ledger l
                       where l.user_id = $1 and l.reason = 'attendance' and l.ref_type = 'attendance'
                         and l.ref_id = seoul_today()::text), 0)::int as points
       from attendance a join checkins c on c.id = a.checkin_id
      where a.user_id = $1 and a.att_date = seoul_today()`,
    [userId],
  );
  const row = after.rows[0];
  if (!row) throw new Error('attendance row missing after stamp_attendance');
  return attendanceResult(stamped.rows[0]?.n ?? 0, row, before.rows);
}

/** 출석 응답 분기 (DB 값만으로 고른다) */
export function attendanceResult(
  attendedLast7: number,
  row: { checkin_id: string; status: 'ok' | 'held'; hold_amount: number | null; points: number },
  holdsBefore: ReadonlyArray<{ checkin_id: string; amount: number }>,
): AttendanceV2Response {
  if (row.status === 'held') {
    const prev = holdsBefore.find((h) => h.checkin_id === row.checkin_id)?.amount;
    const pendingPoints = row.hold_amount !== null && prev !== undefined ? Math.max(0, row.hold_amount - prev) : 0;
    return { attendedLast7, points: 0, pendingPoints, capReached: false };
  }
  return { attendedLast7, points: row.points, pendingPoints: 0, capReached: row.points === 0 };
}

/** 적립 확인 중 화면 (본인 보류만) */
export async function getHold(db: Db, userId: string, holdId: string): Promise<HoldDetailResponse> {
  const { rows } = await db.query<{
    id: string;
    amount: number;
    status: 'held' | 'released' | 'kept';
    event_title: string;
    checked_in_at: Date;
    created_at: Date;
    appealed_at: Date | null;
    decided_at: Date | null;
  }>(
    `select h.id, h.amount, h.status::text as status, e.title as event_title, c.created_at as checked_in_at,
            h.created_at, h.appealed_at, h.decided_at
       from point_holds h join checkins c on c.id = h.checkin_id join events e on e.id = c.event_id
      where h.id = $1 and h.user_id = $2`,
    [holdId, userId],
  );
  const h = rows[0];
  if (!h) throw new HttpError('NOT_FOUND');
  return {
    id: h.id,
    amount: h.amount,
    status: h.status,
    eventTitle: h.event_title,
    checkedInAt: iso(h.checked_in_at),
    createdAt: iso(h.created_at),
    appealedAt: iso(h.appealed_at),
    decidedAt: iso(h.decided_at),
  };
}

/**
 * 보류 확인 요청: 본인 보류 · status='held' · 한 번만 → appealed_at.
 * 없거나 남의 것 → NOT_FOUND, 이미 요청했거나 이미 결정됨 → ALREADY_SUBMITTED.
 */
export async function appealHold(db: Db, userId: string, holdId: string): Promise<HoldAppealResponse> {
  const updated = await db.query<{ appealed_at: Date; org_id: string }>(
    `with u as (
       update point_holds set appealed_at = now()
        where id = $1 and user_id = $2 and status = 'held' and appealed_at is null
       returning id, appealed_at, checkin_id
     )
     select u.appealed_at, e.org_id from u join checkins c on c.id = u.checkin_id join events e on e.id = c.event_id`,
    [holdId, userId],
  );
  const row = updated.rows[0];
  if (row) {
    await db.query(
      `select write_audit($1, 'youth', $2, 'L0', 'points.hold_appeal', 'hold', $3, 'appealed', '{}'::jsonb)`,
      [row.org_id, userId, holdId],
    );
    return { appealedAt: iso(row.appealed_at) };
  }
  const exists = await db.query(`select 1 from point_holds where id = $1 and user_id = $2`, [holdId, userId]);
  throw new HttpError(exists.rows.length ? 'ALREADY_SUBMITTED' : 'NOT_FOUND');
}

export async function submitFeedback(db: Db, userId: string, input: FeedbackRequest): Promise<FeedbackResponse> {
  const comment = input.comment?.trim() || null;
  await db.query(`select submit_feedback($1, $2, $3::feedback_choice, $4)`, [userId, input.checkinId, input.choice, comment]);
  const { rows } = await db.query<{ points: number }>(
    `select coalesce(sum(amount), 0)::int as points from points_ledger
      where user_id = $1 and reason = 'feedback' and ref_type = 'checkin' and ref_id = $2::uuid::text`,
    [userId, input.checkinId],
  );
  return { points: rows[0]?.points ?? 0 };
}
