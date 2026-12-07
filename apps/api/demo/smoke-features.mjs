// 기능 전체 점검(메모리 DB): node apps/api/demo/smoke-features.mjs [baseUrl]
// 설문·MBTI · 이동 비용·신청 · 6자리 코드 인증 · 출석 · 다음 걸음·다이어리 · 쿠폰(PIN) · 추천 이유 · 음성 · 콘솔 화면 데이터
const base = process.argv[2] ?? 'http://localhost:8000';
const SITE = '00000000-0000-0000-0000-0000000000e1';
const EV_WALK = '00000000-0000-0000-0000-0000000000d1';
const EV_BUS = '00000000-0000-0000-0000-0000000000d2';
const DRINK = '00000000-0000-0000-0000-0000000000f4';
let failures = 0;

async function call(method, path, { token, body, headers, form } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      accept: 'application/json',
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text.slice(0, 80); }
  return { status: res.status, json };
}

function check(name, r, expect = (s) => s >= 200 && s < 300, pick = (j) => j) {
  const ok = expect(r.status, r.json);
  if (!ok) failures++;
  console.log(`${ok ? '✅' : '❌'} ${name} → ${r.status}`, JSON.stringify(ok ? pick(r.json) : r.json)?.slice(0, 160));
  return r.json;
}
const code = (c) => (s, j) => j?.error?.code === c;

// 청년
const login = check('청년 로그인', await call('POST', '/api/auth/mock/login', { body: { provider: 'naver', account: `feat${Date.now() % 100000}` } }), undefined, (j) => ({ new: j.isNewUser, signup: j.signupPoints }));
const t = login.accessToken;
check('프로필 · 오늘의 방식 2', await call('PATCH', '/api/profile', { token: t, body: { todayMode: 2, interests: ['exhibition', 'walk'] } }));
check('MBTI 직접 입력 (+300P 1회)', await call('PUT', '/api/mbti', { token: t, body: { source: 'manual', type: 'INFP' } }), undefined, (j) => ({ type: j.type, awarded: j.awarded }));
check('MBTI 다시 → 0P', await call('PUT', '/api/mbti', { token: t, body: { source: 'manual', type: 'INFJ' } }), (s, j) => s === 200 && j.awarded === 0, (j) => ({ awarded: j.awarded }));
check('추천 (방식 2 이하 단계만)', await call('GET', '/api/recommend', { token: t }), (s, j) => s === 200 && j.items.every((i) => i.event.stage <= 2), (j) => j.items.map((i) => `${i.event.stage}단계 ${i.event.title}`));
check('추천 이유', await call('GET', `/api/recommend/why?id=${EV_WALK}`, { token: t }), undefined, (j) => Object.keys(j));
check('이동 비용 (버스 왕복 3,000원)', await call('GET', `/api/travel-cost/${EV_BUS}`, { token: t }), (s, j) => s === 200 && j.travel?.fareRoundTrip === 3000, (j) => j.travel);
check('신청', await call('POST', '/api/applications', { token: t, body: { eventId: EV_BUS } }));
check('중복 신청 → ALREADY_APPLIED', await call('POST', '/api/applications', { token: t, body: { eventId: EV_BUS } }), code('ALREADY_APPLIED'));

const qr = check('키오스크 QR + 6자리 코드', await call('GET', `/api/kiosk/qr-token?site=${SITE}`, { headers: { 'x-kiosk-key': 'demo-kiosk' } }), (s, j) => s === 200 && /^\d{6}$/.test(j.code ?? ''), (j) => ({ code: j.code }));
check('틀린 코드 → CODE_INVALID', await call('POST', '/api/checkin/code', { token: t, body: { site: SITE, code: qr.code === '000000' ? '111111' : '000000', deviceId: 'feat-device-01' } }), code('CODE_INVALID'));
const ck = check('코드 인증 (위치 없이)', await call('POST', '/api/checkin/code', { token: t, body: { site: SITE, code: qr.code, deviceId: 'feat-device-01' } }), undefined, (j) => ({ status: j.status, points: j.points }));
check('출석 도장', await call('POST', '/api/attendance', { token: t }), undefined);
check('어땠나요? good', await call('POST', '/api/feedback', { token: t, body: { checkinId: ck.checkinId, choice: 'good' } }));
check('다음 걸음', await call('GET', '/api/next-step', { token: t }), undefined, (j) => Object.keys(j));
check('다이어리', await call('GET', '/api/diary', { token: t }), undefined, (j) => Object.keys(j));

