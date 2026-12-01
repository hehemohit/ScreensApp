// The screens' motion, after the GDG Ahmedabad Garbathon reel the organiser
// pointed at (15 Oct): things arrive -- rise, slam, pop, type on, draw on --
// and then hold still on the white theme. The numbers that decide the pace
// live here, where they can be tested; the moves themselves are motion.css.
import type { Stage } from '@ams/stage-rules.ts';

/** The logo's four colours, the reel's stripes: red, yellow, green, blue. */
export const BRAND_COLOURS = ['#e94335', '#f9ab00', '#3cad56', '#116ec3'] as const;

/** One turn of the logo screensaver. */
export const LOOP_MS = 15_000;

/**
 * How long each character of a type-on takes: the reel's search bar pace, 40 ms,
 * but never so slow that a long question is still typing after 1.2 s -- the
 * hall reads it, it does not watch it arrive.
 */
export function typeStep(length: number, capMs = 1200, maxStep = 40): number {
  return length > 0 ? Math.min(maxStep, capMs / length) : maxStep;
}

/** When the i-th of a list arrives: a beat after the one before, and the last never later than `last`. */
export function stagger(i: number, start: number, gap = 70, last = 1400): number {
  return Math.min(start + i * gap, last);
}

/**
 * A confetti piece, in heights of the burst's box: where it starts, how fast it
 * goes (per second), its spin, its size and its colour.
 */
export type Piece = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; colour: string };

/** A burst, the same every time for a seed: upward and outward, in the logo's colours. */
export function confetti(seed: number, n: number): Piece[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const a = ((-90 + (r() * 2 - 1) * 70) * Math.PI) / 180;
    const speed = 0.9 + r() * 0.9;
    const w = 0.012 + r() * 0.01;
    return {
      x: (r() * 2 - 1) * 0.05, y: 0,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      rot: r() * 360, vr: (r() * 2 - 1) * 720,
      w, h: w * (1.6 + r() * 0.8),
      colour: BRAND_COLOURS[i % BRAND_COLOURS.length],
    };
  });
}

/** Where a piece is `t` seconds in, falling under `g` heights per second squared. */
export function pieceAt(p: Piece, t: number, g = 1.6): { x: number; y: number; rot: number } {
  return { x: p.x + p.vx * t, y: p.y + p.vy * t + 0.5 * g * t * t, rot: p.rot + p.vr * t };
}

/**
 * Calm: simple fades in place of every move. Asked for in the screen's link
 * (?calm=1), for a vendor machine that stutters, or by the machine itself.
 */
export function isCalm(search: string, reduced: boolean): boolean {
  const v = new URLSearchParams(search).get('calm');
  return reduced || (v !== null && v !== '0');
}

/** Which turn of the logo loop a moment is in. On the server's clock, so every screen turns together. */
export const cycleOf = (now: number): number => Math.floor(now / LOOP_MS);

/**
 * Whether the speaker is walking on (the organiser, 23 Oct): the talk's own
 * step, held while the stage is on it until Slides or Go -- never on a timer,
 * so it never cuts away mid-introduction. Only for a talk with a speaker to
 * name, and never in a blackout.
 */
export function walkingOn(stage: Pick<Stage, 'scene' | 'walkOn' | 'blackout'>, hasSpeaker: boolean): boolean {
  return stage.scene === 'talk' && !!stage.walkOn && hasSpeaker && !stage.blackout;
}

const DIGITS = '0123456789', LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * The characters a flap shows on its way to `ch`, as a real board's flaps
 * search for theirs: `spins` others of its kind, then `ch`. A colon, a space
 * or anything else that is neither a digit nor a letter just lands.
 */
export function searchRun(ch: string, spins: number, seed: number): string[] {
  const pool = DIGITS.includes(ch) ? DIGITS : LETTERS.includes(ch.toUpperCase()) ? LETTERS : '';
  if (!pool) return [ch];
  const r = rng(seed);
  return [...Array.from({ length: spins }, () => pool[Math.floor(r() * pool.length)]), ch];
}

/** A small seeded generator (mulberry32): the same burst on every screen and in every recording. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
