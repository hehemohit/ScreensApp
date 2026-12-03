// The screens are their own build and their own deploy (the organiser, 15
// October): a site or AMS release cannot take the stage down. They share one
// file with AMS, stage-rules.ts, reached as @ams like the site reaches it.
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('.', import.meta.url));
const parent = fileURLToPath(new URL('..', import.meta.url));
const df26 = fileURLToPath(new URL('../../df26', import.meta.url));
const ams = existsSync(join(parent, 'stage-rules.ts')) ? parent.replace(/\/$/, '') : `${df26}/ams`;
const pub = fileURLToPath(new URL('./public', import.meta.url));

/** Every file under a folder, as paths from it with forward slashes. */
const filesIn = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? filesIn(p).map((x) => `${f}/${x}`) : [f];
});

/**
 * precache.json: every file the build makes, and the fonts, for the worker to
 * fetch the moment it installs (public/sw.js). Left to fetch them as they were
 * used, a screen whose internet went before a shape's first confetti burst
 * would never have it. The worker itself is not on the list.
 */
const precache = (): Plugin => ({
  name: 'df26-precache',
  apply: 'build',
  generateBundle(_, bundle) {
    const built = Object.keys(bundle);
    const fonts = filesIn(pub).filter((f) => f !== 'sw.js');
    const files = ['/', ...[...built, ...fonts].map((f) => `/${f}`)];
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(files) });
  },
});

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // Every file by the screens' own tsconfig, the site's logo.ts too: left to find its nearest, that file
  // gets the site's, which extends Astro's -- not installed where the screens build alone (the deploy job, 24 Oct).
  tsconfig: 'tsconfig.json',
  plugins: [react(), precache()],
  // @site points to local ./src so LocalScreens owns its own swappable logo.ts.
  resolve: { alias: { '@ams': ams, '@site': `${repo}src` } },
  server: {
    port: 4331,
    host: '127.0.0.1',
    // AMS through the page's own address, as nginx does it in production, so
    // the socket and the first-paint fetch are same-origin here too.
    proxy: { '/api': { target: process.env.AMS_DEV_URL ?? 'http://127.0.0.1:4314', ws: true } },
    fs: { allow: [repo, parent, df26] },
  },
  // The built app, served as nginx will serve it, for trying the worker locally.
  preview: { port: 4332, host: '127.0.0.1', proxy: { '/api': { target: process.env.AMS_DEV_URL ?? 'http://127.0.0.1:4314', ws: true } } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  test: { include: ['test/**/*.test.ts'], environment: 'node' },
});
