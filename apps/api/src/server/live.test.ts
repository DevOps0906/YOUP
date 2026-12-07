import { parseSse } from '@youp/core/clients/live';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveBus, liveStream, reserveStream, type LiveSource } from './live';

const ORG_A = '00000000-0000-0000-0000-0000000000a1';
const ORG_B = '00000000-0000-0000-0000-0000000000a2';

function fakeSource() {
  const state = { emit: (_: string) => {}, starts: 0, stops: 0 };
  const source: LiveSource = async (onPayload) => {
    state.starts++;
    state.emit = onPayload;
    return async () => {
      state.stops++;
    };
  };
  return { source, state };
}

const payload = (orgId: string, value: number | null = 1) =>
  JSON.stringify({ orgId, metric: 'checkins_today', day: '2026-12-07', value });

describe('LiveBus', () => {
  it('자기 기관 알림만 받고, 형식이 틀린 알림은 버린다', async () => {
    const { source, state } = fakeSource();
    const bus = new LiveBus(source);
    const a = vi.fn();
    const b = vi.fn();
    await bus.subscribe(ORG_A, a);
    await bus.subscribe(ORG_B, b);
    state.emit(payload(ORG_A, 3));
    state.emit('not json');
    state.emit(JSON.stringify({ orgId: ORG_A, metric: 'x' })); // day·value 없음
    expect(a).toHaveBeenCalledTimes(1);
    expect(a).toHaveBeenCalledWith({ orgId: ORG_A, metric: 'checkins_today', day: '2026-12-07', value: 3 });
    expect(b).not.toHaveBeenCalled();
  });

  it('원천은 한 번만 열고, 마지막 구독이 풀리면 닫는다', async () => {
    const { source, state } = fakeSource();
    const bus = new LiveBus(source);
    const off1 = await bus.subscribe(ORG_A, vi.fn());
    const off2 = await bus.subscribe(ORG_A, vi.fn());
    expect(state.starts).toBe(1);
    off1();
    off1(); // 두 번 불러도 한 번만
    expect(bus.size).toBe(1);
    off2();
    await vi.waitFor(() => expect(state.stops).toBe(1));
    expect(bus.size).toBe(0);
  });

  it('원천 연결이 실패하면 구독을 남기지 않고 다음에 다시 시도한다', async () => {
    let fail = true;
    const bus = new LiveBus(async () => {
      if (fail) throw new Error('down');
      return async () => {};
    });
    await expect(bus.subscribe(ORG_A, vi.fn())).rejects.toThrow('down');
    expect(bus.size).toBe(0);
    fail = false;
    await expect(bus.subscribe(ORG_A, vi.fn())).resolves.toBeTypeOf('function');
  });
});

describe('reserveStream', () => {
  it('사용자별·전체 동시 스트림 수를 넘기면 거절하고, 해제하면 다시 받는다', () => {
    const limits = { heartbeatMs: 1000, maxLifetimeMs: 1000, perUser: 2, total: 3 };
    const r1 = reserveStream('u1', limits);
    const r2 = reserveStream('u1', limits);
    expect(reserveStream('u1', limits)).toBeNull();
    const r3 = reserveStream('u2', limits);
    expect(reserveStream('u3', limits)).toBeNull(); // 전체 3
    r1?.();
    r1?.(); // 두 번 풀어도 한 자리
    const r4 = reserveStream('u1', limits);
    expect(r4).not.toBeNull();
    for (const r of [r2, r3, r4]) r?.();
  });
});

/** 스트림 하나에 reader 하나: 조건을 만족할 때까지 프레임을 읽는다 */
function frameReader(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let buffer = '';
  return async (until: (events: string[]) => boolean) => {
    const frames: { event: string; data: string }[] = [];
    while (!until(frames.map((f) => f.event))) {
      const { value, done } = await reader.read();
      if (done) break;
      const parsed = parseSse(buffer + dec.decode(value, { stream: true }));
      buffer = parsed.rest;
      frames.push(...parsed.messages);
    }
    return frames;
  };
}

describe('liveStream', () => {
  afterEach(() => vi.useRealTimers());

  it('ready 다음 change를 보내고, 끊기면 구독과 자리를 푼다', async () => {
    const { source, state } = fakeSource();
    const bus = new LiveBus(source);
    const ac = new AbortController();
    const onClose = vi.fn();
    const read = frameReader(liveStream(bus, ORG_A, ac.signal, onClose));
    const ready = await read((e) => e.includes('ready'));
    expect(ready.map((f) => f.event)).toEqual(['ready']);

    state.emit(payload(ORG_B, 9)); // 다른 기관 → 안 옴
    state.emit(payload(ORG_A, 4));
    const next = await read((e) => e.includes('change'));
    expect(next).toEqual([{ event: 'change', data: payload(ORG_A, 4) }]);

    ac.abort();
    expect(onClose).toHaveBeenCalledOnce();
    expect(bus.size).toBe(0);
  });

  it('수명이 끝나면 서버가 닫는다', async () => {
    vi.useFakeTimers();
    const { source } = fakeSource();
    const bus = new LiveBus(source);
    const onClose = vi.fn();
    liveStream(bus, ORG_A, new AbortController().signal, onClose, {
      heartbeatMs: 1_000,
      maxLifetimeMs: 5_000,
      perUser: 3,
      total: 10,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onClose).toHaveBeenCalledOnce();
    expect(bus.size).toBe(0);
  });
});
