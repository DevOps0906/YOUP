import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * 앱·콘솔 전용 Supabase 클라이언트 — anon 키만 받는다 (service_role 금지, AGENTS.md 4장).
 * 세션(JWT)은 api 호출의 Authorization 헤더로도 쓴다.
 */
export function createYoupClient(url: string, anonKey: string): SupabaseClient {
  if (anonKey.startsWith('sb_secret_') || /service_role/i.test(decodeRole(anonKey))) {
    throw new Error('service_role 키는 앱·콘솔에서 쓸 수 없습니다');
  }
  return createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
}

function decodeRole(jwt: string): string {
  try {
    const part = jwt.split('.')[1] ?? '';
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).role ?? '';
  } catch {
    return '';
  }
}
