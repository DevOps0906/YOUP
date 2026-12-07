import { withTx, type Db } from '../db';
import type { EmbeddingProvider } from '../providers/embeddings';
import { withBudget, type LlmProvider, type LlmRequest, type LlmResult } from '../providers/llm';

/**
 * 오케스트레이터 (기획서 9장): 실행 기록(agent_runs) · 권한 등급 확인(agent_permissions) · 감사(audit_log).
 *  L0 바로 실행 · L1 실행 후 사후 보고 · L2 agent_proposals 승인 후(실행은 executeApproved) · L3 제안만.
 *  권한 행이 없는 동작은 실행하지 않는다(denied).
 */
export type Level = 'L0' | 'L1' | 'L2' | 'L3';

export interface AgentDeps {
  db: Db;
  llm: LlmProvider;
  embeddings: EmbeddingProvider;
  /** 월 LLM 비용 상한(원). null이면 상한 없음 */
  budgetWon: number | null;
  log?: (msg: string, meta?: Record<string, unknown>) => void;
}

export interface Proposal {
  kind: string;
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  impact?: string | null;
}

export interface ActInput {
  action: string;
  orgId: string | null;
  targetType: string;
  targetId: string | null;
  detail?: Record<string, unknown>;
  /** L0·L1에서 바로 실행할 일 */
  execute?: () => Promise<void>;
  /** L2·L3에서 승인함에 올릴 제안 */
  proposal?: Proposal;
}

export type ActOutcome =
  | { outcome: 'executed' | 'reported'; level: Level }
  | { outcome: 'proposed'; level: Level; proposalId: number }
  | { outcome: 'denied'; level: Level | null };

export async function permissionLevel(db: Db, agentCode: string, action: string): Promise<Level | null> {
  const { rows } = await db.query<{ level: Level }>(
    `select level::text as level from agent_permissions where agent_code = $1 and action = $2`,
    [agentCode, action],
  );
  return rows[0]?.level ?? null;
}

/** 이번 달(서울 기준) agent_runs.cost_won 합계 */
export async function monthSpentWon(db: Db): Promise<number> {
  const { rows } = await db.query<{ won: number }>(
    `select coalesce(sum(cost_won), 0)::int as won from agent_runs
      where started_at >= (date_trunc('month', seoul_today())::timestamp at time zone 'Asia/Seoul')`,
  );
  return rows[0]?.won ?? 0;
}

async function audit(
  db: Db,
  orgId: string | null,
  agentCode: string,
  level: Level,
  action: string,
  targetType: string | null,
  targetId: string | null,
  result: string,
  detail: Record<string, unknown>,
): Promise<void> {
  await db.query(`select write_audit($1, 'agent', $2, $3::permission_level, $4, $5, $6, $7, $8::jsonb)`, [
    orgId,
    agentCode,
    level,
    action,
    targetType,
    targetId,
    result,
    JSON.stringify(detail),
  ]);
}

export class AgentRun {
  tokensIn = 0;
  tokensOut = 0;
  costWon = 0;
  readonly llm: LlmProvider;

  constructor(
    readonly deps: AgentDeps,
    readonly agentCode: string,
    readonly id: number,
  ) {
    const budgeted = withBudget(deps.llm, deps.budgetWon, async () => (await monthSpentWon(deps.db)) + this.costWon);
    this.llm = {
      name: budgeted.name,
      complete: async (req: LlmRequest): Promise<LlmResult> => {
        const out = await budgeted.complete(req);
        this.track(out);
        return out;
      },
    };
  }

  track(u: { tokensIn?: number; tokensOut?: number; costWon?: number; tokens?: number }): void {
    this.tokensIn += u.tokensIn ?? u.tokens ?? 0;
    this.tokensOut += u.tokensOut ?? 0;
    this.costWon += u.costWon ?? 0;
  }

  /** 권한 등급대로 실행·보고·제안. 모든 결과는 audit_log에 남는다. db를 주면 그 트랜잭션 안에서 기록한다. */
  async act(input: ActInput, db: Db = this.deps.db): Promise<ActOutcome> {
    const level = await permissionLevel(db, this.agentCode, input.action);
    const detail = { ...input.detail, run: this.id };
    const deny = async (why: string): Promise<ActOutcome> => {
      await audit(db, input.orgId, this.agentCode, level ?? 'L3', input.action, input.targetType, input.targetId, 'denied', {
        ...detail,
        why,
      });
      return { outcome: 'denied', level };
    };

    if (level === null) return deny('no_permission');
    if (level === 'L0' || level === 'L1') {
      if (!input.execute) return deny('nothing_to_execute');
      await input.execute();
      const outcome = level === 'L0' ? 'executed' : 'reported';
      await audit(db, input.orgId, this.agentCode, level, input.action, input.targetType, input.targetId, outcome, detail);
      return { outcome, level };
    }
    if (!input.proposal || !input.orgId) return deny('proposal_required');
    const p = input.proposal;
    const { rows } = await db.query<{ id: number }>(
      `insert into agent_proposals (org_id, agent_code, kind, level, title, rationale, payload, impact)
       values ($1, $2, $3, $4::permission_level, $5, $6, $7::jsonb, $8)
       returning id::int as id`,
      [input.orgId, this.agentCode, p.kind, level, p.title, p.rationale, JSON.stringify(p.payload), p.impact ?? null],
    );
    const proposalId = rows[0]?.id ?? 0;
    await audit(db, input.orgId, this.agentCode, level, input.action, input.targetType, input.targetId, 'proposed', {
      ...detail,
      proposal: proposalId,
    });
    return { outcome: 'proposed', level, proposalId };
  }
}

