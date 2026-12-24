import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    postcss: {
      plugins: [],
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost' } },
    // Levantar um jsdom custa ~0,8 s por arquivo, e os testes de lógica pura (.test.ts)
    // não têm o que fazer com ele. Quem precisa de DOM num .test.ts declara no próprio
    // arquivo com `// @vitest-environment jsdom`, que tem precedência sobre isto.
    environmentMatchGlobs: [['**/*.test.ts', 'node']],
    // threads em vez do pool padrão (forks): mesma suíte, ~9% menos tempo, porque os
    // workers não pagam um processo novo por arquivo. `isolate` continua ligado — medido
    // com ele desligado, 82 testes quebram por estado vazando entre arquivos.
    pool: 'threads',
    setupFiles: ['./src/test-setup.ts'],
    css: false,
  },
});
