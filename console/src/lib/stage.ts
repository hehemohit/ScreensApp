// The Stage screen's logic that is not drawing: which key is which press,
// and what a typed time means. Pure, so it is tested (stage-console.test.ts).

import { releaseCounts } from '../../../feedback-rules.ts';
import { gameState } from '../../../game-rules.ts';
import { holdModeAt, wallSceneAt, type AgendaRow, type Cue, type Press, type RingMode, type ScreenId, type Stage, type WallScene } from '../../../stage-rules.ts';

export type KeyLike = {
  key: string; code?: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean;
  target: { tagName?: string; isContentEditable?: boolean; type?: string } | null;
};

export const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
/** Inputs that take no typing: a key pressed with one of these in focus is still the console's (the sound desk's volume, 23 Oct). */
const NOT_TYPED = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image']);

/** Whether a key goes into what has focus -- a text box, a list -- rather than to the console. */
export function isTyping(t: KeyLike['target']): boolean {
  if (!t) return false;
  if (t.isContentEditable) return true;
  const tag = (t.tagName ?? '').toUpperCase();
  if (tag === 'INPUT') return !NOT_TYPED.has((t.type ?? 'text').toLowerCase());
  return TYPING.has(tag);
}

/**
 * The press a key means, or null.
 *
 * Page Down and Page Up first, because they are what a presenter's clicker
 * sends. Nothing while a text box has the focus: the stage manager types
 * announcements on this same screen, and a space in one must not move the day.
 * A held key is one press, not a run through the cues.
 */
export function pressForKey(e: KeyLike, blackout: boolean, deck = false): Press | null {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return null;
  if (isTyping(e.target)) return null;
  switch (e.key) {
    // On a talk with a deck the clicker is the speaker's: it moves the slide, and Go is the button (the event-day design, Part 3).
    case 'PageDown': case 'ArrowRight': case ' ': return deck ? { do: 'slide', to: 'next', pages: 0 } : { do: 'go' };
    case 'PageUp': case 'ArrowLeft': return deck ? { do: 'slide', to: 'prev', pages: 0 } : { do: 'back' };
    // Shift+Esc is the sound desk's stop (23 Oct), never a take-down.
    case 'Escape': return e.shiftKey ? null : { do: 'take-down' };
    case 'b': case 'B': return { do: 'blackout', on: !blackout };
    default: return null;
  }
}

/** "14:30" today, where the event is, as an instant. */
/** A countdown set by hand, as minutes from now (the organiser, 23 Oct): whole minutes, one to three hours; '' for anything else. */
export function inMinutes(minutes: number, now = Date.now()): string {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 180 ? new Date(now + minutes * 60_000).toISOString() : '';
}

export function todayAt(hhmm: string, now = Date.now()): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(now));
  return new Date(`${day}T${hhmm}:00+05:30`).toISOString();
}

/**
 * The networking game, in a line for its card: when it opens, that it is
 * counting, or when the organiser closed it (game-rules.ts decides which).
 */
export function gameLine(stage: Stage, now: number, opens: number): string {
  const state = gameState(stage.gameClosed ?? null, now, opens);
  if (state === 'before') return `Opens at ${clock(new Date(opens).toISOString())}`;
  return state === 'closed' && stage.gameClosed ? `Closed at ${clock(stage.gameClosed)}` : 'Counting every scan';
}

/** An instant as the 24-hour clock in Gandhinagar, as the site prints times. */
export const clock = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

/**
 * Which polls the Stage screen leads with, and which it folds away.
 *
 * This talk's first, then those with no talk -- which is also what a talk
 * typed by hand has, having no slug. The poll that is up comes first whatever
 * it was filed under: the button that takes it down must never be folded away.
 */
export function pollsFor<P extends { id: number; session_slug: string | null }>(
  stage: { slug: string | null; overlay: { kind: string; id: number } | null }, polls: P[],
): { mine: P[]; rest: P[] } {
  const up = stage.overlay?.kind === 'poll' ? stage.overlay.id : null;
  const leads = (p: P) => p.id === up || p.session_slug === null || (stage.slug !== null && p.session_slug === stage.slug);
  const mine = polls.filter(leads).sort((a, b) => Number(b.id === up) - Number(a.id === up));
  return { mine, rest: polls.filter((p) => !leads(p)) };
}

