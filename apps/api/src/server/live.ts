import pg from 'pg';
import { AdminLiveEvent } from '@youp/core/contracts';
import { memoryDbEnabled, requireEnv } from './env';
import { memoryListen } from './memory-db';

/**
 * 콘솔 현황 실시간 (ADR 0009). DB 트리거가 pg_notify('org_live')로 보낸 집계 변경을
 * 프로세스당 연결 하나로 LISTEN하고, 기관별 구독자(SSE 스트림)에게 나눠 준다.
 * 개인 정보는 오지 않는다(기관 · 지표 · 집계 값). 형식이 틀린 알림은 버린다.
 */
export const LIVE_CHANNEL = 'org_live';

type Listener = (event: AdminLiveEvent) => void;
type Stop = () => Promise<void>;

/** 알림 원천: 시작하면 payload 문자열을 흘려보내고, 멈추는 함수를 돌려준다 */
export type LiveSource = (onPayload: (payload: string) => void) => Promise<Stop>;

export class LiveBus {
  private readonly subs = new Map<string, Set<Listener>>();
  private running: Promise<Stop> | undefined;

  constructor(private readonly source: LiveSource) {}

  get size(): number {
    let n = 0;
    for (const set of this.subs.values()) n += set.size;
    return n;
  }

  /** 구독. 원천이 처음 필요할 때 연결한다. 돌려받은 함수로 해제(마지막 해제 때 원천도 닫음). */
  async subscribe(orgId: string, listener: Listener): Promise<() => void> {
    const key = orgId.toLowerCase();
    let set = this.subs.get(key);
    if (!set) this.subs.set(key, (set = new Set()));
    set.add(listener);
    try {
      await this.ensureRunning();
    } catch (err) {
      this.remove(key, listener);
      throw err;
    }
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.remove(key, listener);
    };
  }

  dispatch(payload: string): void {
    let raw: unknown;
    try {
      raw = JSON.parse(payload);
    } catch {
      return;
    }
    const parsed = AdminLiveEvent.safeParse(raw);
    if (!parsed.success) return;
    const set = this.subs.get(parsed.data.orgId.toLowerCase());
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(parsed.data);
      } catch (err) {
        console.error('[api] live listener error', { message: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  private ensureRunning(): Promise<Stop> {
    this.running ??= this.source((p) => this.dispatch(p)).catch((err: unknown) => {
      this.running = undefined;
      throw err;
    });
    return this.running;
  }

  private remove(key: string, listener: Listener): void {
    const set = this.subs.get(key);
    if (!set) return;
    set.delete(listener);
    if (set.size === 0) this.subs.delete(key);
    if (this.subs.size === 0 && this.running) {
      const running = this.running;
      this.running = undefined;
      running.then((stop) => stop()).catch(() => undefined);
    }
  }
}

/** 실제 Postgres: 전용 연결 하나로 LISTEN. 끊기면 다시 붙는다(최대 30초 간격). */
export function postgresSource(connectionString: string): LiveSource {
  return async (onPayload) => {
    let stopped = false;
    let client: pg.Client | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let delay = 1_000;

    /** initial: 첫 연결 실패는 재시도하지 않고 던진다(LiveBus가 다음 구독 때 원천을 새로 연다 → 루프가 겹치지 않게) */
    const connect = async (initial = false): Promise<void> => {
      const c = new pg.Client({ connectionString });
      c.on('notification', (msg) => {
        if (msg.channel === LIVE_CHANNEL && msg.payload) onPayload(msg.payload);
      });
      const reconnect = () => {
        if (stopped || client !== c) return;
        client = undefined;
        c.end().catch(() => undefined);
        retry = setTimeout(() => {
          connect().catch(() => undefined);
        }, delay);
        delay = Math.min(delay * 2, 30_000);
      };
      c.on('error', (err) => {
        console.error('[api] live listen error', { message: err.message });
        reconnect();
      });
      c.on('end', reconnect);
      client = c;
      try {
        await c.connect();
        await c.query(`listen ${LIVE_CHANNEL}`);
        delay = 1_000;
      } catch (err) {
        if (initial) {
          stopped = true;
          client = undefined;
          await c.end().catch(() => undefined);
        } else {
          reconnect();
        }
        throw err;
      }
    };

    await connect(true);
    return async () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      const c = client;
      client = undefined;
      await c?.end().catch(() => undefined);
    };
  };
}

/** 시연용 메모리 DB(PGlite)의 LISTEN */
export const memorySource: LiveSource = (onPayload) => memoryListen(LIVE_CHANNEL, onPayload);

let bus: LiveBus | undefined;

export function getLiveBus(): LiveBus {
  bus ??= new LiveBus(memoryDbEnabled() ? memorySource : postgresSource(requireEnv('DATABASE_URL')));
  return bus;
}

// ---------------------------------------------------------------------------
// SSE 응답
// ---------------------------------------------------------------------------

export const LIVE_LIMITS = {
  /** 프록시가 끊지 않게 보내는 주석 줄 간격 */
  heartbeatMs: 25_000,
  /** 스트림 수명. 끝나면 닫고 클라이언트가 새 토큰으로 다시 연다(권한·토큰 만료를 다시 확인) */
  maxLifetimeMs: 5 * 60_000,
  perUser: 3,
  total: 500,
};

const openByUser = new Map<string, number>();
let openTotal = 0;

/** 동시 스트림 수 제한. 자리가 없으면 false */
export function reserveStream(userId: string, limits = LIVE_LIMITS): (() => void) | null {
  const mine = openByUser.get(userId) ?? 0;
  if (mine >= limits.perUser || openTotal >= limits.total) return null;
  openByUser.set(userId, mine + 1);
  openTotal++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    openTotal--;
    const left = (openByUser.get(userId) ?? 1) - 1;
    if (left <= 0) openByUser.delete(userId);
    else openByUser.set(userId, left);
  };
}

export function sseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * 기관 하나의 변경을 흘려보내는 SSE 스트림. 첫 프레임은 `ready`, 이후 `change`.
 * 클라이언트가 끊거나(signal) 수명이 끝나면 구독을 풀고 닫는다.
 */
export function liveStream(
  liveBus: LiveBus,
  orgId: string,
  signal: AbortSignal,
  onClose: () => void,
  limits = LIVE_LIMITS,
): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  let cleanup: (() => void) | undefined;
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const timers: ReturnType<typeof setTimeout>[] = [];
      let unsubscribe: (() => void) | undefined;
      let heartbeat: ReturnType<typeof setInterval> | undefined;
      const close = () => {
        if (closed) return;
        closed = true;
        for (const t of timers) clearTimeout(t);
        clearInterval(heartbeat);
        unsubscribe?.();
        signal.removeEventListener('abort', close);
        onClose();
        try {
          controller.close();
        } catch {
          // 이미 닫힘
        }
      };
      cleanup = close;
      const send = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(text));
        } catch {
          close();
        }
      };
      heartbeat = setInterval(() => send(': ping\n\n'), limits.heartbeatMs);
      timers.push(setTimeout(close, limits.maxLifetimeMs));
      signal.addEventListener('abort', close);
      if (signal.aborted) return close();
      try {
        unsubscribe = await liveBus.subscribe(orgId, (ev) => send(sseFrame('change', ev)));
      } catch (err) {
        console.error('[api] live subscribe failed', { message: err instanceof Error ? err.message : String(err) });
        return close();
      }
      if (closed) return unsubscribe();
      send('retry: 3000\n\n');
      send(sseFrame('ready', {}));
    },
    cancel() {
      cleanup?.();
    },
  });
}