export interface JobResult {
  /** agent_runs.summary — 개인 값(이름·ID·동네)을 넣지 않는다 */
  summary: string;
}

/** 실행 한 번 = agent_runs 1행 + 감사 1행. 실패하면 status=error로 닫고 오류를 다시 던진다. */
export async function runAgent<T extends JobResult>(
  deps: AgentDeps,
  agentCode: string,
  fn: (run: AgentRun) => Promise<T>,
): Promise<T & { runId: number }> {
  const { db } = deps;
  const { rows } = await db.query<{ id: number }>(`insert into agent_runs (agent_code) values ($1) returning id::int as id`, [agentCode]);
  const id = rows[0]?.id;
  if (id === undefined) throw new Error('agent_runs insert failed');
  const run = new AgentRun(deps, agentCode, id);
  const close = async (status: 'ok' | 'error', summary: string) => {
    await db.query(
      `update agent_runs set finished_at = now(), status = $2, tokens_in = $3, tokens_out = $4, cost_won = $5, summary = $6 where id = $1`,
      [id, status, run.tokensIn, run.tokensOut, run.costWon, summary.slice(0, 500)],
    );
    await audit(db, null, agentCode, 'L0', 'agent.run', 'agent_run', String(id), status, { costWon: run.costWon, llm: deps.llm.name });
  };
  try {
    const out = await fn(run);
    await close('ok', out.summary);
    deps.log?.(`[ai-worker] ${agentCode} ok`, { run: id, summary: out.summary, costWon: run.costWon });
    return { ...out, runId: id };
  } catch (err) {
    const name = err instanceof Error ? err.name : 'Error';
    await close('error', `실패: ${name}`).catch(() => undefined);
    throw err;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ApprovedRow {
  id: number;
  org_id: string;
  kind: string;
  payload: Record<string, unknown> | null;
  decided_by: string | null;
}

/**
 * L2 승인 후 실행: decide_proposal()로 approved가 된 제안 중 워커가 아는 종류를 실행한다.
 *  event_publish → 행사 게시 + 초안 미리보기 승인 · preview_publish → 초안 미리보기 승인
 */
export async function executeApproved(deps: AgentDeps): Promise<{ summary: string; executed: number; failed: number } | null> {
  const pending = await deps.db.query<{ n: number }>(
    `select count(*)::int as n from agent_proposals where status = 'approved' and kind in ('event_publish', 'preview_publish')`,
  );
  if (!pending.rows[0]?.n) return null;
  return runAgent(deps, 'orchestrator', async () => {
    // 한 트랜잭션에서 행을 잠그고(skip locked) 처리한다: 워커가 여럿이어도 같은 제안을 두 번 실행하지 않는다
    const { executed, failed } = await withTx(deps.db, (db) => executeLocked(db));
    return { summary: `승인된 제안 실행 ${executed}건 · 실패 ${failed}건`, executed, failed };
  });
}

async function executeLocked(db: Db): Promise<{ executed: number; failed: number }> {
    const { rows } = await db.query<ApprovedRow>(
      `select id::int as id, org_id, kind, payload, decided_by::text as decided_by from agent_proposals
        where status = 'approved' and kind in ('event_publish', 'preview_publish')
        order by decided_at nulls last, id
        limit 20
        for update skip locked`,
    );
    let executed = 0;
    let failed = 0;
    for (const p of rows) {
      const eventId = typeof p.payload?.eventId === 'string' && UUID_RE.test(p.payload.eventId) ? p.payload.eventId : null;
      let ok = false;
      if (eventId) {
        if (p.kind === 'event_publish') {
          const upd = await db.query(
            `update events set status = 'published', published_at = now(), approved_by = $3
              where id = $1 and org_id = $2 and status in ('draft', 'pending_approval')`,
            [eventId, p.org_id, p.decided_by],
          );
          ok = (upd.rowCount ?? 0) > 0;
        } else {
          const own = await db.query(`select 1 from events where id = $1 and org_id = $2`, [eventId, p.org_id]);
          ok = (own.rowCount ?? 0) > 0;
        }
        if (ok) await db.query(`update event_previews set status = 'approved' where event_id = $1 and status = 'draft'`, [eventId]);
      }
      await db.query(
        `update agent_proposals set status = $2::proposal_status, executed_at = case when $2 = 'executed' then now() end
          where id = $1 and status = 'approved'`,
        [p.id, ok ? 'executed' : 'failed'],
      );
      await audit(db, p.org_id, 'orchestrator', 'L2', 'proposal.execute', 'proposal', String(p.id), ok ? 'executed' : 'failed', {
        kind: p.kind,
        eventId,
      });
      if (ok) executed++;
      else failed++;
    }
    return { executed, failed };
}

