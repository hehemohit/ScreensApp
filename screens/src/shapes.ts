// Cloud Community Day 2026 · Pune sticker shapes: clouds, Google-four pills,
// Wada arch windows, and four-color dashes — zero arithmetic/punctuation signs.
import gdgChevrons from './art/shapes/gdg-chevrons.svg';
import quoteOpen from './art/shapes/quote-open-green.svg';
import quoteClose from './art/shapes/quote-close-green.svg';

/** A shape and its width over height, from its drawing's viewBox. */
export type Shape = { src: string; ratio: number };

const svg = (w: number, h: number, body: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>`)}`;

const CLOUD_D = 'M30 70 H95 A20 20 0 0 0 95 30 A25 25 0 0 0 48 22 A18 18 0 0 0 30 34 A18 18 0 0 0 30 70 Z';

const cloudSolid = (fill: string, stroke = '#f0f0f0') =>
  svg(120, 80, `<path d="${CLOUD_D}" fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/>`);

const cloudOutline = (stroke: string) =>
  svg(120, 80, `<path d="${CLOUD_D}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/>`);

const stickerPill = (fill: string, stroke = '#f0f0f0') =>
  svg(120, 48, `<rect x="4" y="4" width="112" height="40" rx="20" fill="${fill}" stroke="${stroke}" stroke-width="4"/>`);

const archBadge = (fill: string) =>
  svg(80, 96, `<path d="M8 88 V44 A32 32 0 0 1 72 44 V88 Z" fill="${fill}" stroke="#f0f0f0" stroke-width="4" stroke-linejoin="round"/>`);

const stickerCircle = (fill: string) =>
  svg(64, 64, `<circle cx="32" cy="32" r="26" fill="${fill}" stroke="#f0f0f0" stroke-width="4"/>`);

const fourMiniBar = () =>
  svg(160, 28, `<rect x="2" y="4" width="34" height="20" rx="10" fill="#4285f4" stroke="#f0f0f0" stroke-width="3"/><rect x="42" y="4" width="34" height="20" rx="10" fill="#34a853" stroke="#f0f0f0" stroke-width="3"/><rect x="82" y="4" width="34" height="20" rx="10" fill="#f9ab00" stroke="#f0f0f0" stroke-width="3"/><rect x="122" y="4" width="34" height="20" rx="10" fill="#ea4335" stroke="#f0f0f0" stroke-width="3"/>`);

export const SHAPES: readonly Shape[] = [
  { src: cloudSolid('#4285f4'), ratio: 1.5 },
  { src: cloudOutline('#f0f0f0'), ratio: 1.5 },
  { src: cloudOutline('#4285f4'), ratio: 1.5 },
  { src: stickerPill('#4285f4'), ratio: 120 / 48 },
  { src: stickerPill('#34a853'), ratio: 120 / 48 },
  { src: stickerPill('#f9ab00'), ratio: 120 / 48 },
  { src: stickerPill('#ea4335'), ratio: 120 / 48 },
  { src: archBadge('#4285f4'), ratio: 80 / 96 },
  { src: archBadge('#f9ab00'), ratio: 80 / 96 },
  { src: stickerCircle('#4285f4'), ratio: 1 },
  { src: stickerCircle('#34a853'), ratio: 1 },
  { src: stickerCircle('#f9ab00'), ratio: 1 },
  { src: stickerCircle('#ea4335'), ratio: 1 },
  { src: fourMiniBar(), ratio: 160 / 28 },
];

/** The GDG mark, for a TV's corner: a brand mark, not confetti. */
export const GDG: Shape = { src: gdgChevrons, ratio: 254.392 / 140.555 };

/** The quote marks a question from the hall is set in. */
export const QUOTES = { open: { src: quoteOpen, ratio: 101.037 / 72.5 }, close: { src: quoteClose, ratio: 101.037 / 72.5 } } as const;

/** A repeatable random run from a seed, so every screen draws the same scatter for the same turn. */
export function seeded(seed: number): () => number {
  let a = (seed | 0) ^ 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Box = { x: number; y: number; w: number; h: number };
export type Placed = Box & { shape: Shape; rot: number; dx: number; dy: number; turn: number; ms: number; delay: number };

/**
 * `n` shapes scattered over a box `W` by `H`, each `size` tall give or take,
 * none of them over a `keep` box -- where the words are -- and none on top of
 * another. Placed from `seed`, so it is the same on every screen. Fewer than
 * `n` when there is not the room.
 */
export function scatter(W: number, H: number, n: number, size: number, keep: Box[], seed: number): Placed[] {
  const rnd = seeded(seed);
  const out: Placed[] = [];
  const hit = (a: Box, b: Box, m: number) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  for (let tries = 0; out.length < n && tries < n * 40; tries++) {
    const shape = SHAPES[Math.floor(rnd() * SHAPES.length)];
    const h = size * (0.7 + rnd() * 0.6);
    // A long shape (the bar, the dots) is sized by its width, so it does not run the width of the screen.
    const w = Math.min(h * shape.ratio, size * 1.8);
    const hh = w / shape.ratio;
    const box = { x: rnd() * (W - w), y: rnd() * (H - hh), w, h: hh };
    if (keep.some((k) => hit(box, k, size * 0.25)) || out.some((o) => hit(box, o, size * 0.4))) continue;
    out.push({
      ...box, shape, rot: Math.round((rnd() - 0.5) * 40),
      dx: Math.round((rnd() - 0.5) * size * 0.6), dy: Math.round((rnd() - 0.5) * size * 0.6), turn: Math.round((rnd() - 0.5) * 30),
      ms: Math.round(14_000 + rnd() * 14_000), delay: -Math.round(rnd() * 14_000),
    });
  }
  return out;
}

/** The shapes as images, loaded once, for a canvas to draw (the confetti). Empty where there is no DOM. */
let images: HTMLImageElement[] | null = null;
export function shapeImages(): HTMLImageElement[] {
  if (images) return images;
  if (typeof Image === 'undefined') return [];
  images = SHAPES.map((s) => { const i = new Image(); i.src = s.src; return i; });
  return images;
}
