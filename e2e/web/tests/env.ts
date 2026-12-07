/** 개발 서버 주소 (각 앱 package.json의 dev 포트와 같다) */
export const URLS = {
  api: process.env.E2E_API_URL ?? 'http://localhost:8000',
  youth: process.env.E2E_YOUTH_URL ?? 'http://localhost:3000',
  console: process.env.E2E_CONSOLE_URL ?? 'http://localhost:3001',
};

/** 시연 데이터(apps/api/demo/seed-demo*.sql)의 고정 ID */
export const DEMO = {
  org: '00000000-0000-0000-0000-0000000000a1',
  /** 도서관 2층 입구 QR 스팟 — 행사 「동네의 기억」 */
  site: '00000000-0000-0000-0000-0000000000e1',
  /** 스팟에서 약 32m 떨어진 곳 (50m 안) */
  nearSite: { latitude: 37.5014, longitude: 127.0373 },
  /** 시연 키오스크 기기 키 (DB_MODE=memory 기본값, 비밀 아님) */
  kioskKey: 'demo-kiosk',
};
