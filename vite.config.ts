import { defineConfig } from 'vite';

// The game is published at https://bphaena.github.io/loot-loot-spinn/
// so the built files must be addressed relative to that folder.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/loot-loot-spinn/' : '/',
  build: { chunkSizeWarningLimit: 4000 },
  server: { port: 5173 },
  test: { include: ['tests/**/*.test.ts'] },
}));
