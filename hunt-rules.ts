// Hidden Stops: the twenty-two, and the rules the page and AMS share.
//
// Import-free, like prefs-rules.ts, because the site bundles it and AMS runs
// it: both must call a stop by the same name, open it at the same time and
// count to the same twenty-two. Anything that needs a database or a clock the
// caller does not pass in belongs in hunt.ts.
//
// Twelve stops are on the website ("the line") and open in waves before the
// day. Ten are in the hall on 1 November and open through the day: at the
// gates, the first break, lunch, and last of all a code shown from the stage.
// A find is a sticker on the attendee's sheet, recorded against the booking.

export const EVENT_DATE = '2026-11-01';
export const TZ = 'Asia/Kolkata';

/** When a hall stop opens on the day. */
export type Opens = 'gates' | 'break' | 'lunch' | 'flag';

/**
 * How a stop is punched.
 *   find  -- the browser noticed something on the website and said so
 *   kit   -- the attendee saved a T-shirt size and a lunch (AMS can see it)
 *   code  -- a printed sticker's six characters were scanned or typed
 *   door  -- the door volunteer's ordinary scan, dated the event day
 *   swap  -- a contact swap both people said yes to, on the day
 *   flag  -- the code shown once from the stage, typed in
 */
export type How = 'find' | 'kit' | 'code' | 'door' | 'swap' | 'flag';

export type Stop = {
  id: string; n: number; name: string;
  /** Printed in place of the number, when the number is not the whole story. */
  label?: string;
  /** Its name in Hindi, printed under the sticker. */
  hi: string;
  /** The big word on the generated sticker. */
  glyph: string;
  clue: string;
  where: 'line' | 'hall';
  /** Line stops: the wave they are released in. Hall stops: 0, always released. */
  wave: number;
  opens?: Opens;
  how: How;
};

const S = (
  n: number, id: string, name: string, hi: string, glyph: string, clue: string,
  where: 'line' | 'hall', wave: number, how: How, opens?: Opens,
): Stop => ({ n, id, name, hi, glyph, clue, where, wave, how, ...(opens ? { opens } : {}) });

export const STOPS: readonly Stop[] = [
  // ---- the line: on the website, before the day -------------------------
  S(1, 'end-of-the-line', 'End of the Line', 'लाइन का अंत', 'अंत', 'Ride to the end of the line.', 'line', 1, 'find'),
  S(2, 'agla-station', 'Agla Station', 'अगला स्टेशन', 'अगला', 'Say it in Devanagari.', 'line', 1, 'find'),
  S(3, 'platform-404', 'Platform Four Oh Four', 'प्लेटफ़ॉर्म 404', '४०४', 'Find the platform that isn’t there.', 'line', 1, 'find'),
  S(4, 'roll-call', 'Roll Call', 'हाज़िरी', 'हाज़िर', 'Ask the full roster who’s on duty. One from every rank.', 'line', 1, 'find'),
  S(5, 'night-mail', 'Night Mail', 'रात की गाड़ी', 'रात', 'Catch the night mail. It runs from ten till three.', 'line', 1, 'find'),
  S(6, 'left-behind', 'Left Behind', 'छूट गए', 'छूट', 'Miss the train. The signal box keeps count.', 'line', 1, 'find'),
  S(7, 'interchange', 'Change at the Interchange', 'बदली', 'बदल', 'Change lines where the two meet.', 'line', 1, 'find'),
  // The id is from when this was the alarm chain; it is in finds already made, so it stays. The stop is the whistle cord.
  S(8, 'chain-pull', 'Seeti', 'सीटी', 'सीटी', 'Sound the whistle. One pull for every month on the way to ours.', 'line', 1, 'find'),
  S(9, 'unscheduled-halt', 'Unscheduled Halt', 'अनियोजित ठहराव', 'विराम', 'Stop between two stations on your own line.', 'line', 1, 'find'),
  S(10, 'pnr-status', 'PNR Status', 'पीएनआर स्थिति', 'टिकट', 'Check a PNR.', 'line', 2, 'find'),
  S(11, 'cutting-chai', 'Cutting Chai', 'कटिंग चाय', 'चाय', 'Order a cutting chai.', 'line', 2, 'find'),
  // First wave, though it is numbered last: the kit is asked for from the day somebody signs in, weeks before the
  // second wave, so held back it was a stop people had already earned and could not be given (the organiser, 5 Oct).
  S(12, 'pantry-car', 'Pantry Car', 'पैंट्री कार', 'भोजन', 'Tell the pantry car what you’ll eat.', 'line', 1, 'kit'),
  // ---- the hall: 1 November ---------------------------------------------
  S(13, 'gate-zero', 'Gate Zero', 'द्वार शून्य', '०', 'Come through the door. Nothing else to do.', 'hall', 0, 'door', 'gates'),
  S(14, 'paani-point', 'Paani Point', 'पानी पॉइंट', 'पानी', 'Where the hall refills.', 'hall', 0, 'code', 'gates'),
  S(15, 'stationery-junction', 'Stationery Junction', 'लेखनी जंक्शन', 'कलम', 'Every stand hands out pens. This is where the pens run out.', 'hall', 0, 'code', 'gates'),
  S(16, 'sangam-halt', 'Sangam Halt', 'संगम हाल्ट', 'संगम', 'Two lines meet here, and both drivers have to say yes.', 'hall', 0, 'swap', 'gates'),
  S(17, 'chai-ghat', 'Chai Ghat', 'चाय घाट', 'घाट', 'Where the hall comes for a second cup.', 'hall', 0, 'code', 'break'),
  S(18, 'photo-phatak', 'Photo Phatak', 'फोटो फाटक', 'फोटो', 'Everybody stops here. No train is coming.', 'hall', 0, 'code', 'break'),
  S(19, 'thali-terminus', 'Thali Terminus', 'थाली टर्मिनस', 'थाली', 'All passengers get down here at lunch.', 'hall', 0, 'code', 'lunch'),
  S(20, 'under-the-clock', 'Under the Clock', 'घड़ी के नीचे', 'घड़ी', 'Every talk ends here, on time.', 'hall', 0, 'code', 'lunch'),
  S(21, 'last-bench-halt', 'Last Bench Halt', 'लास्ट बेंच हाल्ट', 'बेंच', 'Where the view is worst and the exit is nearest.', 'hall', 0, 'code', 'lunch'),
  S(22, 'green-flag', 'Green Flag', 'हरी झंडी', 'झंडी', 'The guard shows it once, from the front of the hall. Be on the platform.', 'hall', 0, 'flag', 'flag'),
];