/** Whether a stage at `next` should replace the one held: never an older one, which a late reply or message can carry. */
export const fresher = (held: number | null, next: number): boolean => held === null || next >= held;

/* ---- the day as one list (Claude Design, 21 Oct) -------------------------------

  The Stage screen is the running order: every cue, and the three presses
  that ask first -- the raffle, the Green Flag, the feedback form -- before
  the close. Done rows above, the one on now, the one Go does next. Go never
  fires a row that asks first; it stops there and says so.                  */

export type Asks = 'raffle' | 'flag' | 'feedback';
export type RowKind = 'part' | 'cue' | 'talk' | 'asks';
export type RowState = 'done' | 'now' | 'next' | 'later';
export type DayRow = {
  key: string; time: string | null; kind: RowKind; title: string; sub: string; state: RowState;
  cue: string | null; asks: Asks | null; slug: string | null; target: string | null; who: string;
};
export type DayInfo = {
  agenda?: AgendaRow[];
  lineup?: Record<string, { speakers: { name: string }[] }>;
  decks?: Record<string, { pages: number } | { error: string }>;
};

export const ASKS_FIRST: Record<Asks, { title: string; sub: string }> = {
  raffle: { title: 'Raffle race', sub: 'type the ticket from the bin' },
  flag: { title: 'Green Flag on the wall', sub: 'the hunt’s last code' },
  feedback: { title: 'Release the feedback form', sub: 'opens on every phone' },
};
const ASKS_ORDER: Asks[] = ['raffle', 'flag', 'feedback'];

const KIND: Record<WallScene, RowKind> = {
  test: 'part', walkin: 'part', countdown: 'cue', opener: 'cue', talk: 'talk', break: 'part', sponsors: 'part',
  community: 'part', logo: 'part', close: 'part', ambient: 'part', raffle: 'asks', flag: 'asks', networking: 'part', numbers: 'part',
  welcome: 'part',
};

/** A loop's scenes as the stage manager calls them. */
export const LOOP_LABEL: Record<WallScene, string> = {
  test: 'Test card', walkin: 'Walk-in board', countdown: 'Countdown', opener: 'Opener', talk: 'Talk', break: 'Next session',
  sponsors: 'Partners', community: 'Community partners', logo: 'Logo', close: 'Close', ambient: 'Ambient', raffle: 'Raffle race', flag: 'Green Flag',
  networking: 'Networking leaderboard', numbers: 'Networking in numbers', welcome: 'Welcome Screen',
};

const deckOf = (info: DayInfo, slug: string | null) => (slug ? info.decks?.[slug] : undefined);
export const pagesOf = (info: DayInfo, slug: string | null): number => {
  const d = deckOf(info, slug);
  return d && 'pages' in d ? d.pages : 0;
};
const whoOf = (info: DayInfo, slug: string | null) => (slug ? (info.lineup?.[slug]?.speakers ?? []).map((s) => s.name).filter(Boolean).join(', ') : '');

