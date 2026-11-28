import { defineConfig } from 'vitest/config';

export default defineConfig({
  // VITE_BASE (e.g. "/<repo>/") is set by the deploy workflow from GITHUB_REPOSITORY.
  // Local builds default to a relative base, which also works under a Pages sub-path.
  base: process.env.VITE_BASE || './',
  // The modulepreload polyfill uses fetch(); the game makes no network calls, so drop it.
  build: { outDir: 'dist', modulePreload: { polyfill: false } },
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts', 'tests/render/**/*.test.ts'],
    setupFiles: ['tests/rules/setup.ts'],
  },
});
