// ai-worker 진입점 (기획서 9장 · 명세 04·05·12)
//   tsx src/index.ts --once <collect|preview|recommend|execute>  한 번 실행하고 끝
//   tsx src/index.ts                                             스케줄 실행 + 내부 /healthz(8001)
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { executeApproved, type AgentDeps } from './agents/orchestrator';
import { readConfig } from './config';
import { createPool } from './db';
import { createDeps } from './deps';
import { collectJob } from './jobs/collect';
import { previewJob } from './jobs/preview';
import { recommendJob } from './jobs/recommend';

export const JOBS = {
  collect: (d: AgentDeps) => collectJob(d),
  preview: (d: AgentDeps) => previewJob(d),
  recommend: (d: AgentDeps) => recommendJob(d),
  execute: (d: AgentDeps) => executeApproved(d),
} as const;
export type JobName = keyof typeof JOBS;

export function parseArgs(argv: readonly string[]): { once: JobName | null } | { error: string } {
  const i = argv.indexOf('--once');
  if (i < 0) return { once: null };
  const name = argv[i + 1];
  if (name && name in JOBS) return { once: name as JobName };
  return { error: `--once 다음에 작업 이름: ${Object.keys(JOBS).join(' | ')}` };
}

const MINUTE = 60_000;

/** 서울 시각 HH:MM과 날짜 */
function seoulClock(now = new Date()): { day: string; hm: string } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const p = Object.fromEntries(f.map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}

function schedule(deps: AgentDeps): void {
  const running = new Set<JobName>();
  const run = (name: JobName) => {
    if (running.has(name)) return;
    running.add(name);
    JOBS[name](deps)
      .catch((err: unknown) => console.error(`[ai-worker] ${name} failed`, { name: err instanceof Error ? err.name : 'Error' }))
      .finally(() => running.delete(name));
  };
  let lastRecommendDay = '';
  setInterval(() => run('collect'), 60 * MINUTE); // 1시간
  setInterval(() => run('preview'), 10 * MINUTE); // 새 행사마다(10분 간격 확인)
  setInterval(() => run('execute'), MINUTE); // 승인된 L2 제안 실행
  setInterval(() => {
    const { day, hm } = seoulClock();
    if (hm >= '06:00' && day !== lastRecommendDay) {
      lastRecommendDay = day;
      run('recommend'); // 매일 06:00
    }
  }, MINUTE);
  run('execute');
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if ('error' in args) {
    console.error(`[ai-worker] ${args.error}`);
    process.exitCode = 2;
    return;
  }
  const config = readConfig();
  if (!config.databaseUrl) {
    console.error('[ai-worker] DATABASE_URL이 없어요. 시연용 메모리 DB는 api 프로세스 안에만 있어 워커는 연결할 수 없어요.');
    process.exitCode = 1;
    return;
  }
  const pool = createPool(config.databaseUrl);
  const deps = createDeps(config, pool);
  console.log('[ai-worker] 공급자', { llm: deps.llm.name, embeddings: deps.embeddings.name, budgetWon: config.monthlyBudgetWon });

  if (args.once) {
    try {
      const out = await JOBS[args.once](deps);
      console.log(`[ai-worker] ${args.once} 끝`, out ?? { summary: '실행할 일이 없어요' });
    } finally {
      await pool.end();
    }
    return;
  }

  createServer((req, res) => {
    const ok = req.url === '/healthz';
    res.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' });
    res.end(ok ? '{"ok":true}' : '{}');
  }).listen(config.healthPort);
  schedule(deps);
  console.log('[ai-worker] 스케줄 시작', { health: config.healthPort });
}

// 테스트가 import할 때는 실행하지 않는다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void main();
