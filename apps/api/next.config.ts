import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@youp/core'],
  // 시연용 메모리 DB(PGlite)는 WASM 파일을 함께 읽으므로 번들하지 않는다
  serverExternalPackages: ['@electric-sql/pglite', '@electric-sql/pglite-pgvector'],
};

export default config;
