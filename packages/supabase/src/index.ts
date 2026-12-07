import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type { SupabaseClient };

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

export type LiveStatus = 'connecting' | 'live' | 'offline';

/**
 * 콘솔 현황 실시간 (ADR 0009 · 명세 11): 자기 기관의 `org_live_counters` · `agent_proposals` 변경 구독.
 * RLS `org_rows` 정책이 다른 기관 행을 막는다. 바뀐 행 내용은 쓰지 않고 "바뀌었다"만 알린다(화면이 api로 다시 읽음).
 * 돌려받은 함수로 구독을 해제한다.
 */
export function subscribeOrgLive(
  client: SupabaseClient,
  orgId: string,
  accessToken: string | null,
  onChange: () => void,
  onStatus: (status: LiveStatus) => void,
): () => void {
  if (accessToken) void client.realtime.setAuth(accessToken);
  const filter = `org_id=eq.${orgId}`;
  const channel = client
    .channel(`org-live:${orgId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'org_live_counters', filter }, () => onChange())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_proposals', filter }, () => onChange())
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onStatus('live');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onStatus('offline');
    });
  onStatus('connecting');
  return () => {
    void client.removeChannel(channel);
  };
}
