// 메모리 DB 시연 흐름 점검: node apps/api/demo/smoke.mjs [baseUrl]
// 청년 mock 로그인 → 추천 → 미리보기 → 키오스크 QR → 체크인 → 출석 → 피드백 → 포인트 → 운영자 현황·보류·승인함
const base = process.argv[2] ?? 'http://localhost:8000';
const SITE = '00000000-0000-0000-0000-0000000000e1';

async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      accept: 'application/json',
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function step(name, r, pick = (j) => j) {
  const ok = r.status >= 200 && r.status < 300;
  console.log(`${ok ? '✅' : '❌'} ${name} → ${r.status}`, JSON.stringify(ok ? pick(r.json) : r.json).slice(0, 220));
  if (!ok) process.exitCode = 1;
  return r.json;
}

const cfg = step('auth.config', await call('GET', '/api/auth/config'));
if (cfg?.mode !== 'mock') console.log('   (mock 모드가 아님 — DB_MODE=memory로 띄웠는지 확인)');

const youth = step('청년 mock 로그인', await call('POST', '/api/auth/mock/login', { body: { provider: 'kakao', account: `demo${Date.now() % 100000}` } }), (j) => ({ isNewUser: j.isNewUser, signupPoints: j.signupPoints }));
const t = youth?.accessToken;
step('내 정보', await call('GET', '/api/me', { token: t }));
step('오늘의 할 일', await call('GET', '/api/recommend', { token: t }), (j) => ({ source: j.source, items: j.items.map((i) => `${i.rank}. ${i.event.title} — ${i.reason}`) }));
step('현장 미리보기', await call('GET', '/api/events/00000000-0000-0000-0000-0000000000d1/preview', { token: t }), (j) => ({ title: j.event.title, preview: j.preview?.entry, travel: j.travel }));
const qr = step('키오스크 QR 토큰', await call('GET', `/api/kiosk/qr-token?site=${SITE}`, { headers: { 'x-kiosk-key': 'demo-kiosk' } }), (j) => ({ payload: j.payload, label: j.label }));
const ck = step('QR 체크인 (행사장 32m 안)', await call('POST', '/api/checkin', { token: t, body: { site: qr.site, step: qr.step, token: qr.token, lat: 37.5014, lng: 127.0373, deviceId: `smoke-${Date.now()}` } }));
step('출석 도장', await call('POST', '/api/attendance', { token: t }));
step('어땠나요?', await call('POST', '/api/feedback', { token: t, body: { checkinId: ck?.checkinId, choice: 'good', comment: '조용하고 좋았어요' } }));
step('포인트 원장', await call('GET', '/api/me/points', { token: t }), (j) => ({ balance: j.balance, ledger: j.ledger.map((l) => `${l.reason} ${l.amount > 0 ? '+' : ''}${l.amount}`) }));
const dup = await call('POST', '/api/checkin', { token: t, body: { site: qr.site, step: qr.step, token: qr.token, lat: 37.5014, lng: 127.0373, deviceId: 'smoke-duplicate' } });
const blocked = dup.json?.error?.code === 'ALREADY_CHECKED_IN';
console.log(`${blocked ? '✅' : '❌'} 같은 곳 다시 체크인 → 막혀야 함 → ${dup.status}`, JSON.stringify(dup.json));
if (!blocked) process.exitCode = 1;
const far = await call('POST', '/api/checkin', { token: t, body: { site: qr.site, step: qr.step, token: qr.token, lat: 37.5100, lng: 127.0373, deviceId: 'smoke-far-away' } });
const farOk = far.json?.error?.code === 'OUT_OF_RANGE' || far.json?.error?.code === 'ALREADY_CHECKED_IN';
console.log(`${farOk ? '✅' : '❌'} 50m 밖 체크인 → 막혀야 함 → ${far.status}`, JSON.stringify(far.json));
if (!farOk) process.exitCode = 1;

const op = step('운영자 mock 로그인 (manager)', await call('POST', '/api/auth/mock/operator', { body: { account: 'operator1', orgRole: 'manager' } }), (j) => ({ isNewUser: j.isNewUser }));
const o = op?.accessToken;
step('콘솔 현황', await call('GET', '/api/admin/overview', { token: o }));
const holds = step('적립 보류 목록', await call('GET', '/api/admin/holds', { token: o }), (j) => j.items.map((h) => `${h.anonId} ${h.amount}P ${h.ruleCode}`));
step('승인함 제안 목록', await call('GET', '/api/admin/proposals', { token: o }), (j) => j.items.map((p) => `${p.level} ${p.title}`));
if (holds?.items?.[0]) step('보류 적립 결정', await call('POST', `/api/admin/holds/${holds.items[0].id}`, { token: o, body: { release: true } }));
