/**
 * 현장 QR 내용 형식: `youp:c:<site uuid>:<step>:<token>`
 * - step = floor(epoch초 / 60). 서버는 현재 ±1단계만 허용한다.
 * - token = HMAC(스팟 비밀값, step) 앞 일부. 계산은 서버(apps/api)만 한다.
 */
export const QR_STEP_SECONDS = 60;
const PREFIX = 'youp:c:';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface QrPayload {
  site: string;
  step: number;
  token: string;
}

export function currentStep(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / QR_STEP_SECONDS);
}

export function formatQrPayload(p: QrPayload): string {
  return `${PREFIX}${p.site}:${p.step}:${p.token}`;
}

export function parseQrPayload(text: string): QrPayload | null {
  const raw = text.trim();
  if (!raw.startsWith(PREFIX)) return null;
  const [site, stepText, token, ...rest] = raw.slice(PREFIX.length).split(':');
  if (rest.length || !site || !stepText || !token) return null;
  if (!UUID_RE.test(site) || !/^\d+$/.test(stepText) || !/^[A-Za-z0-9_-]{6,64}$/.test(token)) return null;
  return { site: site.toLowerCase(), step: Number(stepText), token };
}
