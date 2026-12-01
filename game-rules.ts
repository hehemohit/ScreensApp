// The networking game's rules (the organiser, 22 Oct): what meeting somebody
// is worth, who plays, when it counts, and the order of the board. Pure, with
// only plain modules imported, because the console, the screens and the site
// bundle it as AMS uses it (like stage-rules.ts). Tested in
// test/game-rules.test.ts.
import { EVENT_DATE } from './hunt-rules.ts';

/** The card somebody wears, as the game knows it. */
export type Card = 'speaker' | 'organiser' | 'partner' | 'guest' | 'advisor' | 'media' | 'creator' | 'crew' | 'attendee';
export const CARDS: readonly Card[] = ['speaker', 'organiser', 'partner', 'guest', 'advisor', 'media', 'creator', 'crew', 'attendee'];

/** What meeting somebody wearing this card is worth to a player. */
export const WORTH: Record<Card, number> = {
  speaker: 5,
  organiser: 3, partner: 3, guest: 3,
  advisor: 2, media: 2, creator: 2,
  crew: 1, attendee: 1,
};

/** Who plays: the rest are worth meeting but never score themselves. */
export const PLAYS: ReadonlySet<Card> = new Set<Card>(['attendee', 'guest', 'media', 'creator']);

/** Eight in the morning on the day, when registration opens, the same eight the hunt's gates use. */
export const GAME_OPENS = `${EVENT_DATE}T08:00:00+05:30`;

export type GameState = 'before' | 'open' | 'closed';

/**
 * Before the opening, open, or closed by the organiser. A close pressed
 * before the opening -- at a rehearsal -- does not count: the day opens as if
 * it had never been pressed. A reopen clears `closedAt`.
 */
export function gameState(closedAt: string | null, now: number, opensAt: number): GameState {
  if (now < opensAt) return 'before';
  const closed = closedAt ? Date.parse(closedAt) : NaN;
  return Number.isFinite(closed) && closed >= opensAt && closed <= now ? 'closed' : 'open';
}

/**
 * The board's order: most points first; of two on the same points, the one
 * whose last scoring meeting came first; then the booking, so the order is
 * the same every time it is asked. Places run 1, 2, 3 with none shared.
 */
export function rank<T extends { booking_id: string; points: number; last: number }>(rows: T[]): (T & { place: number })[] {
  return [...rows]
    .sort((a, b) => b.points - a.points || a.last - b.last || (a.booking_id < b.booking_id ? -1 : a.booking_id > b.booking_id ? 1 : 0))
    .map((r, i) => ({ ...r, place: i + 1 }));
}

/**
 * A role as the ID card list writes it ("CREW", "Partners", "organizer"),
 * as a card; null for a blank, an unknown word, or "attendee" itself, which
 * is what everybody without a card already is. The host speaks too (Vivek
 * Advani, 23 Oct), so the host is a speaker.
 */
export function cardOf(raw: string): Card | null {
  let w = String(raw ?? '').trim().toLowerCase();
  if (!w) return null;
  if (w.endsWith('s')) w = w.slice(0, -1);
  if (w === 'organizer') w = 'organiser';
  if (w === 'host') w = 'speaker';
  return (CARDS as readonly string[]).includes(w) && w !== 'attendee' ? (w as Card) : null;
}

/** A player's own card in the game, as their DevFest page asks for it (GET /api/ams/game). */
export type MyGame = { state: GameState; plays: boolean; points: number; place: number | null; players: number; winner: boolean };
