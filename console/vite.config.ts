import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// The screen is served by AMS itself, so it builds into ../public and the Node
// server hands that out. One process, one port, one thing to deploy.
export default defineConfig({
  // Pinned rather than inherited from the working directory, so `npm run build`
  // from the repo root and `vite` from inside ui/ resolve the same index.html.
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), tailwind()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: '../public', emptyOutDir: true },
  // In development the screen runs on 5173 and proxies the API, so there is no
  // CORS to configure and the cookie is same-origin exactly as in production.
  server: { proxy: { '/api': 'http://127.0.0.1:4314' } },
});
