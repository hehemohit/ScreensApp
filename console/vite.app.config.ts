import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// The Stage console as the screens app carries it (the organiser, 22 Oct):
// the same code as AMS's own screen, built from app.html into console-dist,
// which screens-app packs beside the screens and serves at app://console.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), tailwind()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    outDir: '../console-dist',
    emptyOutDir: true,
    rollupOptions: { input: fileURLToPath(new URL('./app.html', import.meta.url)) },
  },
});
