import type { z } from 'zod';
import type { ApiError, ErrorCode } from '@youp/core/contracts';
import { errorMessages } from '@youp/core/domain';
import { listEnv, readEnv } from './env';
import { HttpError, errorStatus, mapPgError, type PgErrorContext } from './errors';

const ALLOW_HEADERS = 'authorization, content-type, x-dev-user, x-kiosk-key, idempotency-key';
const ALLOW_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';

export function json<T>(data: T, status = 200): Response {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

export function errorJson(code: ErrorCode, status: number = errorStatus[code]): Response {
  const body: ApiError = { error: { code, message: errorMessages[code] } };
  return json(body, status);
}

function applyCors(req: Request, res: Response): Response {
  const origin = req.headers.get('origin');
  if (origin && listEnv(readEnv().CORS_ORIGINS).includes(origin)) {
    res.headers.set('access-control-allow-origin', origin);
    res.headers.set('access-control-allow-headers', ALLOW_HEADERS);
    res.headers.set('access-control-allow-methods', ALLOW_METHODS);
    res.headers.set('access-control-max-age', '600');
  }
  res.headers.append('vary', 'Origin');
  return res;
}

/** OPTIONS preflight. 허용 목록에 없는 origin에는 CORS 헤더를 주지 않는다. */
export function preflight(req: Request): Response {
  return applyCors(req, new Response(null, { status: 204 }));
}

export function toErrorResponse(err: unknown, route: string, ctx?: PgErrorContext): Response {
  if (err instanceof HttpError) return errorJson(err.code, err.status);
  const mapped = mapPgError(err, ctx);
  if (mapped) return errorJson(mapped);
  // 상세는 서버 로그에만 (SQL 매개변수·스택은 응답에 넣지 않는다)
  const e = err as { code?: unknown; message?: unknown } | null;
  console.error('[api] internal error', {
    route,
    code: typeof e?.code === 'string' ? e.code : undefined,
    message: typeof e?.message === 'string' ? e.message : String(err),
  });
  return errorJson('INTERNAL');
}

export interface RouteOptions extends PgErrorContext {
  name: string;
}

/** 공통 감싸기: 오류 → ApiError 형식, CORS 헤더 */
export function route<Ctx = unknown>(
  opts: RouteOptions,
  fn: (req: Request, ctx: Ctx) => Promise<Response>,
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    let res: Response;
    try {
      res = await fn(req, ctx);
    } catch (err) {
      res = toErrorResponse(err, opts.name, opts);
    }
    return applyCors(req, res);
  };
}

export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError('BAD_REQUEST');
  }
  return parseOr400(schema, raw);
}

export function readQuery<S extends z.ZodType>(req: Request, schema: S): z.infer<S> {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  return parseOr400(schema, params);
}

export function parseOr400<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new HttpError('BAD_REQUEST');
  return parsed.data;
}
