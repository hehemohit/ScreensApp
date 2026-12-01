// The sound desk's rules (23 Oct), pure so they are tested (ams/test/sound-desk.test.ts):
// the organiser's soundboard's twelve pads, the keys that play them without
// taking the console's own (Space, the arrows, Esc and B stay the stage's),
// the pad the stage suggests, the announcement that is due, and where each
// language starts in a recording made on the Sound page.
import { isTyping, type KeyLike } from './stage.ts';
import type { PaPart, Stage } from '../../../stage-rules.ts';

export type Pad = { key: string; n: number; label: string; hint: string; mode: 'once' | 'playlist' | 'repeat'; fadeIn: number; fadeOut: number; vol: number };

/** The soundboard's PADS table (devfest-soundboard.html), as it is. */
export const PADS: Pad[] = [
  { key: '1', n: 1, label: 'Opening Intro', hint: 'Event start · big build + drop', mode: 'once', fadeIn: 0, fadeOut: 2500, vol: 100 },
  { key: '2', n: 2, label: 'Speaker Walk-On', hint: 'Short, punchy · 8–20s', mode: 'once', fadeIn: 0, fadeOut: 1500, vol: 100 },
  { key: '3', n: 3, label: 'Walk-Off / Applause', hint: 'Speaker thanks, leaves stage', mode: 'once', fadeIn: 0, fadeOut: 1500, vol: 100 },
  { key: '4', n: 4, label: 'Break Bed', hint: 'Tea/coffee · mid energy', mode: 'playlist', fadeIn: 2500, fadeOut: 3000, vol: 70 },
  { key: '5', n: 5, label: 'Back From Break', hint: '"Take your seats" cue', mode: 'once', fadeIn: 0, fadeOut: 1500, vol: 100 },
  { key: '6', n: 6, label: 'Lunch Bed', hint: 'Chill / lo-fi', mode: 'playlist', fadeIn: 3000, fadeOut: 3000, vol: 60 },
  { key: '7', n: 7, label: 'Jam / Activity Hype', hint: 'High energy', mode: 'playlist', fadeIn: 1500, fadeOut: 2500, vol: 85 },
  { key: '8', n: 8, label: 'Closing Anthem', hint: 'Final thanks / group photo', mode: 'once', fadeIn: 0, fadeOut: 4000, vol: 100 },
  { key: '9', n: 9, label: 'Sponsor / Video Sting', hint: 'Before a sponsor slot or reel', mode: 'once', fadeIn: 0, fadeOut: 1500, vol: 100 },
  { key: '0', n: 10, label: 'Drumroll / Reveal', hint: 'Quiz results, prizes, swag', mode: 'once', fadeIn: 0, fadeOut: 800, vol: 100 },
  { key: 'Q', n: 11, label: 'Spare 1', hint: 'Anything extra', mode: 'once', fadeIn: 0, fadeOut: 1500, vol: 100 },
  { key: 'W', n: 12, label: 'Spare 2', hint: 'Anything extra', mode: 'playlist', fadeIn: 1500, fadeOut: 2500, vol: 80 },
];

export type Track = { pad: number; file: string; name: string };
export const tracksFor = (n: number, music: Track[]): Track[] => music.filter((t) => t.pad === n);

export type SoundKey = { pad: number; next: boolean } | { fadeAll: true } | { stopAll: true } | { volume: 1 | -1 } | null;

/** What a key does on the sound desk; null for anything that is the console's, or typed into a box. */
export function soundKey(e: KeyLike & { shiftKey?: boolean }): SoundKey {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return null;
  if (isTyping(e.target)) return null;
  if (e.key === 'Escape') return e.shiftKey ? { stopAll: true } : null;
  if (e.key === 'ArrowUp') return { volume: 1 };
  if (e.key === 'ArrowDown') return { volume: -1 };
  if (e.key === 'f' || e.key === 'F') return { fadeAll: true };
  // By the key's place, as the soundboard does: Shift and 1 sends '!' (the final review, 23 Oct).
  const place = /^(?:Digit|Numpad)(\d)$/.exec(e.code ?? '')?.[1] ?? (e.code === 'KeyQ' ? 'Q' : e.code === 'KeyW' ? 'W' : null);
  const pad = PADS.find((p) => p.key === (place ?? e.key.toUpperCase()));
  return pad ? { pad: pad.n, next: !!e.shiftKey } : null;
}

const lunch = (s: Stage) => /lunch/i.test(`${s.cue ?? ''} ${s.slug ?? ''}`);

