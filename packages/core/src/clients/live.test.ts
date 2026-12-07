import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveStreamError, openLiveStream, parseSse } from './live';

const ORG = '11111111-1111-4111-8111-111111111111';

describe('parseSse', () => {
  it('빈 줄로 끝난 블록만 메시지로, 나머지는 rest로', () => {
    const { messages, rest } = parseSse('event: ready\ndata: {}\n\n: ping\n\nevent: change\ndata: {"a"');
    expect(messages).toEqual([{ event: 'ready', data: '{}' }]);
    expect(rest).toBe('event: change\ndata: {"a"');
  });

  it('CRLF와 여러 data 줄을 처리한다', () => {
    const { messages } = parseSse('event: change\r\ndata: a\r\ndata: b\r\n\r\n');
    expect(messages).toEqual([{ event: 'change', data: 'a\nb' }]);
  });

  it('주석만 있는 블록은 버린다', () => {
    expect(parseSse(': ping\n\n').messages).toEqual([]);
  });
});

function streamResponse(chunks: string[], status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder();
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
  return new Response(body, { status, headers: { 'content-type': 'text/event-stream' } });
}

describe('openLiveStream', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('토큰을 Authorization으로 보내고, 쪼개져 온 이벤트를 계약대로 넘긴다', async () => {
    const fetchMock = vi.fn(async () =>
      streamResponse([
        'event: ready\ndata: {}\n\n',
        `event: change\ndata: {"orgId":"${ORG}","metric":"checkins_today",`,
        '"day":"2026-12-07","value":3}\n\n',
        'event: change\ndata: {"orgId":"not-a-uuid","metric":"x","day":"2026-12-07","value":1}\n\n',
        'event: change\ndata: not json\n\n',
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);
    const onOpen = vi.fn();
    const onEvent = vi.fn();
    await openLiveStream({ baseUrl: 'http://api/', getToken: () => 'tok' }, { onOpen, onEvent }, new AbortController().signal);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/api/admin/live');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onEvent).toHaveBeenCalledTimes(1); // 형식이 틀린 두 건은 버린다
    expect(onEvent).toHaveBeenCalledWith({ orgId: ORG, metric: 'checkins_today', day: '2026-12-07', value: 3 });
  });

  it('실패 응답이면 상태 코드를 담아 던진다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 403 })));
    await expect(
      openLiveStream({ baseUrl: 'http://api', devUserId: ORG }, { onEvent: vi.fn() }, new AbortController().signal),
    ).rejects.toEqual(new LiveStreamError(403));
  });
});
