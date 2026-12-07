import { createHash } from 'node:crypto';
import { LlmError } from './llm';

/** DB `vector(1536)`과 같아야 한다 */
export const EMBEDDING_DIMS = 1536;

export interface EmbeddingResult {
  vectors: number[][];
  tokens: number;
  costWon: number;
}

export interface EmbeddingProvider {
  readonly name: 'openai' | 'mock';
  readonly model: string;
  embed(texts: string[]): Promise<EmbeddingResult>;
}

function normalize(v: number[]): number[] {
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return norm === 0 ? v : v.map((x) => x / norm);
}

function features(text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const out: string[] = [];
  for (const w of words) {
    out.push(`w:${w}`);
    const chars = [...w];
    for (let i = 0; i + 1 < chars.length; i++) out.push(`b:${chars[i]}${chars[i + 1]}`);
  }
  return out;
}

/**
 * 키가 없을 때 쓰는 결정적 임베딩: 낱말·글자 2-gram을 해시해 1536칸에 더하고 정규화한다.
 * 같은 글은 늘 같은 벡터, 낱말이 겹칠수록 코사인 유사도가 높다(시연·테스트용, 의미 임베딩 아님).
 */
export function mockEmbedding(text: string): number[] {
  const v = new Array<number>(EMBEDDING_DIMS).fill(0);
  const feats = features(text);
  if (feats.length === 0) {
    v[0] = 1;
    return v;
  }
  for (const f of feats) {
    const h = createHash('sha256').update(f).digest();
    const idx = h.readUInt32BE(0) % EMBEDDING_DIMS;
    v[idx] = (v[idx] ?? 0) + ((h[4] ?? 0) & 1 ? 1 : -1) * (f.startsWith('w:') ? 2 : 1);
  }
  return normalize(v);
}

export function createMockEmbeddings(): EmbeddingProvider {
  return {
    name: 'mock',
    model: 'mock-hash-1536',
    async embed(texts) {
      return { vectors: texts.map(mockEmbedding), tokens: texts.reduce((s, t) => s + Math.ceil(t.length / 4), 0), costWon: 0 };
    },
  };
}

export interface OpenAiEmbeddingOptions {
  apiKey: string;
  model: string;
  priceWonPerMTok: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createOpenAiEmbeddings(opts: OpenAiEmbeddingOptions): EmbeddingProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  return {
    name: 'openai',
    model: opts.model,
    async embed(texts) {
      if (texts.length === 0) return { vectors: [], tokens: 0, costWon: 0 };
      let res: Response;
      try {
        res = await doFetch('https://api.openai.com/v1/embeddings', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opts.apiKey}` },
          body: JSON.stringify({ model: opts.model, input: texts, dimensions: EMBEDDING_DIMS }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
        });
      } catch {
        throw new LlmError('openai embeddings request failed');
      }
      if (!res.ok) throw new LlmError(`openai embeddings http ${res.status}`);
      const body = (await res.json().catch(() => null)) as {
        data?: Array<{ index: number; embedding: number[] }>;
        usage?: { total_tokens?: number };
      } | null;
      const data = [...(body?.data ?? [])].sort((a, b) => a.index - b.index);
      if (data.length !== texts.length || data.some((d) => d.embedding.length !== EMBEDDING_DIMS)) {
        throw new LlmError('openai embeddings: unexpected shape');
      }
      const tokens = body?.usage?.total_tokens ?? 0;
      return { vectors: data.map((d) => d.embedding), tokens, costWon: Math.ceil((tokens * opts.priceWonPerMTok) / 1_000_000) };
    },
  };
}

/** pgvector 입력 문자열 */
export function toVectorLiteral(v: readonly number[]): string {
  if (v.length !== EMBEDDING_DIMS) throw new Error(`embedding must have ${EMBEDDING_DIMS} dims`);
  return `[${v.map((x) => (Number.isFinite(x) ? x.toFixed(6) : '0')).join(',')}]`;
}
