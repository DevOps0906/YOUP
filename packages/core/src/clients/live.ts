import type { ApiClientOptions } from '../client';
import { AdminLiveEvent } from '../contracts/admin';

/** SSE 한 덩어리(빈 줄로 끝나는 블록) */
export interface SseMessage {
  event: string;
  data: string;
}

/**
 * 흘러 들어오는 SSE 텍스트를 블록 단위로 자른다. 덜 온 끝부분은 rest로 돌려준다.
 * 주석 줄(`:`)과 id·retry는 무시한다(재연결은 클라이언트가 직접 한다).
 */
export function parseSse(buffer: string): { messages: SseMessage[]; rest: string } {
  const normalized = buffer.replace(/\r\n?/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const messages: SseMessage[] = [];
  for (const block of blocks) {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      const idx = line.indexOf(':');
      const field = idx === -1 ? line : line.slice(0, idx);
      const value = idx === -1 ? '' : line.slice(idx + 1).replace(/^ /, '');
      if (field === 'event') event = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length > 0 || event !== 'message') messages.push({ event, data: data.join('\n') });
  }
  return { messages, rest };
}

export interface LiveStreamHandlers {
  /** 서버가 구독을 시작했다(`event: ready`) */
  onOpen?: () => void;
  onEvent: (event: AdminLiveEvent) => void;
}

export class LiveStreamError extends Error {
  constructor(public readonly status: number) {
    super(`live stream HTTP ${status}`);
  }
}

/**
 * GET /api/admin/live를 fetch 스트림으로 연다(EventSource는 Authorization 헤더를 못 보내므로 쓰지 않는다).
 * 서버가 닫으면(수명 끝·재배포) 정상 종료로 돌아오고, 실패하면 던진다. 재연결은 부르는 쪽이 한다.
 */
export async function openLiveStream(
  opts: ApiClientOptions,
  handlers: LiveStreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  const headers: Record<string, string> = { accept: 'text/event-stream' };
  const token = await opts.getToken?.();
  if (token) headers.authorization = `Bearer ${token}`;
  else if (opts.devUserId) headers['x-dev-user'] = opts.devUserId;
  const res = await fetch(`${opts.baseUrl.replace(/\/$/, '')}/api/admin/live`, { headers, signal, cache: 'no-store' });
  if (!res.ok || !res.body) throw new LiveStreamError(res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 64_000) throw new LiveStreamError(0); // 끝없이 쌓이는 응답 방어
      const parsed = parseSse(buffer);
      buffer = parsed.rest;
      for (const msg of parsed.messages) {
        if (msg.event === 'ready') handlers.onOpen?.();
        else if (msg.event === 'change') {
          let raw: unknown;
          try {
            raw = JSON.parse(msg.data);
          } catch {
            continue;
          }
          const ev = AdminLiveEvent.safeParse(raw);
          if (ev.success) handlers.onEvent(ev.data);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
