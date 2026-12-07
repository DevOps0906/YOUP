import type { z } from 'zod';

const warned = new Set<string>();

/**
 * DB enum 값 → 계약 enum. DB에 계약에 없는 값이 생겨도 행을 버리지 않고 대체값을 쓰며,
 * 종류(label)·값마다 서버 로그 경고를 한 번만 남긴다.
 */
export function enumOr<S extends z.ZodType<string>>(schema: S, value: unknown, fallback: z.infer<S>, label: string): z.infer<S> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const key = `${label}:${String(value)}`;
  if (!warned.has(key)) {
    warned.add(key);
    console.warn('[api] unknown enum value from DB', { label, value: String(value), fallback });
  }
  return fallback;
}
