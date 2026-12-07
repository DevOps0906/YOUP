import { describe, expect, it, vi } from 'vitest';
import { createMockEmbeddings } from '../providers/embeddings';
import { BudgetExceededError, createMockLlm } from '../providers/llm';
import { audits, fakeDb, permissionRoute, type Route } from '../test/fakeDb';
import { executeApproved, runAgent, type AgentDeps } from './orchestrator';

function deps(routes: Route[], budgetWon: number | null = null, spent = 0): { d: AgentDeps; f: ReturnType<typeof fakeDb> } {
  const f = fakeDb([
    permissionRoute(),
    ['insert into agent_runs', [{ id: 7 }]],
    ['insert into agent_proposals', [{ id: 11 }]],
    ['coalesce(sum(cost_won)', [{ won: spent }]],
    ...routes,
  ]);
  return { d: { db: f.db, llm: createMockLlm(), embeddings: createMockEmbeddings(), budgetWon }, f };
}

describe('오케스트레이터', () => {
  it('실행 1번 = agent_runs 열고 닫기 + 감사', async () => {
    const { d, f } = deps([]);
    const out = await runAgent(d, 'collector', async () => ({ summary: '끝' }));
    expect(out).toEqual({ summary: '끝', runId: 7 });
    const close = f.find('update agent_runs')[0];
    expect(close?.values.slice(0, 2)).toEqual([7, 'ok']);
    expect(close?.values[5]).toBe('끝');
    expect(audits(f)).toEqual([['agent.run', 'ok']]);
  });

  it('실패하면 status=error로 닫고 다시 던진다 (오류 문구는 요약에 넣지 않음)', async () => {
    const { d, f } = deps([]);
    await expect(runAgent(d, 'collector', async () => Promise.reject(new TypeError('secret detail')))).rejects.toThrow('secret detail');
    expect(f.find('update agent_runs')[0]?.values.slice(0, 2)).toEqual([7, 'error']);
    expect(String(f.find('update agent_runs')[0]?.values[5])).not.toContain('secret');
  });

  it('L0 바로 · L1 사후 보고 · L2 제안만 · 권한 없음은 거부', async () => {
    const { d, f } = deps([]);
    const exec = vi.fn(async () => undefined);
    await runAgent(d, 'recommender', async (run) => {
      expect(await run.act({ action: 'recommendations.generate', orgId: null, targetType: 'x', targetId: null, execute: exec })).toEqual({
        outcome: 'executed',
        level: 'L0',
      });
      return { summary: '' };
    });
    await runAgent(d, 'collector', async (run) => {
      expect((await run.act({ action: 'event_sources.store', orgId: 'o', targetType: 'x', targetId: null, execute: exec })).outcome).toBe('reported');
      const l2 = await run.act({
        action: 'events.publish',
        orgId: 'o',
        targetType: 'event',
        targetId: 'e',
        execute: exec,
        proposal: { kind: 'event_publish', title: 't', rationale: 'r', payload: { eventId: 'e' } },
      });
      expect(l2).toEqual({ outcome: 'proposed', level: 'L2', proposalId: 11 });
      expect((await run.act({ action: 'points.award', orgId: 'o', targetType: 'x', targetId: null, execute: exec })).outcome).toBe('denied');
      return { summary: '' };
    });
    expect(exec).toHaveBeenCalledTimes(2);
    expect(f.find('insert into agent_proposals')[0]?.values.slice(1, 4)).toEqual(['collector', 'event_publish', 'L2']);
    expect(audits(f).filter(([a]) => a !== 'agent.run')).toEqual([
      ['recommendations.generate', 'executed'],
      ['event_sources.store', 'reported'],
      ['events.publish', 'proposed'],
      ['points.award', 'denied'],
    ]);
  });

  it('월 비용 상한을 넘으면 상위 모델만 막는다', async () => {
    const { d } = deps([], 1000, 1000);
    await runAgent(d, 'previewer', async (run) => {
      const req = { promptVersion: 't', system: 's', user: 'u', mock: () => '{}' };
      await expect(run.llm.complete({ ...req, tier: 'large' })).rejects.toBeInstanceOf(BudgetExceededError);
      await expect(run.llm.complete({ ...req, tier: 'small' })).resolves.toMatchObject({ text: '{}' });
      return { summary: '' };
    });
    const under = deps([], 1000, 999).d;
    await runAgent(under, 'previewer', async (run) => {
      await expect(run.llm.complete({ tier: 'large', promptVersion: 't', system: 's', user: 'u', mock: () => '{}' })).resolves.toBeTruthy();
      return { summary: '' };
    });
  });

  it('승인된 L2 제안 실행: 행사 게시 + 초안 미리보기 승인, eventId 없으면 failed', async () => {
    const EV = '00000000-0000-0000-0000-0000000000d4';
    const { d, f } = deps([
      ["count(*)::int as n from agent_proposals", [{ n: 2 }]],
      [
        "where status = 'approved' and kind in",
        [
          { id: 1, org_id: 'org', kind: 'event_publish', payload: { eventId: EV }, decided_by: 'op' },
          { id: 2, org_id: 'org', kind: 'event_publish', payload: { title: 'x' }, decided_by: 'op' },
        ],
      ],
      ['update events set status', [{}]],
    ]);
    const out = await executeApproved(d);
    expect(out).toMatchObject({ executed: 1, failed: 1 });
    expect(f.find("where status = 'approved' and kind in").at(-1)?.text).toContain('for update skip locked');
    expect(f.find('update events set status')[0]?.values).toEqual([EV, 'org', 'op']);
    expect(f.find("update event_previews set status = 'approved'")[0]?.values).toEqual([EV]);
    expect(f.find('update agent_proposals').map((c) => c.values)).toEqual([
      [1, 'executed'],
      [2, 'failed'],
    ]);
  });

  it('실행할 승인 제안이 없으면 실행 기록도 남기지 않는다', async () => {
    const { d, f } = deps([["count(*)::int as n from agent_proposals", [{ n: 0 }]]]);
    expect(await executeApproved(d)).toBeNull();
    expect(f.find('insert into agent_runs')).toEqual([]);
  });
});
