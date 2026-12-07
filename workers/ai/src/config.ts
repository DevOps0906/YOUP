/**
 * 워커 설정. 키 값은 env에서만 읽고 로그·DB에 남기지 않는다.
 * 모델 ID·단가는 실제 키를 연결할 때 공급사 최신 표로 확인해 env로 고정한다.
 */
export interface WorkerConfig {
  databaseUrl: string | undefined;
  anthropicApiKey: string | undefined;
  openaiApiKey: string | undefined;
  /** 월 LLM 비용 상한(원). 없으면 상한 없음 */
  monthlyBudgetWon: number | null;
  models: { small: string; large: string; embedding: string };
  /** 100만 토큰당 원 (입력·출력) */
  priceWonPerMTok: { small: { in: number; out: number }; large: { in: number; out: number }; embedding: number };
  healthPort: number;
}

function positiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw.trim())) return null;
  const n = Number.parseInt(raw.trim(), 10);
  return n > 0 ? n : null;
}

function num(raw: string | undefined, fallback: number): number {
  const n = raw === undefined ? Number.NaN : Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function readConfig(env: Record<string, string | undefined> = process.env): WorkerConfig {
  return {
    databaseUrl: env.DATABASE_URL || undefined,
    anthropicApiKey: env.ANTHROPIC_API_KEY || undefined,
    openaiApiKey: env.OPENAI_API_KEY || undefined,
    monthlyBudgetWon: positiveInt(env.LLM_MONTHLY_BUDGET_KRW),
    models: {
      small: env.LLM_MODEL_SMALL || 'claude-haiku-4-5',
      large: env.LLM_MODEL_LARGE || 'claude-sonnet-4-5',
      embedding: env.EMBEDDING_MODEL || 'text-embedding-3-small',
    },
    priceWonPerMTok: {
      small: { in: num(env.LLM_PRICE_SMALL_IN, 1_400), out: num(env.LLM_PRICE_SMALL_OUT, 7_000) },
      large: { in: num(env.LLM_PRICE_LARGE_IN, 4_200), out: num(env.LLM_PRICE_LARGE_OUT, 21_000) },
      embedding: num(env.EMBEDDING_PRICE, 30),
    },
    healthPort: positiveInt(env.HEALTH_PORT) ?? 8001,
  };
}
