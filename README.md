# YOUP

문화예술로 나서고, 동네에서 이어지는 첫걸음 — 청년 앱 · 기관 콘솔 · AI 에이전트.

MVP 핵심 흐름(청년 앱 · 기관 콘솔 · API)이 들어 있습니다. 외부 DB 없이 바로 시연할 수 있습니다.

## 바로 시연하기 (외부 DB 없음)

```powershell
pnpm install
pnpm --filter @youp/api dev       # :8000 — DB_MODE=memory: PGlite 메모리 DB에 마이그레이션·시드·시연 데이터 적용
pnpm --filter @youp/youth dev     # :3000 — /signup에서 아무 제공사 → 테스트 계정 이름 입력
pnpm --filter @youp/console dev   # :3001 — /login에서 역할(관리자·담당자·보기 전용) 선택
node apps/api/demo/smoke.mjs      # API 흐름 18단계 자동 점검
```

| 확인할 것 | 방법 |
| --- | --- |
| QR 인증 | 콘솔 `/kiosk/qr/?site=00000000-0000-0000-0000-0000000000e1` (기기 키 `demo-kiosk`) → 청년 앱 `/checkin`의 ‘QR 내용 직접 입력’ |
| 위치 50m | 시연 행사장은 37.5012, 127.0371. PC에서는 브라우저 개발자 도구 Sensors로 위치를 이 근처로 바꾼다 |
| 초기화 | api를 다시 켜면 메모리 DB가 처음 상태로 돌아간다 |

- 메모리 DB·mock 로그인·시연 기본값은 `DB_MODE=memory`이고 운영이 아닐 때만 켜집니다. 실제 DB는 `apps/api/.env.local`에 `DB_MODE=postgres`와 `DATABASE_URL`.
- 로그인은 테스트용 mock입니다(실계정 연결 전). 각 앱 README의 ‘테스트 로그인’ 참고.

| 먼저 읽기 | 위치 |
| --- | --- |
| 개발 기획서 | `docs/YOUP_개발기획서.md` |
| UI 디자인 명세 (시안 기준) | `docs/design/UI_디자인_명세.md` |
| 기능 명세 | `docs/specs/` |
| 결정 기록 | `docs/decisions/` |
| DB | `packages/db/` |
| 시안 | 청년 앱 https://claude.ai/artifact/PgB6FNTymF51QxACWKJBdB · 기관 콘솔 https://claude.ai/artifact/82yyUMYhPciBp3Stzxunvt |
