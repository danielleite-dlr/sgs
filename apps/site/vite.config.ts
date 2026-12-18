import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// A configuração do Vitest fica em vitest.config.ts, como no apps/frontend.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5174,
    host: '0.0.0.0',
    strictPort: true,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
