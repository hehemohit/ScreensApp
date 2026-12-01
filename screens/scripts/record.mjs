// The vendor's fallback files (the spec: if AMS is down, they play these from
// their own machine), recorded from the wall itself at its real size. Put the
// scene up on the Stage screen first -- Walk-in, or a Countdown to the first
// session -- then, from the repo root:
//   node screens/scripts/record.mjs "<the wall's link>" 180 walkin.webm
// WIDTH and HEIGHT default to the wall's 3840 x 1280; set them to the vendor's.
import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [link, seconds = '60', out = 'wall.webm'] = process.argv.slice(2);
if (!link) { console.error('usage: node screens/scripts/record.mjs <wall link> [seconds] [out.webm]'); process.exit(1); }
const width = Number(process.env.WIDTH ?? 3840), height = Number(process.env.HEIGHT ?? 1280);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height }, recordVideo: { dir: join(tmpdir(), 'df26-recordings'), size: { width, height } } });
const page = await context.newPage();
await page.goto(`${link.replace('#', '?preview=1#')}`);
await page.waitForTimeout(Number(seconds) * 1000);
const video = page.video();
await context.close();
await video.saveAs(out);
await browser.close();
console.log(`saved ${out}. For the vendor: ffmpeg -i ${out} -c:v libx264 -pix_fmt yuv420p -r 50 ${out.replace(/\.webm$/, '.mp4')} (use their frame rate)`);
