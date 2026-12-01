// The day's sound, as the app packs and serves it (the sound desk, 23 Oct).
//
// The organiser's soundboard groups music by the number in front of each file
// name (pad 1, pad 2 ... pad 12); their PA tool exports each announcement as a
// WAV beside a manifest that says when each language starts. Pure, so it is
// tested (test.mjs); pack-sound.mjs and main.mjs use it.

/** The pad a music file belongs to, from the number in front of its name; null for anything else. */
export function padOf(fileName) {
  const m = /^(\d{1,2})-.+\.mp3$/i.exec(fileName);
  return m ? Number(m[1]) : null;
}

/** A track's name as the pad lists it: the number, the extension and the dashes gone. */
export const trackName = (fileName) => fileName.replace(/^\d{1,2}-/, '').replace(/\.mp3$/i, '').replace(/[-_]+/g, ' ').trim();

const LANG = { EN: 'en', GU: 'gu', HI: 'hi' };

/**
 * The PA tool's manifest.js (`window.DEVFEST_PA_PACK = {...};`) as the console
 * needs it: each announcement's title, time, kind, file and length, and its
 * parts -- the chime first, then each language where it starts.
 */
export function readPaManifest(text) {
  const json = text.slice(text.indexOf('=') + 1).trim().replace(/;\s*$/, '');
  const pack = JSON.parse(json);
  return {
    items: (pack.items ?? []).map((it) => {
      const spoken = (it.segments ?? []).filter((s) => LANG[s.tag]).map((s) => ({ at: s.t, lang: LANG[s.tag], text: s.txt }));
      return {
        id: it.id, title: it.title, at: it.at ?? '', cat: it.cat ?? '',
        file: it.file ?? null, length: it.duration ?? 0,
        parts: spoken.length ? [{ at: 0, lang: '', text: '' }, ...spoken] : [],
      };
    }),
  };
}

/** The path under the sound folder for a request to /sound/..., or null -- never a way out of it. */
export function soundRel(pathname) {
  if (!pathname.startsWith('/sound/')) return null;
  let rel;
  try { rel = decodeURIComponent(pathname.slice('/sound/'.length)); } catch { return null; }
  if (!rel || rel.split(/[\\/]/).some((p) => p === '..' || p === '') || rel.includes('\0')) return null;
  return rel;
}
