import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@/': path.resolve(__dirname, 'apps/web/src') + '/',
      '@wkey/templates': path.resolve(__dirname, 'packages/templates/src/index.ts'),
      '@wkey/renderer/node': path.resolve(__dirname, 'packages/renderer/src/node.ts'),
      '@wkey/renderer': path.resolve(__dirname, 'packages/renderer/src/index.ts'),
    },
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/web/test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20000,
    fileParallelism: false,
  },
});