const wav = new Uint8Array(44 + 32000);
const dv = new DataView(wav.buffer);
[...'RIFF'].forEach((c, i) => (wav[i] = c.charCodeAt(0)));
dv.setUint32(4, 36 + 32000, true);
[...'WAVEfmt '].forEach((c, i) => (wav[8 + i] = c.charCodeAt(0)));
dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
[...'data'].forEach((c, i) => (wav[36 + i] = c.charCodeAt(0)));
dv.setUint32(40, 32000, true);
// 앱(useRecorder)과 같이 녹음 길이(durationSec)를 함께 보낸다
const voiceForm = () => { const f = new FormData(); f.set('audio', new Blob([wav], { type: 'audio/wav' }), 'a.wav'); f.set('durationSec', '1'); return f; };
const noConsent = voiceForm();
check('음성 소감 동의 없음 → CONSENT_REQUIRED', await call('POST', '/api/voice/transcribe', { token: t, form: noConsent }), code('CONSENT_REQUIRED'));
const withConsent = voiceForm(); withConsent.set('consent', '1');
check('음성 소감 받아쓰기 (mock)', await call('POST', '/api/voice/transcribe', { token: t, form: withConsent }), undefined, (j) => ({ text: j.text, provider: j.provider }));

const pts = check('포인트', await call('GET', '/api/me/points', { token: t }), undefined, (j) => ({ balance: j.balance }));
const issue = check('쿠폰 교환 (500P 음료)', await call('POST', '/api/redeem', { token: t, body: { couponId: DRINK } }), undefined, (j) => j);
const mine = check('내 쿠폰', await call('GET', '/api/coupons/mine', { token: t }), undefined, (j) => (j.items ?? j).length);
const issueId = issue?.issueId ?? issue?.id ?? (mine.items ?? mine)?.[0]?.id;
check('PIN 틀림 → PIN_INVALID', await call('POST', `/api/coupons/${issueId}/use`, { token: t, body: { pin: '0000' } }), code('PIN_INVALID'));
check('PIN 1234로 사용 처리', await call('POST', `/api/coupons/${issueId}/use`, { token: t, body: { pin: '1234' } }));
check('포인트 차감 확인', await call('GET', '/api/me/points', { token: t }), (s, j) => s === 200 && j.balance === pts.balance - 500, (j) => ({ balance: j.balance }));

// 운영자
const op = check('운영자 로그인 (admin)', await call('POST', '/api/auth/mock/operator', { body: { account: 'feat-admin', orgRole: 'admin' } }), undefined, () => 'ok');
const o = op.accessToken;
for (const [name, path] of [
  ['설문 집계', '/api/admin/surveys'], ['단계·사다리', '/api/admin/ladder'], ['행사·미션', '/api/admin/events'], ['AI 에이전트', '/api/admin/agents'],
  ['포인트·예산', '/api/admin/points'], ['성과 리포트', `/api/admin/reports?month=${new Date().toISOString().slice(0, 7)}`], ['감사 로그', '/api/admin/audit?page=1'],
]) check(`콘솔 ${name}`, await call('GET', path, { token: o }), undefined, (j) => Object.keys(j).slice(0, 5));
const csv = await fetch(`${base}/api/admin/audit/export`, { headers: { authorization: `Bearer ${o}` } });
const csvText = await csv.text();
const csvOk = csv.ok && /text\/csv/.test(csv.headers.get('content-type') ?? '') && csvText.split('\n').length > 1;
if (!csvOk) failures++;
console.log(`${csvOk ? '✅' : '❌'} 감사 로그 CSV → ${csv.status} (${csvText.split('\n').length}줄)`);

console.log(failures ? `\n❌ 실패 ${failures}건` : '\n✅ 전체 통과');
process.exitCode = failures ? 1 : 0;