/*
 * Off the record: a stop that is on no list and counts toward nothing.
 *
 * The night mail runs by the phone's own clock, and some people will work
 * out that a clock can be moved. They are allowed; they are also noticed.
 * AMS hands this one out itself when a night-mail find arrives from a clock
 * more than half an hour from its own -- the page can never claim it, and
 * nothing on the site mentions it. It shows on the sheet only once held,
 * numbered twelve and a half, between the line and the hall.
 */
export const SECRETS: readonly Stop[] = [
  { ...S(0, 'stretchable-time', 'Indian Stretchable Time', 'खिंचता हुआ समय', 'IST', 'You stretched it to ten. The night mail came anyway.', 'line', 1, 'find'), label: '12½' },
];
/** How far a phone's clock may be from ours before a night-mail find is a trick: half an hour. */
export const CLOCK_TRICK_MS = 30 * 60_000;

export const TOTAL = STOPS.length;
export const LINE = STOPS.filter((s) => s.where === 'line').length;
export const HALL = TOTAL - LINE;
/**
 * The refunds: the first PRIZES to find all LINE stops, the ones on the
 * website, have their ticket refunded. The organiser's offer of 1 October was
 * for all twenty-two; on 6 October it moved to the website, and the refunds
 * are worked out and given by hand, from the finds. Finishing all twenty-two
 * has prizes, given on the day, and no count is promised.
 *
 * AMS still writes the order of the all-twenty-two finishers (hunt_finishes)
 * and counts PRIZES and RESERVES down that list (prizes_left, standing). No
 * screen calls that a refund any more; it is the order the prizes are given in.
 */
export const PRIZES = 10;
export const RESERVES = 3;
export const PRIZE = 'ticket refund';

const byId = new Map(STOPS.map((s) => [s.id, s]));
export const stopById = (id: unknown): Stop | null => byId.get(String(id ?? '')) ?? null;
export const isStopId = (id: unknown): id is string => byId.has(String(id ?? ''));
const secretsById = new Map(SECRETS.map((s) => [s.id, s]));
export const secretById = (id: unknown): Stop | null => secretsById.get(String(id ?? '')) ?? null;

/** The badge alphabet: no 0, 1, I, L or O, because it is read off a wall. */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;
export const CODE_RE = /^[2-9A-HJKMNP-Z]{6}$/;

/**
 * A printed sticker's code, from whatever was scanned or typed: the address
 * its QR carries (/h/#CODE), or the six characters on their own. Empty when
 * it is neither.
 */
export function readHuntCode(text: unknown): string {
  const raw = String(text ?? '').trim();
  if (!raw) return '';
  const url = /^(?:https?:\/\/[^/]+)?\/h\/?#(.+)$/i.exec(raw);
  const code = (url ? decodeURIComponent(url[1]) : raw).trim().toUpperCase();
  return CODE_RE.test(code) ? code : '';
}

