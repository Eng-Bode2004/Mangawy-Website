import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// The live Mangawy API by default, like the app; API_PROXY=http://localhost:4000
// uses a local backend (bun run dev:memory) instead.
const apiTarget = (process.env.API_PROXY ?? 'https://mangawy-backend-mangawy.cloud.thalmet.com').replace(/\/+$/, '');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    port: 5181,
    // Streaming pages call the real API at /api/v1, proxied to apiTarget.
    // A local target keeps the browser's Host header, so the API builds playback
    // URLs on this origin (same-origin through the proxy).
    proxy: { '/api': { target: apiTarget, changeOrigin: !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(apiTarget), secure: true } },
  },
  preview: { port: 4173 },
});
