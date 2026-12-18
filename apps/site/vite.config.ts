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
    // Em produção o nginx do host do site proxya /public/ para o backend
    // (infra/nginx/gestorbeauty-site.conf). No dev o Vite faz o mesmo papel,
    // para o formulário de contato funcionar sem apontar para outra origem.
    proxy: {
      '/public': {
        target: process.env.VITE_API_URL ?? 'http://127.0.0.1:3010',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
