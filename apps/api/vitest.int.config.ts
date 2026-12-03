import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Integration tests run against the MongoDB replica set from docker compose (pnpm infra:up).
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.int.spec.ts'],
    // The API puts the sample images into the storage when it starts (ADR-038).
    globalSetup: ['test/render-sample-images.ts'],
    setupFiles: ['test/load-env.ts', 'test/mongoose-warnings.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