/** The pad the stage's move suggests -- lit, never played (the organiser: "Suggest, I press"). */
export function suggestPad(before: Stage | null, now: Stage): number | null {
  const was = before?.scene ?? null, is = now.scene;
  if (is === 'close' && was !== 'close') return 8;
  if (is === 'opener' && was !== 'opener') return 1;
  if (is === 'raffle' && was !== 'raffle') return 10;
  if (is === 'talk' && (was !== 'talk' || before?.slug !== now.slug)) return 2;
  if (was === 'talk' && is !== 'talk') return 3;
  if (is === 'break' && (was !== 'break' || before?.cue !== now.cue)) return lunch(now) ? 6 : 4;
  if (is === 'countdown' && was === 'break') return 5;
  return null;
}

/** "1:00 PM" today, where the event is, as an instant; NaN for anything else. */
function todayAtClock(at: string, now: number): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(at.trim());
  if (!m) return NaN;
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(now));
  return Date.parse(`${day}T${String(h).padStart(2, '0')}:${m[2]}:00+05:30`);
}

/** The announcement whose time has come: the latest one at or before now. */
export function dueId(items: { id: string; at: string }[], now: number): string | null {
  let best: { id: string; t: number } | null = null;
  for (const it of items) {
    const t = todayAtClock(it.at, now);
    if (Number.isFinite(t) && t <= now && (!best || t >= best.t)) best = { id: it.id, t };
  }
  return best?.id ?? null;
}

/** The station before the chime, as the PA tool renders (its `preroll` with ambience on, plus 0.05 s), and the tail after. */
export const PA_PREROLL = 1.2, PA_START = 1.25, PA_TAIL = 2.5;

/**
 * Where each part starts in a recording put together as the PA tool does
 * (its `timeline` and `renderItemWav`, once through): the station from 0, the
 * chime at 1.25 s, the first language 0.4 s before the chime ends, 0.7 s
 * between languages, 0.8 s after the last, then the 2.5 s tail.
 */
export function partsFor(clips: { lang: 'en' | 'gu' | 'hi'; seconds: number; text?: string }[], chimeSeconds: number): { parts: PaPart[]; length: number } {
  const parts: PaPart[] = [{ at: 0, lang: '', text: '' }];
  let t = chimeSeconds - 0.4;
  for (const c of clips) { parts.push({ at: PA_START + t, lang: c.lang, text: c.text ?? '' }); t += c.seconds + 0.7; }
  return { parts, length: PA_PREROLL + t + 0.8 + PA_TAIL };
}

/** What the page says when a call fails (the final review, 23 Oct): nginx answers 413 and 504 in HTML, not AMS's words. */
export function soundWhy(status: number, message: string): string {
  if (status === 413) return 'The server refused a recording this long. Keep it shorter, or have its upload limit raised.';
  if (status === 504) return 'The server gave up waiting for Gemini. Try again.';
  if (status === 502 || status === 503) return 'AMS is not answering. Try again in a moment.';
  if (!status) return 'That did not reach AMS. Check the connection and try again.';
  return message;
}

const NAME = { en: 'English', gu: 'Gujarati', hi: 'Hindi' } as const;
/** Why Record would be wasted, before Gemini is asked three times: a language missing, or longer than the screens show. */
export function recordProblem(texts: Record<'en' | 'gu' | 'hi', string>, max = 400): string | null {
  for (const l of ['en', 'gu', 'hi'] as const) {
    const n = texts[l].trim().length;
    if (!n) return `Write the ${NAME[l]} first, or draft it.`;
    if (n > max) return `The ${NAME[l]} is ${n} characters; the screens show ${max} at most. Shorten it.`;
  }
  return null;
}

/** "1:00 PM" as minutes into the day, for the order; null for no time. */
const minutes = (at: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(at.trim());
  return m ? ((Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2]) : null;
};

/** The announcements in the day's order: timed ones by their time (a made one takes its place), untimed ones after, as they came. */
export function inRunningOrder<T extends { at: string }>(rows: T[]): T[] {
  return rows.map((r, i) => ({ r, i, t: minutes(r.at) }))
    .sort((a, b) => (a.t === null ? 1 : 0) - (b.t === null ? 1 : 0) || (a.t ?? 0) - (b.t ?? 0) || a.i - b.i)
    .map((x) => x.r);
}

/** The next `n` that can play, from the one due (or from the top). */
export function upNext<T extends { id: string; src: string | null }>(rows: T[], due: string | null, n = 2): T[] {
  const playable = rows.filter((r) => r.src);
  const from = Math.max(0, playable.findIndex((r) => r.id === due));
  return playable.slice(from, from + n);
}
