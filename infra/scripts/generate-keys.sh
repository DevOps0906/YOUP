#!/bin/sh
# env/.env.example 을 복사해 비밀값을 채운 env/.env 를 만든다. 이미 있으면 덮어쓰지 않는다.
# JWT(anon·service_role)는 HS256으로 JWT_SECRET에 서명한다 — Supabase 공식 utils/generate-keys.sh와 같은 방식.
# 사용 (infra/ 에서): sh scripts/generate-keys.sh
set -eu
cd "$(dirname "$0")/.."
EXAMPLE=env/.env.example
OUT=env/.env

if [ -e "$OUT" ]; then
  echo "❌ $OUT 이 이미 있습니다. 키를 바꾸려면 직접 지우고 다시 실행하세요(기존 DB·로그인 토큰이 무효가 됩니다)." >&2
  exit 1
fi
command -v openssl >/dev/null 2>&1 || { echo "❌ openssl 이 필요합니다." >&2; exit 1; }

b64url() { openssl enc -base64 -A | tr '+/' '-_' | tr -d '='; }
sign_jwt() {   # $1 = role
  now=$(date +%s); exp=$((now + 5 * 365 * 24 * 3600))
  header=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  payload=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$now" "$exp" | b64url)
  sig=$(printf '%s.%s' "$header" "$payload" | openssl dgst -binary -sha256 -hmac "$JWT_SECRET" | b64url)
  printf '%s.%s.%s' "$header" "$payload" "$sig"
}

POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 32)
ANON_KEY=$(sign_jwt anon)
SERVICE_ROLE_KEY=$(sign_jwt service_role)
SECRET_KEY_BASE=$(openssl rand -base64 48 | tr -d '\n')
REALTIME_DB_ENC_KEY=$(openssl rand -hex 8)

umask 077
awk -v pg="$POSTGRES_PASSWORD" -v js="$JWT_SECRET" -v ak="$ANON_KEY" -v sk="$SERVICE_ROLE_KEY" \
    -v kb="$SECRET_KEY_BASE" -v rk="$REALTIME_DB_ENC_KEY" '
  /^POSTGRES_PASSWORD=$/   { print "POSTGRES_PASSWORD=" pg; next }
  /^JWT_SECRET=$/          { print "JWT_SECRET=" js; next }
  /^ANON_KEY=$/            { print "ANON_KEY=" ak; next }
  /^SERVICE_ROLE_KEY=$/    { print "SERVICE_ROLE_KEY=" sk; next }
  /^SECRET_KEY_BASE=$/     { print "SECRET_KEY_BASE=" kb; next }
  /^REALTIME_DB_ENC_KEY=$/ { print "REALTIME_DB_ENC_KEY=" rk; next }
  /^PUBLIC_URL=$/          { print "PUBLIC_URL=http://localhost:8000"; next }
  /^SITE_ADDRESS=$/        { print "SITE_ADDRESS=:80"; next }
  /^SITE_URL=$/            { print "SITE_URL=http://localhost:3000"; next }
  /^JWT_EXPIRY=$/          { print "JWT_EXPIRY=3600"; next }
  { print }
' "$EXAMPLE" > "$OUT"

echo "✅ $OUT 생성 (권한 600). 키 값은 화면에 출력하지 않습니다."
echo "   다음: docker compose --env-file env/.env -f docker-compose.yml -f docker-compose.dev.yml up -d"
