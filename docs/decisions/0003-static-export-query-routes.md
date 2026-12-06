# 0003. 정적 빌드 + 쿼리 경로

- 상태: 채택 (2026-12-07)

## 배경
Capacitor와 Tauri는 정적 파일을 감싼다. `output: 'export'`에서는 동적 경로(`/event/[id]`)의 id를 빌드 때 알아야 한다.

## 결정
행사·쿠폰처럼 매일 바뀌는 것은 `/event?id=` 형태. 서버 기능(Server Actions 등)은 화면 앱에 쓰지 않고 `apps/api`로만.

## 메모
SEO가 필요한 공개 페이지가 생기면 별도 앱(`apps/web`)으로 만든다.
