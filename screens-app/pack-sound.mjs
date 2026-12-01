// Packs the day's sound into ./sound for the app (the sound desk, 23 Oct):
// the soundboard's music as it is, each PA announcement's WAV as a 192 kbps
// MP3, and sound.json listing both. Reads the organiser's folder,
// ~/Downloads/DevFest/Sound (SOUND_SRC moves it). Never the PA tool's backup
// file (it holds a Google API key) or its source/ folder.
//   node pack-sound.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { padOf, trackName, readPaManifest } from './sound.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SOUND_SRC ?? join(homedir(), 'Downloads', 'DevFest', 'Sound');
const OUT = join(HERE, 'sound');
const MUSIC = join(SRC, 'Music'), PA = join(SRC, 'Announcements', 'devfest-pa-audio');
if (!existsSync(MUSIC) || !existsSync(join(PA, 'manifest.js'))) {
  console.error(`No sound to pack: ${MUSIC} and ${PA}/manifest.js are needed.`);
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'music'), { recursive: true });
mkdirSync(join(OUT, 'pa'), { recursive: true });

const music = readdirSync(MUSIC).filter((f) => padOf(f) !== null).sort((a, b) => padOf(a) - padOf(b) || a.localeCompare(b)).map((f) => {
  copyFileSync(join(MUSIC, f), join(OUT, 'music', f));
  return { pad: padOf(f), file: `music/${f}`, name: trackName(f) };
});

const { items } = readPaManifest(readFileSync(join(PA, 'manifest.js'), 'utf8'));
const pa = items.map((it) => {
  if (!it.file || !existsSync(join(PA, it.file))) return { ...it, file: null };
  const mp3 = basename(it.file).replace(/\.wav$/i, '.mp3');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(PA, it.file), '-codec:a', 'libmp3lame', '-b:a', '192k', join(OUT, 'pa', mp3)]);
  return { ...it, file: `pa/${mp3}` };
});

writeFileSync(join(OUT, 'sound.json'), JSON.stringify({ music, pa }, null, 1));
console.log(`packed ${music.length} music tracks and ${pa.filter((x) => x.file).length} of ${pa.length} announcements into ${OUT}`);