/** Every row of the day, in running order, each with where the stage is in it. */
export function dayRows(cues: Cue[], stage: Stage, info: DayInfo = {}): DayRow[] {
  const agenda = info.agenda ?? [];
  const bySlug = new Map(agenda.map((a) => [a.slug, a]));
  const lastEnd = agenda.reduce<string | null>((m, a) => (!m || Date.parse(a.end_at) > Date.parse(m) ? a.end_at : m), null);
  const rows: DayRow[] = [];
  cues.forEach((c, i) => {
    const before = cues[i - 1];
    const prevEnd = before?.slug && (before.scene === 'talk' || before.scene === 'break') ? bySlug.get(before.slug)?.end_at ?? null : null;
    const fromOrder = c.order >= 0 && c.order < Number.MAX_SAFE_INTEGER ? new Date(Math.floor(c.order / 10)).toISOString() : null;
    const time = c.scene === 'countdown' ? (prevEnd ? clock(prevEnd) : null)
      : c.key === 'close' ? (lastEnd ? clock(lastEnd) : null)
      : c.slug && bySlug.get(c.slug) ? clock(bySlug.get(c.slug)!.start_at)
      : fromOrder ? clock(fromOrder) : null;
    const who = c.scene === 'talk' ? whoOf(info, c.slug) : '';
    let sub = '';
    if (c.scene === 'talk') sub = [who, pagesOf(info, c.slug) ? `${pagesOf(info, c.slug)} slides` : 'laptop'].filter(Boolean).join(' · ');
    else if (c.scene === 'countdown') sub = c.target && prevEnd ? `${Math.round((Date.parse(c.target) - Date.parse(prevEnd)) / 60_000)} min` : c.target ? `to ${clock(c.target)}` : '';
    else if (c.scene === 'break') sub = c.target ? `next session ${clock(c.target)}` : 'the break board';
    else if (c.key === 'walkin') sub = c.target ? `walk-in · partners · countdown to ${clock(c.target)}` : 'the walk-in board';
    else if (c.scene === 'opener') sub = 'sound on the wall';
    else if (c.scene === 'close') sub = 'thank you · feedback QR';
    if (c.key === 'close') {
      for (const a of ASKS_ORDER) rows.push({ key: `asks:${a}`, time: null, kind: 'asks', title: ASKS_FIRST[a].title, sub: ASKS_FIRST[a].sub, state: 'later', cue: null, asks: a, slug: null, target: null, who: '' });
    }
    rows.push({ key: c.key, time, kind: KIND[c.scene], title: c.label, sub, state: 'later', cue: c.key, asks: null, slug: c.slug, target: c.target, who });
  });
  if (!cues.some((c) => c.key === 'close')) {
    for (const a of ASKS_ORDER) rows.push({ key: `asks:${a}`, time: null, kind: 'asks', title: ASKS_FIRST[a].title, sub: ASKS_FIRST[a].sub, state: 'later', cue: null, asks: a, slug: null, target: null, who: '' });
  }

  // Where the stage is: the row on now, or else the last cue it was on, which Go carries on from.
  const now = stage.scene === 'raffle' || stage.scene === 'flag'
    ? rows.findIndex((r) => r.asks === stage.scene)
    : stage.cue ? rows.findIndex((r) => r.cue === stage.cue) : -1;
  let pos = now;
  if (pos === -1 && stage.anchor) pos = rows.findIndex((r) => r.cue === stage.anchor);
  if (pos === -1 && stage.anchorOrder !== null && stage.anchorOrder !== undefined) {
    const order = new Map(cues.map((c) => [c.key, c.order]));
    rows.forEach((r, i) => { if (r.cue && (order.get(r.cue) ?? Infinity) <= stage.anchorOrder!) pos = i; });
  }
  let nextSet = false;
  rows.forEach((r, i) => {
    if (i < pos || (i === pos && now === -1)) r.state = 'done';
    else if (i === now) r.state = 'now';
    // A release left from a rehearsal opens nothing on the day, so it does not tick the row (the review, 21 Oct).
    else if (r.asks === 'feedback' && stage.feedback && releaseCounts(Date.parse(stage.feedback))) r.state = 'done';
    else if (!nextSet) { r.state = 'next'; nextSet = true; }
    else r.state = 'later';
  });
  return rows;
}

/*
  A talk as one row (the organiser, 23 Oct): its countdown, its walk-on and
  its slides -- and the opener, before the first talk -- are steps of one row,
  each a button, rather than rows that follow one another. Go still steps
  through them in order. Everything else stays a row of its own.            */

export type StepLabel = 'Countdown' | 'Opener' | 'Walk-on' | 'Slides';
export type DayItem =
  | { kind: 'row'; row: DayRow }
  | { kind: 'talk'; slug: string; time: string | null; title: string; sub: string; state: RowState; steps: { label: StepLabel; row: DayRow }[] };

