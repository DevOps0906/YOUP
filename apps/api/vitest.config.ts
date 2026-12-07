import { defineConfig } from 'vitest/config';

// 빌드 산출물(.next/standalone)에 복사된 테스트 사본은 돌리지 않는다
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/.next/**'],
  },
});
