import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { mockApi } from './mock-server';

export default defineConfig({
  root: fileURLToPath(new URL('../src/client', import.meta.url)),
  plugins: [react(), tailwind(), mockApi()],
  resolve: { alias: { '@devvit/web/client': fileURLToPath(new URL('./shim-client.ts', import.meta.url)) } },
  server: { port: 5199, host: '127.0.0.1' },
});
