import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: [
      { find: /^server-only$/, replacement: path.resolve(__dirname, 'scripts/server-only-stub.ts') },
      { find: /^@\//, replacement: path.resolve(__dirname, 'apps/web/src') + '/' },
      { find: /^@wkey\/templates$/, replacement: path.resolve(__dirname, 'packages/templates/src/index.ts') },
      { find: /^@wkey\/templates\/catalog$/, replacement: path.resolve(__dirname, 'packages/templates/src/catalog/index.ts') },
      { find: /^@wkey\/renderer\/node$/, replacement: path.resolve(__dirname, 'packages/renderer/src/node.ts') },
      { find: /^@wkey\/renderer$/, replacement: path.resolve(__dirname, 'packages/renderer/src/index.ts') },
    ],
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/web/test/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['scripts/vitest-setup.ts'],
    globalSetup: ['scripts/vitest-global-setup.ts'],
    testTimeout: 30000,
    fileParallelism: false,
  },
});
