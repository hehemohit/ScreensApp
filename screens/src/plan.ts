// Which talk, which colour, what is next: worked out once, here, so every
// scene draws the same answer.
import { LINE_COLOURS, PARTNER_SECTIONS, TIER_LABEL, type AgendaRow, type Board, type Partner, type Speaker, type Stage } from '@ams/stage-rules.ts';

export const sessionsOf = (board: Board): AgendaRow[] =>
  [...board.agenda].sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at) || a.slug.localeCompare(b.slug));

export type TalkCard = {
  slug: string | null; title: string; speakers: Speaker[];
  line: string; colour: string; start: string | null; end: string | null;
};

/** The talk the wall is on: from the agenda and the line-up, or as typed on the Stage screen. */
export function talkCard(slug: string | null, board: Board | null, manual: { title: string; speaker: string } | null): TalkCard | null {
  if (manual) {
    return {
      slug: null, title: manual.title, line: 'GENERAL', colour: LINE_COLOURS[0], start: null, end: null,
      speakers: manual.speaker ? [{ name: manual.speaker, role: '', company: '', photo: null }] : [],
    };
  }
  if (!slug || !board) return null;
  const day = sessionsOf(board);
  const i = day.findIndex((s) => s.slug === slug);
  if (i === -1) return null;
  const l = board.lineup[slug];
  return {
    slug, title: day[i].title, speakers: l?.speakers ?? [], line: l?.track || 'GENERAL',
    // The day's colours in turn, so neighbouring stations on the line never match.
    colour: LINE_COLOURS[i % LINE_COLOURS.length], start: day[i].start_at, end: day[i].end_at,
  };
}

/** The session after the one on the wall; with none on it, the next by the clock. */
export function nextAfter(slug: string | null, board: Board | null, now: number): AgendaRow | null {
  if (!board) return null;
  const day = sessionsOf(board);
  if (slug) {
    const i = day.findIndex((s) => s.slug === slug);
    if (i !== -1) return day[i + 1] ?? null;
  }
  return day.find((s) => Date.parse(s.start_at) > now) ?? null;
}

export const assetBase = (assets?: string | null): string => {
  if (assets && !assets.includes('localhost') && !assets.includes('127.0.0.1')) {
    return assets.replace(/\/+$/, '');
  }
  return import.meta.env.VITE_ASSETS_URL || 'http://localhost:8055/assets';
};

/** A square photo at the size it is drawn, from local assets or Directus' public assets. */
export const photoUrl = (board: Board, id: string | null, size: number): string | null => {
  if (!id) return null;
  if (id.startsWith('/') || /^https?:\/\//i.test(id)) return id;
  return `${assetBase(board.assets)}/${id}?width=${size}&height=${size}&fit=cover&format=webp`;
};

export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();

/**
 * Each answer's share, as whole percentages that add to a hundred (the
 * largest remainders take the leftover points), and the answers tied for the
 * most votes. Nobody leads before anybody votes.
 */
export function bars(totals: number[]): { pct: number[]; leaders: number[] } {
  const sum = totals.reduce((a, b) => a + b, 0);
  if (!sum) return { pct: totals.map(() => 0), leaders: [] };
  const raw = totals.map((t) => (t * 100) / sum);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  for (const { i } of raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem || a.i - b.i)) {
    if (left <= 0) break;
    pct[i] += 1;
    left -= 1;
  }
  const most = Math.max(...totals);
  return { pct, leaders: totals.flatMap((t, i) => (t === most ? [i] : [])) };
}

/**
 * The flap cell size for a row of `chars` cells in `width` pixels: the size
 * asked for, or smaller when the row would run off what it is drawn on. A
 * cell is 0.7 of its height wide, with 0.08 between cells (flaps.css).
 */
export const cellFor = (chars: number, width: number, max: number): number =>
  Math.max(1, Math.min(max, Math.floor(width / (Math.max(1, chars) * 0.78))));

/** The sessions not finished yet, earliest first: the walk-in board's rows. */
export const upcoming = (board: Board | null, now: number, max: number): AgendaRow[] =>
  board ? sessionsOf(board).filter((s) => Date.parse(s.end_at) > now).slice(0, max) : [];

const TIERS = ['platinum', 'gold', 'silver', 'community'] as const;

/** The partners by tier, biggest first; a tier the site does not know joins Community. */
export function byTier(partners: Partner[]): { tier: string; partners: Partner[] }[] {
  return TIERS.map((tier) => ({
    tier,
    partners: partners.filter((p) => (TIERS as readonly string[]).includes(p.tier) ? p.tier === tier : tier === 'community'),
  })).filter((t) => t.partners.length);
}

export type PartnerTier = { tier: string; label: string; partners: Partner[] };
export type PartnerSection = { id: string; label: string; tiers: PartnerTier[] };

/**
 * The partners as the site shows them: Our partners by tier, Community
 * partners (the podcast partner, then the communities), Partner companies --
 * each in its own order, and none of them empty. A tier no section knows goes
 * in with the sponsors' community tier, as before, so a new value never hides
 * a logo.
 */
export function partnerSections(partners: Partner[]): PartnerSection[] {
  const known = new Set<string>(PARTNER_SECTIONS.flatMap((s) => [...s.tiers]));
  const tierOf = (p: Partner) => (known.has(p.tier) ? p.tier : 'community');
  return PARTNER_SECTIONS.map((s) => ({
    id: s.id, label: s.label,
    tiers: s.tiers.map((tier) => ({ tier, label: TIER_LABEL[tier] ?? '', partners: partners.filter((p) => tierOf(p) === tier) })).filter((t) => t.partners.length),
  })).filter((s) => s.tiers.length);
}

