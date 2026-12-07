import { describe, expect, it } from 'vitest';
import { EMBEDDING_DIMS, createOpenAiEmbeddings, mockEmbedding, toVectorLiteral } from './embeddings';
import { LlmError, costWon, createClaudeLlm, createMockLlm, extractJson } from './llm';

const cos = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);

describe('mock 임베딩', () => {
  it('1536차원 · 정규화 · 같은 글은 같은 벡터', () => {
    const a = mockEmbedding('겨울밤 낭독회 책');
    expect(a).toHaveLength(EMBEDDING_DIMS);
    expect(Math.abs(cos(a, a) - 1)).toBeLessThan(1e-9);
    expect(mockEmbedding('겨울밤 낭독회 책')).toEqual(a);
    expect(mockEmbedding('')).toHaveLength(EMBEDDING_DIMS);
  });

  it('낱말이 겹치면 더 가깝다', () => {
    const q = mockEmbedding('전시 사진');
    expect(cos(q, mockEmbedding('사진 전시 기획전'))).toBeGreaterThan(cos(q, mockEmbedding('손뜨개 클래스')));
  });

  it('pgvector 문자열은 1536칸만 허용', () => {
    expect(toVectorLiteral(mockEmbedding('a')).split(',')).toHaveLength(EMBEDDING_DIMS);
    expect(() => toVectorLiteral([1, 2])).toThrow();
  });
});

describe('LLM 공급자', () => {
  it('mock은 프롬프트가 준 결정적 응답 · 비용 0', async () => {
    const res = await createMockLlm().complete({ tier: 'large', promptVersion: 'p@1', system: 's', user: 'u', mock: () => '{"a":1}' });
    expect(res).toMatchObject({ text: '{"a":1}', model: 'mock-large@p@1', costWon: 0 });
  });

  it('Claude Messages API: 헤더 · 본문 · 사용량 → 원 단가', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fakeFetch = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return Response.json({ content: [{ type: 'text', text: '{"ok":true}' }], usage: { input_tokens: 1000, output_tokens: 200 }, model: 'm-large' });
    }) as unknown as typeof fetch;
    const llm = createClaudeLlm({
      apiKey: 'sk-test',
      models: { small: 'm-small', large: 'm-large' },
      prices: { small: { in: 1, out: 1 }, large: { in: 4200, out: 21000 } },
      fetchImpl: fakeFetch,
    });
    const res = await llm.complete({ tier: 'large', promptVersion: 'p', system: 'sys', user: 'hi', mock: () => '' });
    expect(seen?.url).toBe('https://api.anthropic.com/v1/messages');
    const headers = seen?.init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('sk-test');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(JSON.parse(String(seen?.init.body))).toMatchObject({ model: 'm-large', system: 'sys', messages: [{ role: 'user', content: 'hi' }] });
    expect(res).toEqual({ text: '{"ok":true}', model: 'm-large', tokensIn: 1000, tokensOut: 200, costWon: costWon(1000, 200, { in: 4200, out: 21000 }) });
    expect(res.costWon).toBe(9);
  });

  it('HTTP 오류는 LlmError (키·본문을 문구에 넣지 않음)', async () => {
    const llm = createClaudeLlm({
      apiKey: 'sk-secret',
      models: { small: 's', large: 'l' },
      prices: { small: { in: 0, out: 0 }, large: { in: 0, out: 0 } },
      fetchImpl: (async () => new Response('nope', { status: 529 })) as unknown as typeof fetch,
    });
    const err = await llm.complete({ tier: 'small', promptVersion: 'p', system: '', user: '', mock: () => '' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(String((err as Error).message)).not.toContain('sk-secret');
  });

  it('OpenAI 임베딩: dimensions 1536 요청 · 모양 검사', async () => {
    const vec = new Array<number>(EMBEDDING_DIMS).fill(0.01);
    const emb = createOpenAiEmbeddings({
      apiKey: 'k',
      model: 'text-embedding-3-small',
      priceWonPerMTok: 30,
      fetchImpl: (async (_u: string, init: RequestInit) => {
        expect(JSON.parse(String(init.body))).toMatchObject({ dimensions: EMBEDDING_DIMS, input: ['a', 'b'] });
        return Response.json({ data: [{ index: 1, embedding: vec }, { index: 0, embedding: vec }], usage: { total_tokens: 10 } });
      }) as unknown as typeof fetch,
    });
    await expect(emb.embed(['a', 'b'])).resolves.toMatchObject({ tokens: 10, costWon: 1 });
    const bad = createOpenAiEmbeddings({
      apiKey: 'k',
      model: 'm',
      priceWonPerMTok: 0,
      fetchImpl: (async () => Response.json({ data: [{ index: 0, embedding: [1, 2] }] })) as unknown as typeof fetch,
    });
    await expect(bad.embed(['a'])).rejects.toBeInstanceOf(LlmError);
  });

  it('JSON 꺼내기: 코드 블록 · 앞뒤 말 허용, 아니면 undefined', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('결과: {"a":[1,2]} 끝')).toEqual({ a: [1, 2] });
    expect(extractJson('없어요')).toBeUndefined();
    expect(extractJson('{깨짐')).toBeUndefined();
  });
});