const stepOf = (r: DayRow): StepLabel | null =>
  !r.cue ? null : r.cue.startsWith('countdown:') ? 'Countdown' : r.cue === 'opener' ? 'Opener'
    : r.cue.startsWith('walkon:') ? 'Walk-on' : r.cue.startsWith('talk:') ? 'Slides' : null;

/** The day's rows as the list draws them: a talk's steps folded into one row, in running order. */
export function dayGroups(rows: DayRow[]): DayItem[] {
  const talks = new Set(rows.filter((r) => r.cue && (r.cue.startsWith('walkon:') || r.cue.startsWith('talk:'))).map((r) => r.slug));
  const out: DayItem[] = [];
  let open: Extract<DayItem, { kind: 'talk' }> | null = null;
  let openSlug: string | null = null;
  for (const r of rows) {
    const label = stepOf(r);
    // The opener belongs to the talk whose countdown it follows: the first of the day.
    const slug: string | null = label === 'Opener' ? openSlug : r.slug;
    if (label && slug && talks.has(slug)) {
      if (!open || openSlug !== slug) {
        open = { kind: 'talk', slug, time: null, title: r.title, sub: '', state: 'later', steps: [] };
        openSlug = slug;
        out.push(open);
      }
      open.steps.push({ label, row: r });
      if (label === 'Walk-on' || label === 'Slides') { open.title = r.title; open.sub = r.sub; open.time = r.time; }
      continue;
    }
    open = null;
    openSlug = null;
    out.push({ kind: 'row', row: r });
  }
  for (const item of out) {
    if (item.kind !== 'talk') continue;
    const states = item.steps.map((s) => s.row.state);
    item.state = states.includes('now') ? 'now' : states.includes('next') ? 'next' : states.every((s) => s === 'done') ? 'done' : 'later';
  }
  return out;
}

export type GoPlan = { kind: 'go' | 'stops' | 'end' | 'lights'; label: string; row: DayRow | null };

/** What Go does, said in the bar before it is pressed: the next row, or why it stops. */
export function goPlan(rows: DayRow[], stage: Stage, info: DayInfo = {}): GoPlan {
  if (stage.blackout) return { kind: 'lights', label: `Bring back ${lineOf(rows, { ...stage, blackout: false }, info)}`, row: null };
  const next = rows.find((r) => r.state === 'next');
  if (!next) return { kind: 'end', label: 'Nothing: this is the last cue', row: null };
  if (next.asks) return { kind: 'stops', label: `${next.title}: opens its own box, never fires from Go`, row: next };
  const when = next.kind === 'cue' && next.target ? clock(next.target) : next.time;
  // A talk's own steps say which they are (23 Oct): Walk-on, then Slides.
  const step = next.cue?.startsWith('walkon:') ? 'Walk-on: ' : next.cue?.startsWith('talk:') ? 'Slides: ' : '';
  return { kind: 'go', label: `${step}${[next.title, next.who].filter(Boolean).join(' · ')}${when ? ` (${when})` : ''}`, row: next };
}

const HOLDING: Record<RingMode, string> = {
  auto: 'the wall', poll: 'the poll result', leaderboard: 'Hidden Stops', sponsors: 'partners', countdown: 'the countdown',
  'sponsors-countdown': 'partners and the countdown', 'talk-sponsors': 'the speaker and partners', networking: 'the networking leaderboard',
};

