#!/usr/bin/env node
// 비밀값 유출 검사 (Node 내장 모듈만 사용).
// 사용법:
//   node .github/scripts/check-secrets.mjs            저장소 파일 전체(git ls-files: 추적 + 무시되지 않은 새 파일)
//   node .github/scripts/check-secrets.mjs --build    빌드 산출물(apps/*/out, apps/*/.next/static)
//   node .github/scripts/check-secrets.mjs <경로...>   지정한 파일·폴더
// 출력은 "파일:줄  규칙 이름"만 남기고 비밀값 원문은 출력하지 않는다.
// 종료 코드: 0 통과 · 1 비밀값 발견 · 2 실행 오류

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKIP_DIRS = new Set(['node_modules', '.git', '.turbo', '.pnpm-store']);
const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.icns', '.bmp', '.tif', '.tiff',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.zip', '.gz', '.tgz', '.br', '.zst', '.7z', '.rar', '.jar',
  '.pdf', '.mp3', '.mp4', '.mov', '.webm', '.wav', '.ogg',
  '.wasm', '.exe', '.dll', '.so', '.dylib', '.node', '.bin', '.keystore', '.jks',
]);
const MAX_BYTES = 10 * 1024 * 1024;

// 자기 자신의 소스가 걸리지 않도록 패턴 일부를 조합한다.
const PEM_MARK = '-'.repeat(5);
const PEM_RE = new RegExp(`${PEM_MARK}BEGIN [A-Z0-9 ]*PRIVATE KEY${PEM_MARK}`);
const JWT_RE = /eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;
const SB_SECRET_RE = /sb_secret_[A-Za-z0-9_-]{8,}/;
const ANTHROPIC_RE = /sk-ant-[A-Za-z0-9_-]{20,}/;
const OPENAI_RE = /(?<![A-Za-z0-9_-])sk-(?!ant-)(?:proj-|svcacct-|admin-)?([A-Za-z0-9_-]{20,})/g;
const SERVICE_ROLE_ENV_RE = /(?:^|[\s"'`;{,])(?:export\s+)?SUPABASE_SERVICE_ROLE_KEY[ \t]*=[ \t]*(.*)$/;

function jwtRole(payloadB64) {
  try {
    const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    return typeof payload?.role === 'string' ? payload.role : undefined;
  } catch {
    return undefined;
  }
}

function hasServiceRoleJwt(line) {
  for (const m of line.matchAll(JWT_RE)) {
    if (jwtRole(m[1]) === 'service_role') return true;
  }
  return false;
}

function hasOpenAiKey(line) {
  for (const m of line.matchAll(OPENAI_RE)) {
    const body = m[1].replace(/[_-]/g, '');
    if (body.length >= 20 && /[0-9]/.test(body) && /[A-Za-z]/.test(body)) return true;
  }
  return false;
}

// service_role 키 환경변수 대입 줄에 실제 값이 있는지. 빈 값·변수 참조($X, ${X})·<자리표시>는 통과.
function hasServiceRoleAssignment(line) {
  const m = line.match(SERVICE_ROLE_ENV_RE);
  if (!m) return false;
  let value = m[1].trim();
  if (value.startsWith('#')) return false;
  value = value.replace(/\s+#.*$/, '').trim();
  value = value.replace(/^["'`]|["'`;,]+$/g, '').trim();
  if (value === '' || value === '""' || value === "''") return false;
  if (value.startsWith('$') || /^<[^>]*>$/.test(value)) return false;
  return true;
}

const RULES = [
  { name: 'supabase-service-role-jwt', test: hasServiceRoleJwt },
  { name: 'supabase-secret-key', test: (l) => SB_SECRET_RE.test(l) },
  { name: 'supabase-service-role-env', test: hasServiceRoleAssignment },
  { name: 'private-key-block', test: (l) => PEM_RE.test(l) },
  { name: 'anthropic-api-key', test: (l) => ANTHROPIC_RE.test(l) },
  { name: 'openai-api-key', test: hasOpenAiKey },
];

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

function walk(target, out) {
  let st;
  try {
    st = statSync(target);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    if (SKIP_DIRS.has(path.basename(target))) return;
    for (const name of readdirSync(target)) walk(path.join(target, name), out);
  } else if (st.isFile()) {
    out.push(target);
  }
}

function gitFiles() {
  const stdout = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  return stdout
    .split('\0')
    .filter(Boolean)
    .filter((f) => !f.split('/').some((seg) => SKIP_DIRS.has(seg)))
    .map((f) => path.join(ROOT, f));
}

function buildTargets() {
  const targets = [];
  const appsDir = path.join(ROOT, 'apps');
  if (existsSync(appsDir)) {
    for (const app of readdirSync(appsDir)) {
      for (const sub of ['out', path.join('.next', 'static')]) {
        const dir = path.join(appsDir, app, sub);
        if (existsSync(dir)) targets.push(dir);
      }
    }
  }
  return targets;
}

function isBinary(file, buf) {
  if (BINARY_EXT.has(path.extname(file).toLowerCase())) return true;
  const head = buf.subarray(0, Math.min(buf.length, 8000));
  return head.includes(0);
}

function scanFile(file, findings) {
  let st;
  try {
    st = statSync(file);
  } catch {
    return false; // 삭제된 추적 파일 등
  }
  if (!st.isFile() || st.size > MAX_BYTES) return false;
  const buf = readFileSync(file);
  if (isBinary(file, buf)) return false;
  const lines = buf.toString('utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of RULES) {
      if (rule.test(line)) findings.push({ file: rel(file), line: i + 1, rule: rule.name });
    }
  }
  return true;
}

function main() {
  const args = process.argv.slice(2);
  const build = args.includes('--build');
  const paths = args.filter((a) => !a.startsWith('--'));

  let files = [];
  let label;
  if (build) {
    const targets = buildTargets();
    for (const p of paths) targets.push(path.resolve(ROOT, p));
    label = `빌드 산출물 ${targets.length}곳`;
    if (targets.length === 0) {
      console.log('검사할 빌드 산출물이 없습니다(apps/*/out, apps/*/.next/static). 건너뜁니다.');
      return 0;
    }
    for (const t of targets) walk(t, files);
  } else if (paths.length > 0) {
    label = `지정 경로 ${paths.length}곳`;
    for (const p of paths) walk(path.resolve(ROOT, p), files);
  } else {
    label = '저장소 파일';
    files = gitFiles();
  }

  const findings = [];
  let scanned = 0;
  for (const f of files) if (scanFile(f, findings)) scanned++;

  if (findings.length > 0) {
    console.error(`비밀값 의심 ${findings.length}건 (${label}, 텍스트 파일 ${scanned}개 검사):`);
    for (const f of findings) console.error(`  ${f.file}:${f.line}  ${f.rule}`);
    console.error('값을 지우고 GitHub Secrets 또는 환경별 .env로 옮기세요. 이미 커밋됐다면 키를 즉시 교체하세요.');
    return 1;
  }
  console.log(`비밀값 검사 통과 (${label}, 텍스트 파일 ${scanned}개 검사)`);
  return 0;
}

try {
  process.exitCode = main();
} catch (err) {
  console.error(`비밀값 검사 실행 오류: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 2;
}
