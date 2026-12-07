import type {
  AttendanceResponse,
  CheckinRequest,
  CheckinResponse,
  FeedbackRequest,
  FeedbackResponse,
  KioskQrResponse,
} from '@youp/core/contracts';
import { currentStep, formatQrPayload } from '@youp/core/domain';
import type { Db } from '../db';
import { HttpError } from '../errors';
import { qrToken, stepExpiresAt, verifyQrToken } from '../qr';

async function loadSiteSecret(db: Db, site: string): Promise<Buffer | null> {
  const { rows } = await db.query<{ secret: Buffer }>(`select secret from qr_sites where id = $1 and active`, [site]);
  return rows[0]?.secret ?? null;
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
  const row = done.rows[0];
  if (!row) throw new Error('do_checkin returned no row');

  // 실제로 원장에 들어간 금액(하루 상한 반영)을 읽는다. 보류면 원장 행이 없어 0.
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
  if (!r) throw new Error('checkin row missing after do_checkin');

  return { checkinId: row.checkin_id, status: row.status, points: r.points, eventId: r.event_id, eventTitle: r.event_title };
}

/** 현장 QR 화면용 토큰. 비밀값은 서버 밖으로 나가지 않는다. */
export async function kioskQrToken(db: Db, site: string, nowMs = Date.now()): Promise<KioskQrResponse> {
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
  };
}

export async function stampAttendance(db: Db, userId: string): Promise<AttendanceResponse> {
  const stamped = await db.query<{ n: number }>(`select stamp_attendance($1)::int as n`, [userId]);
  const points = await db.query<{ points: number }>(
    `select coalesce(sum(amount), 0)::int as points from points_ledger
      where user_id = $1 and reason = 'attendance' and ref_type = 'attendance' and ref_id = seoul_today()::text`,
    [userId],
  );
  return { attendedLast7: stamped.rows[0]?.n ?? 0, points: points.rows[0]?.points ?? 0 };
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