/**
 * The day's times, as placeholders until the organiser confirms them. AMS
 * keeps the real ones and hands them to the page; these are what a page
 * shows when it has not heard.
 */
export const DAY_TIMES: Readonly<Record<Opens | 'closing', string>> = {
  gates: `${EVENT_DATE}T08:00:00+05:30`,
  break: `${EVENT_DATE}T11:00:00+05:30`,
  lunch: `${EVENT_DATE}T13:00:00+05:30`,
  flag: '',
  closing: `${EVENT_DATE}T17:30:00+05:30`,
};

/** What the hunt looks like from outside: what AMS publishes to every page. */
export type HuntState = {
  /** Line waves released so far: a stop is out when its wave is in this list. */
  waves: number[];
  /** When each hall wave opens, as ISO strings; the flag's is empty until it is shown. */
  opens: Record<Opens, string>;
  closing: string;
  /** Prizes still to be won. */
  prizes_left: number;
  /** Stops an organiser has voided: they count as held by everybody. */
  void: string[];
};

export const DEFAULT_STATE: HuntState = {
  waves: [1], opens: { gates: DAY_TIMES.gates, break: DAY_TIMES.break, lunch: DAY_TIMES.lunch, flag: '' },
  closing: DAY_TIMES.closing, prizes_left: PRIZES, void: [],
};

export const released = (stop: Stop, state: HuntState) => stop.where === 'hall' || state.waves.includes(stop.wave);

const at = (iso: string) => (iso ? Date.parse(iso) : NaN);
export const closedAt = (state: HuntState, now: number) => { const c = at(state.closing); return Number.isFinite(c) && now >= c; };

/** Whether a hall stop can be punched right now. */
export function openNow(stop: Stop, state: HuntState, now: number): boolean {
  if (stop.where !== 'hall' || !stop.opens) return released(stop, state);
  if (closedAt(state, now)) return false;
  const t = at(state.opens[stop.opens]);
  return Number.isFinite(t) && now >= t;
}

export type SlotState = 'found' | 'open' | 'locked' | 'soon' | 'closed';

/** What a slot on the sheet shows. */
export function slotState(stop: Stop, found: boolean, state: HuntState, now: number): SlotState {
  if (found) return 'found';
  if (!released(stop, state)) return 'soon';
  if (closedAt(state, now)) return 'closed';
  if (stop.where === 'hall' && !openNow(stop, state, now)) return 'locked';
  return 'open';
}

/** The stops that count towards finishing: everything but what is voided. */
export const needed = (state: HuntState) => STOPS.filter((s) => !state.void.includes(s.id));
export const complete = (foundIds: Iterable<string>, state: HuntState) => {
  const have = new Set(foundIds);
  return needed(state).every((s) => have.has(s.id));
};

/** Whether the phone's own clock is inside the night mail's hours. */
export function nightMailRuns(hour: number, minute = 0): boolean {
  const m = hour * 60 + minute;
  return m >= 22 * 60 || m < 3 * 60;
}

/** How many pulls the whistle cord wants: the event's month. */
export const CHAIN_PULLS = 11;
export const CHAIN_RESET_MS = 20_000;

/** The word for a count on the sheet, the same everywhere. */
export function countLine(found: number, hall: number, line: number): string {
  return `THE LINE ${line}/${LINE} · THE HALL ${hall}/${HALL}`;
}

/* ---- the generated stickers ---------------------------------------------------

   One per stop, made from its number and its word, so a sticker is the same
   on every phone and on the printed sheet. Shape, colour, mark and tilt all
   come from the number; the big word is the stop's glyph. Kept here rather
   than on the site because the printed sheet is made by AMS.               */

const poly = (n: number, ri: number) =>
  'polygon(' + Array.from({ length: n * 2 }, (_, k) => {
    const a = (Math.PI * k) / n - Math.PI / 2, r = k % 2 ? ri : 50;
    return `${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`;
  }).join(',') + ')';
const reg = (n: number, off: number) =>
  'polygon(' + Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n - Math.PI / 2 + off;
    return `${(50 + 50 * Math.cos(a)).toFixed(1)}% ${(50 + 50 * Math.sin(a)).toFixed(1)}%`;
  }).join(',') + ')';

