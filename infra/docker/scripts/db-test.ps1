# 빈 Postgres 16 + pgvector에 마이그레이션 전체 → 시드 → SQL 테스트. 끝나면 테스트 컨테이너·볼륨 삭제.
# 개발용 db(프로젝트 youp)와 분리된 compose 프로젝트(youp-dbtest)를 쓴다.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dbDir = Join-Path $root '..\..\packages\db' | Resolve-Path
if (-not $env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD = 'dbtest-' + [guid]::NewGuid().ToString('N') }
$env:DB_PORT = if ($env:DBTEST_PORT) { $env:DBTEST_PORT } else { '54339' }
$compose = @('compose', '-p', 'youp-dbtest', '-f', (Join-Path $root 'compose.yml'), '--profile', 'db')

function Invoke-Sql([string]$rel) {
  Write-Host "▶ $rel"
  docker @compose exec -T db psql -q -U postgres -d youp -v ON_ERROR_STOP=1 -f "/youp-db/$rel"
  if ($LASTEXITCODE -ne 0) { throw "실패: $rel" }
}

try {
  docker @compose up -d --wait db
  if ($LASTEXITCODE -ne 0) { throw 'db 컨테이너 기동 실패' }
  Invoke-Sql 'tests/test_prelude.sql'
  Get-ChildItem (Join-Path $dbDir 'supabase\migrations') -Filter *.sql | Sort-Object Name | ForEach-Object { Invoke-Sql "supabase/migrations/$($_.Name)" }
  Invoke-Sql 'supabase/seed.sql'
  Get-ChildItem (Join-Path $dbDir 'tests') -Filter 'test_*.sql' | Where-Object Name -ne 'test_prelude.sql' | Sort-Object Name | ForEach-Object { Invoke-Sql "tests/$($_.Name)" }
  Write-Host '✅ DB 테스트 통과'
}
finally {
  docker @compose down -v --remove-orphans 2>&1 | Out-Null
}
