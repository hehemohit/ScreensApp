// The site's own faces, copied in rather than fetched from a font service:
// the vendor's machine may lose the venue's internet, and a screen that falls
// back to a system font mid-event lays out differently from the one rehearsed.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../../../df26/public/fonts/', import.meta.url));
const to = fileURLToPath(new URL('../public/fonts/', import.meta.url));
mkdirSync(to, { recursive: true });
if (!existsSync(from)) {
  console.log('fonts: skipped (df26/public/fonts not found)');
} else {
  for (const f of ['gsd-r.woff2', 'gsd-b.woff2', 'open-sans-latin.woff2']) copyFileSync(from + f, to + f);
  console.log('fonts: copied 3');
}
