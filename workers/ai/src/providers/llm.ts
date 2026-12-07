/**
 * LLM 공급자 추상화. 실제 호출은 fetch로 Claude Messages API에 직접 한다(SDK 의존성 없음).
 * 키가 없으면 mock 공급자: 프롬프트 모듈이 준 규칙 기반 초안을 그대로 돌려줘 결과가 결정적이다.
 */
export type ModelTier = 'small' | 'large';

export interface LlmRequest {
  tier: ModelTier;
  /** 예: recommend@2026-12-07.1 (src/prompts) */
  promptVersion: string;
  system: string;
  user: string;
  maxTokens?: number;
  /** mock 공급자가 돌려줄 결정적 응답 */
  mock: () => string;
}

export interface LlmResult {
  text: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  costWon: number;
}

export interface LlmProvider {
  readonly name: 'claude' | 'mock';
  complete(req: LlmRequest): Promise<LlmResult>;
}

export interface TierPrice {
  in: number;
  out: number;
}

/** 오류 문구에 키·요청 본문을 넣지 않는다 */
export class LlmError extends Error {}

export class BudgetExceededError extends LlmError {
  constructor() {
    super('monthly LLM budget reached: large model calls stopped');
  }
}

export function costWon(tokensIn: number, tokensOut: number, price: TierPrice): number {
  return Math.ceil((tokensIn * price.in + tokensOut * price.out) / 1_000_000);
}

export function createMockLlm(): LlmProvider {
  return {
    name: 'mock',
    async complete(req) {
      const text = req.mock();
      return {
        text,
        model: `mock-${req.tier}@${req.promptVersion}`,
        tokensIn: Math.ceil((req.system.length + req.user.length) / 4),
        tokensOut: Math.ceil(text.length / 4),
        costWon: 0,
      };
    },
  };
}

export interface ClaudeOptions {
  apiKey: string;
  models: Record<ModelTier, string>;
  prices: Record<ModelTier, TierPrice>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface ClaudeResponse {
  content?: Array<{ type: string; text?: string }>;
  usage?: { input_tokens?: number; output_tokens?: number };
  model?: string;
}

export function createClaudeLlm(opts: ClaudeOptions): LlmProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  return {
    name: 'claude',
    async complete(req) {
      const model = opts.models[req.tier];
      let res: Response;
      try {
        res = await doFetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': opts.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: req.maxTokens ?? 1024,
            temperature: 0,
            system: req.system,
            messages: [{ role: 'user', content: req.user }],
          }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
        });
      } catch {
        throw new LlmError('claude request failed');
      }
      if (!res.ok) throw new LlmError(`claude http ${res.status}`);
      const body = (await res.json().catch(() => null)) as ClaudeResponse | null;
      const text = body?.content?.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('') ?? '';
      const tokensIn = body?.usage?.input_tokens ?? 0;
      const tokensOut = body?.usage?.output_tokens ?? 0;
      return { text, model: body?.model ?? model, tokensIn, tokensOut, costWon: costWon(tokensIn, tokensOut, opts.prices[req.tier]) };
    },
  };
}

/**
 * 월 비용 상한: 이번 달 누적(agent_runs.cost_won + 이번 실행분)이 상한 이상이면 상위(large) 호출을 막는다.
 * 막힌 작업은 BudgetExceededError를 받아 규칙 기반으로 대체한다. 소형(small)은 계속 쓴다.
 */
export function withBudget(provider: LlmProvider, limitWon: number | null, spentWon: () => Promise<number>): LlmProvider {
  if (limitWon === null) return provider;
  return {
    name: provider.name,
    async complete(req) {
      if (req.tier === 'large' && (await spentWon()) >= limitWon) throw new BudgetExceededError();
      return provider.complete(req);
    },
  };
}

/** LLM 응답에서 JSON 한 덩어리를 꺼낸다(```json 감싸기 허용). 실패하면 undefined */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const raw = (fenced?.[1] ?? text).trim();
  const start = raw.search(/[[{]/);
  if (start < 0) return undefined;
  const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
  if (end <= start) return undefined;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as unknown;
  } catch {
    return undefined;
  }
}
