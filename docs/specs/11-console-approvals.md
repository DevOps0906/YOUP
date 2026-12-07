# 11. 기관 콘솔 · 현황 · 승인함 · 행사 · 단계

| 항목 | 내용 |
| --- | --- |
| 목표 | 운영자는 개인 기록 없이 집계를 실시간으로 보고, AI 제안을 승인한 것만 실행한다. |
| 일정 | 2주(웹 골격) · 3~6주 |
| 작업 위치 | `apps/console/src/app/(main)/{page,approvals,events,ladder}` · `apps/console/src/app/m/approvals` · `apps/console/src/features/*` · `apps/api/src/app/api/admin/*` |

## 시안 화면
- [콘솔 · 현황](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Overview) — `/`
- [콘솔 · 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Approvals) — `/approvals`
- [콘솔 · 모바일 승인함](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-MobileApprovals) — `/m/approvals`
- [콘솔 · 행사·미션](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Events) — `/events`
- [콘솔 · 단계·사다리 설정](https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt#artboard-Ladder) — `/ladder`

## 수용 기준
1. **운영자** · 청년이 QR 인증하면 → 현황 숫자가 몇 초 안에 바뀌고 ‘방금 +1’이 잠깐 보인다
2. **운영자** · 승인함에서 ‘승인하고 실행’을 누르면 → 제안이 실행되고 감사 로그에 남는다. ‘되돌리기’는 실행 전까지만
3. **운영자** · L3 제안(포인트 규칙 변경)을 승인하려 하면 → admin 역할이 아니면 거절된다
4. **운영자** · 행사 행을 누르면 → 원문과 AI 미리보기·부담도 루브릭을 나란히 본다
5. **운영자** · 상담사 링크를 만들면 → `youp.kr/j/<code>`가 생기고 가입 수만 집계로 보인다

## API
- `POST /api/admin/proposals/:id` → `decide_proposal()`
- `POST /api/admin/holds/:id` → `decide_hold()`
- Supabase realtime: `org_live_counters`, `agent_proposals` (Supabase 도입 후)
- `GET /api/admin/users`: 유저 관리(`/users`, 2026-12-07 추가). 같은 기관 운영자(`org_members` 역할·O-XXXX·실제 로그인이면 이메일) + `profiles.org_id`가 이 기관인 청년(U-XXXX·가입·단계·참여 수·마지막 참여·탈퇴 여부, 최근 500명 + 전체 수). 닉네임·연령대·연락처는 내보내지 않는다. 모든 운영자 역할이 읽기 가능.
- `GET /api/admin/live` (SSE): Supabase 전까지의 실시간 경로. `event: change` + `AdminLiveEvent`(기관·지표·집계 값). [ADR 0009](../decisions/0009-console-live-sse-then-realtime.md)

## DB
- `v_org_*` 집계 뷰 (5명 미만 null)
- `agent_proposals`, `audit_log`, `org_links`
- 신규 뷰: `v_org_holds` (익명 ID)
- `0004_live_notify.sql`: `pg_notify('org_live')` 트리거(`org_live_counters` · `agent_proposals` · `point_holds`) + Supabase 발행

## 예외 · 빈 상태 · 주의
- 운영자가 개인 테이블 조회 → 0행 (정책 없음)
- 콘솔은 웹 먼저, 같은 빌드를 Tauri로 감쌈
- 모바일 승인함은 같은 빌드의 /m 경로

## 시안 → 구현 메모
- 현황: ‘방금 +1’ 배지는 realtime 이벤트 후 5초간 표시
- 승인함: ‘고쳐서 승인’은 payload 편집 시트 후 승인
- 모바일 승인함: 같은 콘솔 빌드의 좁은 화면 전용 경로
- 행사·미션: 원문 값은 읽기 전용. 미리보기 수정 시 `status='edited'`
- 단계·사다리 설정: 화면에서 직접 수정 불가. ‘변경 제안하기’만
- 유저 관리: 시안 없음. 역할 필터 + 표, 청년은 익명 ID만 (UI 명세 5장)

## 테스트
- 권한: 운영자 points_ledger select → 0행
- E2E: 앱 인증 → 콘솔 숫자 변경 (5초 안)
- E2E: 승인 → 감사 로그 1줄
- E2E: 유저 관리 역할 필터 · 청년은 U-XXXX만 (`e2e/web/tests/users.spec.ts`)

## 완료 기준
- [ ] 위 수용 기준 전부 통과 (E2E 또는 SQL 테스트로)
- [ ] 화면이 시안 아트보드와 같음 (PR에 스크린샷 + 아트보드 링크)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 포커스 확인
- [ ] 포인트·인증이 걸리면 DB 함수 경유, 감사 로그 대상이면 기록 확인
- [ ] 이 명세와 기획서가 바뀐 내용으로 갱신됨
