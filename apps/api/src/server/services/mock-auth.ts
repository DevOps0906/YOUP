import type { LoginResponse, MockLoginRequest, MockOperatorLoginRequest } from '@youp/core/contracts';
import type { Db } from '../db';
import { HttpError } from '../errors';
import { OPERATOR_PROVIDER, defaultNickname, issueMockToken, mockUserId } from '../mock-auth';

/** 가입 포인트 (기획서 10-2 · point_rules 'signup'). 적립과 하루 상한은 award_points가 판정한다 */
const SIGNUP_POINTS = 500;

async function ensureAuthUser(db: Db, id: string): Promise<boolean> {
  const { rowCount } = await db.query(`insert into auth.users (id) values ($1) on conflict do nothing returning id`, [id]);
  return (rowCount ?? 0) > 0;
}

async function audit(db: Db, orgId: string | null, userId: string, detail: Record<string, string>): Promise<void> {
  await db.query(
    `select write_audit($1, 'system', 'api', 'L0', 'auth.mock_login', 'user', $2, 'ok', $3::jsonb)`,
    [orgId, userId, JSON.stringify(detail)],
  );
}

/** 청년 mock 로그인: 처음이면 프로필 생성 + 가입 포인트. db는 트랜잭션이어야 한다 */
export async function mockYouthLogin(db: Db, input: MockLoginRequest, secret: string): Promise<LoginResponse> {
  const id = mockUserId('youth', input.provider, input.account);
  await ensureAuthUser(db, id);

  const existing = await db.query<{ deleted: boolean; org_id: string | null }>(
    `select deleted_at is not null as deleted, org_id from profiles where id = $1`,
    [id],
  );
  let orgId: string | null;
  let isNewUser = false;
  let signupPoints = 0;
  const found = existing.rows[0];

  if (found) {
    if (found.deleted) throw new HttpError('UNAUTHORIZED');
    orgId = found.org_id;
  } else {
    const nbh = await db.query<{ id: string; org_id: string }>(
      input.neighborhoodId
        ? `select id, org_id from neighborhoods where id = $1`
        : `select id, org_id from neighborhoods order by name, id limit 1`,
      input.neighborhoodId ? [input.neighborhoodId] : [],
    );
    if (input.neighborhoodId && !nbh.rows[0]) throw new HttpError('BAD_REQUEST');
    orgId = nbh.rows[0]?.org_id ?? null;

    const created = await db.query(
      `insert into profiles (id, nickname, age_band, provider, org_id, neighborhood_id)
       values ($1, $2, $3, $4::auth_provider, $5, $6)
       on conflict (id) do nothing
       returning id`,
      [id, input.nickname ?? defaultNickname(input.account), input.ageBand ?? '25-29', input.provider, orgId, nbh.rows[0]?.id ?? null],
    );
    isNewUser = (created.rowCount ?? 0) > 0;
    if (isNewUser) {
      const ledger = await db.query<{ lid: string }>(
        // $1을 uuid 한 가지로만 추론하게 한다 (uuid·text가 섞이면 42P08)
        `select award_points($1::uuid, $2, 'signup', 'profile', $1::uuid::text, 'signup:' || $1::uuid::text) as lid`,
        [id, SIGNUP_POINTS],
      );
      // 응답 값은 원장에 실제 들어간 금액
      const awarded = await db.query<{ amount: number }>(`select amount from points_ledger where id = $1 and user_id = $2`, [
        ledger.rows[0]?.lid,
        id,
      ]);
      signupPoints = awarded.rows[0]?.amount ?? 0;
    }
  }

  await audit(db, orgId, id, { provider: input.provider });
  const token = await issueMockToken(id, secret);
  return { mode: 'mock', ...token, userId: id, isNewUser, signupPoints };
}

/** 운영자 mock 로그인: 이름순 첫 기관에 역할을 upsert. db는 트랜잭션이어야 한다 */
export async function mockOperatorLogin(db: Db, input: MockOperatorLoginRequest, secret: string): Promise<LoginResponse> {
  const id = mockUserId('operator', OPERATOR_PROVIDER, input.account);
  const isNewUser = await ensureAuthUser(db, id);

  const org = await db.query<{ id: string }>(`select id from orgs order by name, id limit 1`);
  const orgId = org.rows[0]?.id;
  if (!orgId) throw new HttpError('NOT_FOUND');

  await db.query(
    `insert into org_members (org_id, user_id, role) values ($1, $2, $3::org_role)
     on conflict (org_id, user_id) do update set role = excluded.role`,
    [orgId, id, input.orgRole],
  );

  await audit(db, orgId, id, { orgRole: input.orgRole });
  const token = await issueMockToken(id, secret);
  return { mode: 'mock', ...token, userId: id, isNewUser, signupPoints: 0 };
}
