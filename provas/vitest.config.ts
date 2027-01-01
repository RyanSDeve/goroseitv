import { defineConfig } from 'vitest/config';

// Provas com servidor local de verdade: um arquivo por vez, porque cada um sobe o seu.
export default defineConfig({
  test: { include: ['provas/**/*.prova.ts'], fileParallelism: false, testTimeout: 60_000, hookTimeout: 60_000 },
});
