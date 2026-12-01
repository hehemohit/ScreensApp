// Which slide a screen draws (the event-day design, Part 3): pure, so it is
// tested. The drawing itself, with pdf.js, is deckRender.ts.
import { wallSceneAt, type Board, type ScreenView } from '@ams/stage-rules.ts';

/** A deck's address, by its version: a deck fetched again is a new address, never an old copy kept. */
export const deckUrl = (slug: string, v: string, base = ''): string =>
  `${base}/api/ams/decks/${slug}.pdf?v=${encodeURIComponent(v)}`;

export type Slides = { slug: string; page: number; pages: number; next: number | null; v: string };

/** The talk's slide and the next, when the wall is on a talk with a deck and the slides (not the laptop) are up. */
export function slidesFor(view: ScreenView | null, board: Board | null): Slides | null {
  if (!view) return null;
  const st = view.stage;
  if (st.laptop || !st.slug || wallSceneAt(st, Date.now()) !== 'talk') return null;
  const deck = board?.decks?.[st.slug];
  if (!deck || !('pages' in deck)) return null;
  const page = Math.min(deck.pages, Math.max(1, st.slide ?? 1));
  return { slug: st.slug, page, pages: deck.pages, next: page < deck.pages ? page + 1 : null, v: deck.v };
}

/**
 * The slides to draw on this machine, with the deck's address; null when this
 * machine could not load that deck (offline before it was kept, or not found),
 * so the window is the laptop's again rather than a black box.
 */
export function slidesDrawn(view: ScreenView | null, board: Board | null, failed: ReadonlySet<string>, base = ''): (Slides & { url: string }) | null {
  const s = slidesFor(view, board);
  if (!s) return null;
  const url = deckUrl(s.slug, s.v, base);
  return failed.has(url) ? null : { ...s, url };
}