/**
 * What a break counts to, and says it counts to: the stage's own time when a
 * part of the day set one -- lunch counting to 14:20 says 14:20 and what
 * starts then -- else the next session (the event-day design, 18 Oct; before,
 * the digits followed one and the heading the other).
 */
export function breakNext(stage: { slug: string | null; target: string | null }, board: Board | null, now: number): { at: number; title: string; slug: string | null } | null {
  if (stage.target) {
    const at = Date.parse(stage.target);
    const row = board ? sessionsOf(board).find((s) => Date.parse(s.start_at) === at) : undefined;
    return { at, title: row?.title ?? '', slug: row?.slug ?? null };
  }
  const next = nextAfter(stage.slug, board, now);
  return next ? { at: Date.parse(next.start_at), title: next.title, slug: next.slug } : null;
}

/**
 * A scene's key on the wall: a new key plays its entrance again. A loop's turn
 * is a new scene; a raffle or a flag pressed again is too, by its time, so a
 * retyped raffle number races again (the final review, 18 Oct).
 */
export function sceneKey(st: { cue: string | null; slug: string | null; since: string | null }, ws: string): string {
  return `${ws}:${st.cue ?? ''}:${st.slug ?? ''}${ws === 'raffle' || ws === 'flag' ? `:${st.since ?? ''}` : ''}`;
}

/**
 * Which lists a partners scene shows: the sponsors' scene the sponsors and
 * the partner companies, the community scene the community partners -- two
 * turns rather than one (the event-day design, 18 Oct).
 */
export function partnerSectionsFor(scene: 'sponsors' | 'community', partners: Partner[]): PartnerSection[] {
  const ids = scene === 'community' ? ['community'] : ['sponsors', 'companies'];
  return partnerSections(partners).filter((s) => ids.includes(s.id));
}

/**
 * A line colour as text on the white wall: the site's "deep ink" of it
 * (global.css, the -text tokens), which holds AA contrast on its light pages.
 * The bright colour stays for fills: stamps, bars, the metro line.
 */
const TEXT_ON_WHITE: Record<string, string> = {
  '#116ec3': '#116ec3', '#3cad56': '#24713b', '#e94335': '#c53030', '#ff8d28': '#ad4e00',
};
export const textOn = (colour: string): string => TEXT_ON_WHITE[colour.toLowerCase()] ?? colour;

/** The speaker's clock, and how it reads: plenty, five minutes, the last one, over. */
export type TalkClock =
  | { kind: 'left'; ms: number; tone: 'calm' | 'soon' | 'last' | 'over' }
  | { kind: 'running'; ms: number }
  | { kind: 'until'; ms: number }
  | { kind: 'none' };

/**
 * What the speaker's screen counts. On a talk the agenda has, the time left to
 * its end, and then the time over it; on a talk typed by hand, which has no
 * end, the time since it went up; before a talk, the time to it.
 */
/** Time’s up (the organiser, 23 Oct): the talk's time has run out, or the stage manager has said so -- the speaker's whole screen goes red. */
export function timeUp(c: TalkClock, note: string | null | undefined): boolean {
  return (c.kind === 'left' && c.ms <= 0) || /^\s*time['’]?s? up\b/i.test(note ?? '');
}

export function talkClock(stage: Pick<Stage, 'scene' | 'slug' | 'target' | 'since'> & { manual?: Stage['manual'] }, board: Board | null, now: number): TalkClock {
  // A countdown -- or a part of the day counting to its time while the wall loops (the event-day design) -- counts down here too.
  if (stage.scene !== 'talk' && stage.target) return { kind: 'until', ms: Date.parse(stage.target) - now };
  if (stage.scene !== 'talk') return { kind: 'none' };
  const row = stage.slug ? board?.agenda.find((s) => s.slug === stage.slug) : undefined;
  // Manual stage.target override takes precedence; otherwise use the agenda talk's end_at or manual minutes.
  const end = stage.target ? Date.parse(stage.target)
    : row ? Date.parse(row.end_at)
    : stage.manual?.minutes && stage.since ? Date.parse(stage.since) + stage.manual.minutes * 60_000 : null;
  if (end !== null) {
    const ms = end - now;
    return { kind: 'left', ms, tone: ms <= 0 ? 'over' : ms <= 60_000 ? 'last' : ms <= 5 * 60_000 ? 'soon' : 'calm' };
  }
  return stage.since ? { kind: 'running', ms: now - Date.parse(stage.since) } : { kind: 'none' };
}

/** The speaker's last minute, and any time over it: a red frame round the whole screen (Claude Design, 21 Oct). */
export const framed = (c: TalkClock): boolean => c.kind === 'left' && (c.tone === 'last' || c.tone === 'over');

/**
 * The session a countdown counts to: a countdown cue's own; otherwise -- a
 * loop's countdown turn, a break's or the morning's -- the next departure,
 * never the break the loop belongs to (the review, 21 Oct).
 */
export function countdownSlug(stage: { scene: string; slug: string | null; target: string | null }, board: Board | null, now: number): string | null {
  if (stage.scene === 'countdown' && stage.slug) return stage.slug;
  return breakNext(stage, board, now)?.slug ?? null;
}