function lineOf(rows: DayRow[], stage: Stage, info: DayInfo, at = Date.now()): string {
  if (stage.blackout) return 'Nothing: every screen is black';
  const row = rows.find((r) => r.state === 'now');
  const parts: string[] = [];
  if (stage.scene === 'talk') {
    const title = row?.title ?? stage.manual?.title ?? 'A talk';
    const who = row?.who || stage.manual?.speaker || '';
    const pages = pagesOf(info, stage.slug);
    parts.push(title, ...(who ? [who] : []), ...(stage.walkOn ? ['walking on'] : stage.laptop ? ['the presentation laptop'] : pages ? [`slide ${stage.slide} of ${pages}`] : []));
  } else if (stage.loop?.length) {
    const scene = wallSceneAt(stage, at);
    const k = stage.loop.indexOf(scene);
    parts.push(row?.title ?? 'The loop', `${LOOP_LABEL[scene]} (scene ${k + 1} of ${stage.loop.length})`);
  } else if (stage.scene === 'raffle') {
    parts.push('Raffle race', ...(stage.raffle ? [`ticket ${stage.raffle.number}`] : []));
  } else if (stage.scene === 'flag') {
    parts.push('Green Flag', ...(stage.flag ? [stage.flag] : []));
  } else {
    parts.push(row?.title ?? (stage.scene === 'countdown' && stage.target ? `Countdown to ${clock(stage.target)}` : LOOP_LABEL[stage.scene]));
  }
  if (stage.overlay) parts.push(stage.overlay.kind === 'question' ? 'a question is up' : 'the poll is up');
  if (stage.announcement) parts.push('an announcement is up');
  const ring = holdModeAt(stage.ring, at), tv = holdModeAt(stage.tv, at);
  if (ring !== 'auto') parts.push(`the 360° is holding ${HOLDING[ring]}`);
  if (tv !== 'auto') parts.push(`the TVs are holding ${HOLDING[tv]}`);
  return parts.join(' · ');
}

/** ON THE SCREENS, in the bar: what every screen is showing, in one line. */
export function screensLine(cues: Cue[], stage: Stage, info: DayInfo = {}, at = Date.now()): string {
  return lineOf(dayRows(cues, stage, info), stage, info, at);
}

/** The top bar's count of the screens heard from in the last half minute. */
export function connected(screens: Record<ScreenId, { last_seen: string | null }>, at = Date.now()): string {
  const all = Object.values(screens);
  const n = all.filter((s) => s.last_seen && at - Date.parse(s.last_seen) < 30_000).length;
  return n === all.length ? `All ${n} screens connected` : n === 0 ? 'No screen connected' : `${n} of ${all.length} screens connected`;
}

/**
 * A handler that fires from a pointer's click and never from a key: a button
 * activated by Space or Enter clicks with `detail` 0. The three presses that
 * ask first must not go off from a clicker pressed while their box has the focus.
 */
export function clickOnly(fire: () => void): (e: { detail: number; preventDefault: () => void }) => void {
  return (e) => {
    if (e.detail === 0) { e.preventDefault(); return; }
    fire();
  };
}

/**
 * Whether Go may go now: not while one press is on its way to AMS, and not
 * within a quarter second of the last -- a double tap or a bounced key would
 * otherwise go twice from the same plan, past a row that asks first.
 */
export function mayGo(s: { busy: boolean; last: number }, now = Date.now()): boolean {
  return !s.busy && now - s.last >= 250;
}

/**
 * Where the console's small copies of the screens come from: in the screens
 * app (22 Oct) its own bundled screens, app://screens, so a copy needs nothing
 * from the internet and the console laptop's copy of the wall opens no card;
 * in a browser, the address AMS gave.
 */
export function previewSrc(url: string, local: string | null, ams = ''): string {
  if (!local) return url;
  try {
    const u = new URL(url);
    // An app:// copy in a frame has no preload, so it is told where AMS is after the # -- never sent anywhere (screens/src/feed.ts, amsFromHash).
    const hash = ams ? `${u.hash || '#'}${u.hash ? '&' : ''}ams=${encodeURIComponent(ams)}` : u.hash;
    return `${local}${u.pathname}${u.search}${hash}`;
  } catch { return url; }
}

/** The screens app's own screens, when this console runs inside it. */
export const localScreens = (): string | null =>
  (globalThis as { df26?: { app?: boolean } }).df26?.app ? 'app://screens' : null;

/** AMS's address, when this console runs inside the screens app. */
export const localAms = (): string => (globalThis as { df26?: { ams?: string } }).df26?.ams ?? '';
