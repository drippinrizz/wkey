import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: [
      { find: /^server-only$/, replacement: path.resolve(__dirname, 'scripts/server-only-stub.ts') },
      { find: /^@\//, replacement: path.resolve(__dirname, 'apps/web/src') + '/' },
    ],
  },
  test: {
    include: ['apps/web/test/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['scripts/vitest-setup.ts'],
    globalSetup: ['scripts/vitest-global-setup.ts'],
    testTimeout: 30000,
    fileParallelism: false,
  },
});
