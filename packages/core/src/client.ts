import type { z } from 'zod';
import * as c from './contracts';

export class ApiRequestError extends Error {
  constructor(
    public readonly code: c.ErrorCode,
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  /** Supabase 세션 JWT. 없으면 Authorization 헤더를 붙이지 않는다. */
  getToken?: () => string | null | Promise<string | null>;
  /** 개발 전용: api가 AUTH_DEV_BYPASS=1일 때만 인정하는 사용자 ID */
  devUserId?: string;
}

/**
 * 요청 도우미. 기능별 클라이언트(`src/clients/<명세 slug>.ts`)는 이것을 받아 만든다:
 * `export const createSurveyApi = ({ request, q }: Requester) => ({ ... })`
 */
export function createRequester(opts: ApiClientOptions) {
  async function send(method: string, path: string, init: { body?: BodyInit; headers?: Record<string, string> }) {
    const headers: Record<string, string> = { accept: 'application/json', ...init.headers };
    const token = await opts.getToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    else if (opts.devUserId) headers['x-dev-user'] = opts.devUserId;
    const res = await fetch(`${opts.baseUrl.replace(/\/$/, '')}${path}`, { method, headers, body: init.body });
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const err = c.ApiError.safeParse(json);
      if (err.success) throw new ApiRequestError(err.data.error.code, err.data.error.message, res.status);
      throw new ApiRequestError('INTERNAL', `HTTP ${res.status}`, res.status);
    }
    return json;
  }

  async function request<S extends z.ZodType>(
    schema: S,
    method: string,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<z.infer<S>> {
    const headers = { ...extraHeaders, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) };
    return schema.parse(await send(method, path, { body: body === undefined ? undefined : JSON.stringify(body), headers }));
  }

  /** multipart 업로드 (음성 등). content-type은 브라우저가 정한다 */
  async function upload<S extends z.ZodType>(schema: S, path: string, form: FormData): Promise<z.infer<S>> {
    return schema.parse(await send('POST', path, { body: form }));
  }

  /** 응답이 JSON이 아닌 파일(CSV·PDF) 받기 */
  async function download(path: string): Promise<Blob> {
    const headers: Record<string, string> = {};
    const token = await opts.getToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    else if (opts.devUserId) headers['x-dev-user'] = opts.devUserId;
    const res = await fetch(`${opts.baseUrl.replace(/\/$/, '')}${path}`, { headers });
    if (!res.ok) {
      const err = c.ApiError.safeParse(await res.json().catch(() => null));
      throw new ApiRequestError(err.success ? err.data.error.code : 'INTERNAL', `HTTP ${res.status}`, res.status);
    }
    return res.blob();
  }

  const q = (params: Record<string, string | number | boolean | undefined>) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) s.set(k, String(v));
    const text = s.toString();
    return text ? `?${text}` : '';
  };

  return { request, upload, download, q };
}

export type Requester = ReturnType<typeof createRequester>;

/** 앱·콘솔이 함께 쓰는 api 클라이언트. 응답은 zod 계약으로 검증한다. */
export function createApiClient(optsOrRequester: ApiClientOptions | Requester) {
  const { request, q } = 'request' in optsOrRequester ? optsOrRequester : createRequester(optsOrRequester);

  return {
    auth: {
      config: () => request(c.AuthConfigResponse, 'GET', '/api/auth/config'),
      /** 테스트용 mock 로그인 (api가 AUTH_MOCK=1이고 운영이 아닐 때만 열림) */
      mockLogin: (body: c.MockLoginRequest) => request(c.LoginResponse, 'POST', '/api/auth/mock/login', body),
      mockOperatorLogin: (body: c.MockOperatorLoginRequest) => request(c.LoginResponse, 'POST', '/api/auth/mock/operator', body),
    },
    me: () => request(c.MeResponse, 'GET', '/api/me'),
    recommend: () => request(c.RecommendResponse, 'GET', '/api/recommend'),
    events: (stage?: number) => request(c.EventListResponse, 'GET', `/api/events${q({ stage })}`),
    preview: (eventId: string) => request(c.EventPreviewResponse, 'GET', `/api/events/${encodeURIComponent(eventId)}/preview`),
    checkin: (body: c.CheckinRequest) => request(c.CheckinResponse, 'POST', '/api/checkin', body),
    attendance: () => request(c.AttendanceResponse, 'POST', '/api/attendance'),
    attendanceMonth: (month: string) => request(c.AttendanceMonthResponse, 'GET', `/api/me/attendance${q({ month })}`),
    feedback: (body: c.FeedbackRequest) => request(c.FeedbackResponse, 'POST', '/api/feedback', body),
    points: () => request(c.PointsResponse, 'GET', '/api/me/points'),
    /** 현장 QR 화면 전용. kioskKey는 기기에 저장된 값(빌드에 넣지 않는다). */
    kioskQr: (site: string, kioskKey: string) =>
      request(c.KioskQrResponse, 'GET', `/api/kiosk/qr-token${q({ site })}`, undefined, { 'x-kiosk-key': kioskKey }),
    admin: {
      overview: () => request(c.AdminOverviewResponse, 'GET', '/api/admin/overview'),
      holds: () => request(c.AdminHoldsResponse, 'GET', '/api/admin/holds'),
      decideHold: (id: string, release: boolean) => request(c.OkResponse, 'POST', `/api/admin/holds/${encodeURIComponent(id)}`, { release }),
      proposals: () => request(c.AdminProposalsResponse, 'GET', '/api/admin/proposals?status=pending'),
      decideProposal: (id: number, approve: boolean) => request(c.OkResponse, 'POST', `/api/admin/proposals/${id}`, { approve }),
      /** 유저 관리: 운영자 명단 + 청년 익명 명단 */
      users: () => request(c.AdminUsersResponse, 'GET', '/api/admin/users'),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
