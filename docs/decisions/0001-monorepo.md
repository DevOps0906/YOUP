# 0001. 레포 하나(모노레포)로 간다

- 상태: 채택 (2026-12-07)

## 배경
청년 앱·기관 콘솔·api·ai-worker가 같은 DB 타입과 API 규칙을 쓴다. 레포를 나누면 스키마 변경이 한쪽에만 반영되는 사고가 반복된다.

## 결정
pnpm workspace + Turborepo. `apps/`, `workers/`, `packages/`, `infra/`, `docs/`. 앱끼리는 서로 import하지 않고, 공통은 `packages`로만.

## 메모
외주·별도 팀·오픈소스 공개가 생기면 `git subtree split`으로 분리한다.