type Shape = { clip: string; pad: string; notch?: boolean };
const SHAPES: Shape[] = [
  { clip: 'polygon(0 24%,50% 24%,50% 0,100% 0,100% 100%,0 100%)', pad: '12%', notch: true },
  { clip: 'polygon(0 0,50% 0,50% 24%,100% 24%,100% 100%,0 100%)', pad: '12%', notch: true },
  { clip: 'inset(3% round 30%)', pad: '0' },
  { clip: 'circle(49%)', pad: '0' },
  { clip: reg(6, Math.PI / 6), pad: '0' },
  { clip: poly(12, 41), pad: '0' },
  { clip: reg(8, Math.PI / 8), pad: '0' },
  { clip: 'inset(0 round 50% 50% 12% 12%)', pad: '6%' },
  { clip: 'inset(3% round 56% 6%)', pad: '0' },
  { clip: poly(16, 44), pad: '0' },
  { clip: 'inset(0 round 50% 50% 50% 10%)', pad: '0' },
];
/** Background and ink: the page's own palette. */
const COLOURS: [string, string][] = [
  ['#a3372a', '#fff'], ['#1b62c4', '#fff'], ['#ff8d28', '#1c1c1c'], ['#1f7a3a', '#fff'],
  ['#1c1c1c', '#ff8d28'], ['#f2c14e', '#1c1c1c'], ['#2a7f7a', '#fff'],
];
/** The site's own marks: arches, an arrow, the asterisk, slashes, the semicolon, rings. */
const MARKS = ['∩∩∩', '⟶', '[✳]', '//', ';', '○○○', '∩∩', '✳'];
const COMBINING = /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]/;

/** The word's size as a fraction of the sticker's width: combining marks take no room. */
export function glyphScale(glyph: string): number {
  const base = [...glyph].filter((c) => !COMBINING.test(c)).length;
  return [0, 0.42, 0.34, 0.28, 0.24, 0.2][Math.min(base, 5)];
}

export type Art = {
  clip: string; pad: string; bg: string; fg: string; mark: string; glyph: string; num: string;
  /** Degrees. */
  tilt: number;
  /** The word's font size as a fraction of the sticker's width. */
  scale: number;
};

/** What a stop's sticker is made of. Pure: the same stop gives the same art. */
export function artFor(stop: Pick<Stop, 'n' | 'glyph' | 'label'>): Art {
  const n = stop.n;
  const sh = SHAPES[(n * 4) % SHAPES.length];
  const [bg, fg] = COLOURS[(n * 5) % COLOURS.length];
  return {
    clip: sh.clip, pad: sh.pad, bg, fg,
    mark: sh.notch ? '' : MARKS[(n * 3) % MARKS.length],
    glyph: stop.glyph, num: stop.label ?? String(n).padStart(2, '0'),
    tilt: ((n * 37) % 17) - 8,
    scale: glyphScale(stop.glyph),
  };
}

const ring = (x: number, c: string) =>
  `drop-shadow(${x}px 0 0 ${c}) drop-shadow(-${x}px 0 0 ${c}) drop-shadow(0 ${x}px 0 ${c}) drop-shadow(0 -${x}px 0 ${c})`;

/** The CSS filter for a sticker of this size: ink line, white die-cut border, a little lift. */
export function stickerFilter(size: number): string {
  const big = size >= 100;
  const k = big ? 2.4 : 1.4, w = big ? 3.2 : 2;
  return `${ring(k, '#1c1c1c')} ${ring(w, '#fff')} drop-shadow(0 ${w}px ${w}px rgba(0,0,0,.2))`;
}

/**
 * The sticker as plain HTML with inline styles, for the printed sheet and for
 * anything that is not React. `size` in CSS pixels.
 */
export function stickerHtml(stop: Stop, size: number): string {
  const a = artFor(stop);
  const big = size >= 100;
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const mark = a.mark
    ? `<span style="position:absolute;left:0;right:0;top:13%;text-align:center;font:500 ${Math.round(size * (big ? 0.16 : 0.155))}px/1 'IBM Plex Mono',monospace;letter-spacing:-.04em;white-space:nowrap">${esc(a.mark)}</span>`
    : '';
  return `<span aria-hidden="true" style="width:${size}px;height:${size}px;flex:none;display:block;filter:${stickerFilter(size)};transform:rotate(${a.tilt}deg)">`
    + `<span style="position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;clip-path:${a.clip};background:${a.bg};color:${a.fg};padding-top:${a.pad}">`
    + mark
    + `<span lang="hi" style="position:relative;font:700 ${Math.round(size * a.scale)}px/1.1 'Noto Sans Devanagari',sans-serif;white-space:nowrap">${esc(a.glyph)}</span>`
    + `<span style="position:absolute;left:0;right:0;bottom:11%;text-align:center;font:600 ${Math.round(size * (big ? 0.15 : 0.155))}px/1 'IBM Plex Mono',monospace;opacity:.85">${a.num}</span>`
    + '</span></span>';
}
