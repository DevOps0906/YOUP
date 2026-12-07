// 로컬 DB 테스트 (Docker 없이): PGlite에 prelude → 마이그레이션 전체 → 시드 → tests/test_*.sql
// CI의 db 잡(실제 Postgres 16 + pgvector)과 같은 순서. psql 메타 명령(\set 등)은 지원하지 않아 test_smoke의 변수는 치환한다.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { vector } from '@electric-sql/pglite-pgvector';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** psql 변수(\set NAME 'value')를 :NAME 자리에 치환하고 메타 명령 줄은 지운다 */
function psqlCompat(sql) {
  const vars = {};
  const body = sql
    .split('\n')
    .filter((line) => {
      const m = /^\\set\s+(\w+)\s+(.+)$/.exec(line.trim());
      if (m) {
        // psql 규칙: '...'로 감싼 값은 바깥 따옴표를 벗기고 ''를 '로
        const raw = m[2].trim();
        const value = raw.startsWith("'") && raw.endsWith("'") ? raw.slice(1, -1).replace(/''/g, "'") : raw;
        if (m[1] !== 'ON_ERROR_STOP') vars[m[1]] = value;
        return false;
      }
      return !line.trim().startsWith('\\');
    })
    .join('\n');
  return body.replace(/(?<!:):(\w+)\b/g, (all, name) => (name in vars ? vars[name] : all));
}

const db = new PGlite({ extensions: { pgcrypto, citext, vector } });
const files = [
  'tests/test_prelude.sql',
  ...readdirSync(resolve(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => `supabase/migrations/${f}`),
  'supabase/seed.sql',
  ...readdirSync(resolve(root, 'tests')).filter((f) => /^test_.+\.sql$/.test(f) && f !== 'test_prelude.sql').sort().map((f) => `tests/${f}`),
];

let failed = false;
for (const f of files) {
  const started = Date.now();
  try {
    await db.exec(psqlCompat(readFileSync(resolve(root, f), 'utf8')));
    console.log(`✅ ${f} (${Date.now() - started}ms)`);
  } catch (err) {
    console.error(`❌ ${f}: ${err.message}`);
    failed = true;
    break;
  }
}
await db.close();
process.exit(failed ? 1 : 0);
