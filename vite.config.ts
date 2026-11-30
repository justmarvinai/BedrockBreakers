import { defineConfig } from 'vitest/config';

// base './' keeps every asset URL relative, so the same dist/ folder works on
// Vercel (served from /) and from file:// inside an Electron wrapper later.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
  server: {
    host: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
