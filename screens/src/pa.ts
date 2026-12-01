// A recorded PA announcement's words on the screens (the sound desk, 23 Oct).
//
// The console plays the recording and puts its parts on the stage with when it
// started; each screen draws the part being spoken now -- the chime's title,
// then English, Gujarati and Hindi in turn -- and lets it go at the end by
// itself, so a console closed mid-announcement never leaves words up.
import type { PaOnStage, PaPart } from '@ams/stage-rules.ts';

export type PaLine = { title: string; lang: PaPart['lang']; text: string };

/** Each language named in its own script, beside the words. */
export const LANG_LABEL: Record<'en' | 'gu' | 'hi', string> = { en: 'English', gu: 'ગુજરાતી', hi: 'हिन्दी' };

export function paLine(pa: PaOnStage | null | undefined, now: number): PaLine | null {
  if (!pa) return null;
  const elapsed = (now - Date.parse(pa.started)) / 1000;
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > pa.length) return null;
  const part = [...pa.parts].filter((p) => p.at <= elapsed).sort((a, b) => b.at - a.at)[0];
  return part ? { title: pa.title, lang: part.lang, text: part.text } : { title: pa.title, lang: '', text: '' };
}
