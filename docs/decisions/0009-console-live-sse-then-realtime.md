# 0009. 콘솔 현황 실시간: 지금은 api SSE, Supabase를 띄우면 Realtime

- 상태: 채택 (2026-12-07)

## 배경
기획서 6-1과 명세 11은 콘솔 현황을 Supabase Realtime(`org_live_counters` · `agent_proposals`)으로 받는다고 정했다. M1 통과 기준도 "휴대폰 인증 → 콘솔 숫자 5초 안"이다. 그런데 아직 Supabase가 없고(MVP는 api가 `pg`로 DB를 직접 부르고, 시연은 PGlite 메모리 DB), 콘솔은 30초마다 다시 읽고 있었다. Supabase를 띄울 때까지 M1 기준을 확인할 수 없는 상태였다.

## 결정
- DB 트리거(`0004_live_notify.sql`)가 기관 단위 변경을 `pg_notify('org_live')`로 알린다: 오늘 인증 수 · 승인함 · 보류. 알림에는 기관 ID · 지표 · 집계 값만 넣는다(개인 정보 없음).
- **지금 경로**: api가 프로세스당 연결 하나로 `LISTEN`하고 `GET /api/admin/live`(SSE)로 운영자에게 자기 기관 변경만 보낸다. 실제 Postgres와 메모리 DB(PGlite) 모두 같은 방식이다.
  - 인증은 다른 api와 같다(Authorization 헤더 → 운영자 확인). 그래서 EventSource 대신 fetch 스트림을 쓴다(토큰을 URL에 넣지 않는다).
  - 스트림은 5분마다 서버가 닫고 클라이언트가 새 토큰으로 다시 연다(권한·만료 재확인). 사용자당 3개 · 프로세스당 500개까지.
- **목표 경로**: Supabase를 띄우면 같은 마이그레이션이 `supabase_realtime` 발행에 두 테이블을 넣고, 콘솔은 `NEXT_PUBLIC_LIVE_SOURCE=supabase`로 `@youp/supabase`의 `subscribeOrgLive`를 쓴다. RLS `org_rows`가 다른 기관 행을 막는다.
- 콘솔은 `useLiveChanges` 훅 하나로 두 경로를 감싼다. 변경 알림이 오면 api로 현황을 다시 읽는다(숫자 계산은 api·DB만). 30초 주기 새로 고침은 안전망으로 남긴다.

## 결과
- 메모리 DB 흐름 점검(`apps/api/demo/smoke.mjs`)에서 체크인 → 콘솔 알림이 5초 안에 오는지 매번 확인한다.
- api를 여러 대로 늘려도 각 프로세스가 각자 `LISTEN`하므로 그대로 동작한다. 연결 수 제한은 프로세스 단위다.
- Supabase Realtime 경로는 Supabase를 띄운 뒤 직접 확인해야 한다(지금은 코드만 있음).
- 보류 변경은 SSE 경로에서만 실시간이다(`point_holds`는 운영자 RLS 정책이 없어 Realtime 발행에 넣지 않는다). Supabase 경로에서는 30초 새로 고침으로 반영된다.
