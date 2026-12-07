import type { AdminUsersResponse } from '@youp/core/contracts';
import type { Operator, OrgRole } from '../auth';
import { iso, type Db } from '../db';
import { anonIdSecret } from '../env';
import { anonId } from './admin';
import { userTag } from './rewards';

const YOUTH_LIMIT = 500;
const ROLE_ORDER: Record<OrgRole, number> = { admin: 0, manager: 1, viewer: 2 };

function operatorTag(userId: string, secret: string): string {
  return `O-${anonId(userId, secret).slice(0, 4).toUpperCase()}`;
}

/**
 * 유저 관리 (/users). 기관 범위만.
 * - 운영자: 같은 기관 org_members. 이메일은 auth.users에 있을 때만(실제 로그인). 컬럼이 없는 DB도 있어 to_jsonb로 읽는다.
 * - 청년: profiles.org_id = 기관. 이름·연령대·연락처는 내보내지 않고 익명 ID만.
 */
export async function getUsers(db: Db, op: Operator, secret: string = anonIdSecret()): Promise<AdminUsersResponse> {
  const ops = await db.query<{ user_id: string; role: OrgRole; created_at: Date; email: string | null }>(
    `select m.user_id, m.role::text as role, m.created_at, nullif(to_jsonb(u) ->> 'email', '') as email
       from org_members m
       left join auth.users u on u.id = m.user_id
      where m.org_id = $1`,
    [op.orgId],
  );
  const operators = ops.rows
    .map((r) => ({
      tag: operatorTag(r.user_id, secret),
      email: r.email,
      role: r.role,
      joinedAt: iso(r.created_at),
      isMe: r.user_id === op.userId,
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.joinedAt.localeCompare(b.joinedAt));

  const youth = await db.query<{
    id: string;
    created_at: Date;
    current_stage: number;
    deleted: boolean;
    checkins: number;
    last_checkin: Date | null;
  }>(
    `select p.id, p.created_at, p.current_stage, p.deleted_at is not null as deleted,
            count(c.id)::int as checkins, max(c.created_at) as last_checkin
       from profiles p
       left join checkins c on c.user_id = p.id and c.status = 'ok'
      where p.org_id = $1
      group by p.id
      order by p.created_at desc, p.id
      limit ${YOUTH_LIMIT}`,
    [op.orgId],
  );
  const total = await db.query<{ n: number }>(`select count(*)::int as n from profiles where org_id = $1`, [op.orgId]);

  return {
    operators,
    youth: youth.rows.map((r) => ({
      tag: userTag(r.id, secret),
      joinedAt: iso(r.created_at),
      stage: r.current_stage,
      checkins: r.checkins,
      lastCheckinAt: iso(r.last_checkin),
      status: r.deleted ? 'deleted' : 'active',
    })),
    youthTotal: total.rows[0]?.n ?? 0,
  };
}
