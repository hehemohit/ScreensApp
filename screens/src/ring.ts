// What the 360° shows at a moment, worked out here so it is the same on all
// three panels and can be tested. The ring is a departure board wrapped round:
// two rows, NOW and a second row that turns every twenty seconds, held on one
// thing when the stage manager holds it, following the wall at three moments.
import { partnerKind, ringModeAt, tvModeAt, wallSceneAt, type Board, type Partner, type ScreenView } from '@ams/stage-rules.ts';
import { bars, breakNext, nextAfter, talkCard } from './plan.ts';
import { clockText } from './clock.ts';
import { paLine } from './pa.ts';

export const ROTATE_MS = 20_000;
export const PARTNER_MS = 6_000;

/**
 * A row of the board; `logo` draws DevFest's logo in its place, and `express`
 * an empty track that the DevFest Express runs along, all the way round the
 * ring (the text is what either says, for the record).
 */
export type RingRow = { label: string; text: string; colour: string; logo?: true; express?: true };
export type RingFace =
  | { kind: 'black' } | { kind: 'test' } | { kind: 'logo' }
  | { kind: 'announce'; text: string }
  | { kind: 'words'; text: string }
  | { kind: 'countdown'; target: number | null; title: string; colour: string }
  | { kind: 'rows'; top: RingRow; bottom: RingRow };

const ORANGE = '#ff8d28', BLUE = '#116ec3', GREEN = '#3cad56';
const BRAND: RingRow = { label: 'DEVFEST', text: 'DevFest Gandhinagar', colour: ORANGE, logo: true };
/** Its words are drawn when the scenery is up: the train is then running along the band, and the row is free to say so. */
const EXPRESS: RingRow = { label: 'DEVFEST EXPRESS', text: 'Now running, round the hall', colour: ORANGE, express: true };

/** The DevFest Express runs round the ring all day, whatever it shows, wherever the scenery is up (the event-day design, 18 Oct). */
export const trainAlways = (scenery: boolean): boolean => scenery;

/**
 * What the ring shows -- or, with `screen` 'tv', the LED TVs, which draw the
 * same board on a hold of their own.
 */
export function ringFace(view: ScreenView | null, board: Board | null, now: number, screen: 'ring' | 'tv' = 'ring'): RingFace {
  if (!view) return { kind: 'test' };
  const st = view.stage;
  if (st.blackout) return { kind: 'black' };
  // A recorded announcement playing: the words being spoken, over a typed one (the sound desk, 23 Oct).
  const pa = paLine(st.pa, now);
  if (pa) return { kind: 'announce', text: pa.text || pa.title };
  if (st.announcement) return { kind: 'announce', text: st.announcement };
  if (st.scene === 'test') return { kind: 'test' };
  const mode = screen === 'tv' ? tvModeAt(st, now) : ringModeAt(st, now);
  // The wall's scene now: a part of the day's loop turns it by the clock.
  const ws = wallSceneAt(st, now);
  if (mode === 'auto') {
    // Automatic, and why (the spec): the ring follows the wall at four moments -- and during a talk it says who is speaking, between the partners (the event-day design).
    if (ws === 'talk') return talkSponsors(view, board, now);
    if (ws === 'countdown') return countdownFace(view, board, now);
    if (ws === 'opener' || ws === 'logo' || ws === 'ambient') return { kind: 'logo' };
    if (ws === 'close') return { kind: 'words', text: 'THANK YOU' };
    return autoRows(view, board, now);
  }
  if (mode === 'talk-sponsors') return talkSponsors(view, board, now);
  if (mode === 'sponsors-countdown') {
    // A part of the day: the partners and the countdown, turn about; the countdown alone until there are partners.
    const partners = partnersFace(board, now);
    return partners && Math.floor(now / ROTATE_MS) % 2 === 1 ? partners : countdownFace(view, board, now);
  }
  if (mode === 'countdown') return countdownFace(view, board, now);
  if (mode === 'poll') return pollRows(view) ?? autoRows(view, board, now);
  if (mode === 'networking') {
    // The networking game's board (22 Oct): the top five while it runs, the two winners once the organiser closes it.
    const g = board?.game;
    const closed = g?.state === 'closed';
    const top: RingRow = { label: 'NETWORKING', text: closed ? 'The winners' : 'Meet people, scan their badges', colour: BLUE };
    const leaders = (g?.leaders ?? []).slice(0, closed ? 2 : 5);
    return { kind: 'rows', top, bottom: { label: closed ? 'WINNERS' : 'LEADERS', text: leaders.length ? leaders.map((l) => `${l.place} ${l.name}`).join('   ') : 'Nobody has scored yet', colour: BLUE } };
  }
  if (mode === 'leaderboard') {
    return { kind: 'rows', top: { label: 'HIDDEN STOPS', text: 'The first to find every stop', colour: GREEN }, bottom: leadersRow(board, 5) ?? { label: 'LEADERS', text: 'Nobody has found them all yet', colour: GREEN } };
  }
  return partnersFace(board, now) ?? autoRows(view, board, now);
}

/** Partners, two at a time, turning every six seconds; null when there are none. */
function partnersFace(board: Board | null, now: number): RingFace | null {
  const ps = board?.partners ?? [];
  if (!ps.length) return null;
  const i = Math.floor(now / PARTNER_MS) * 2;
  const a = ps[i % ps.length], b = ps[(i + 1) % ps.length];
  return { kind: 'rows', top: { label: partnerKind(a.tier), text: a.name, colour: BLUE }, bottom: { label: partnerKind(b.tier), text: b.name, colour: BLUE } };
}

/** During a talk: who is speaking above, the partners turning below; the talk's title when there are no partners yet. */
function talkSponsors(view: ScreenView, board: Board | null, now: number): RingFace {
  const st = view.stage;
  const talk = talkCard(st.slug, board, st.manual);
  const colour = talk?.colour ?? ORANGE;
  const who = talk?.speakers[0]?.name || st.manual?.speaker || talk?.title || 'DevFest Gandhinagar';
  const top: RingRow = { label: 'NOW', text: who, colour };
  const ps = board?.partners ?? [];
  if (!ps.length) return { kind: 'rows', top, bottom: { label: 'TALK', text: talk?.title ?? '', colour } };
  return { kind: 'rows', top, bottom: partnerRow(ps[Math.floor(now / PARTNER_MS) % ps.length]) };
}

function countdownFace(view: ScreenView, board: Board | null, now: number): RingFace {
  const st = view.stage;
  if (st.target && !st.slug) {
    // A part of the day counts to its own time (10:00, 14:20), whatever the wall's loop is on, and names what starts then (the final review, 18 Oct).
    const n = breakNext(st, board, now);
    const t = n?.slug ? talkCard(n.slug, board, null) : null;
    return { kind: 'countdown', target: Date.parse(st.target), title: n?.title ?? '', colour: t?.colour ?? ORANGE };
  }
  if (st.scene === 'countdown') {
    const t = talkCard(st.slug, board, null);
    return { kind: 'countdown', target: st.target ? Date.parse(st.target) : null, title: t?.title ?? '', colour: t?.colour ?? ORANGE };
  }
  // Held on the countdown while the wall is on something else: count to the next session.
  const n = nextAfter(st.slug, board, now);
  const t = n ? talkCard(n.slug, board, null) : null;
  return { kind: 'countdown', target: n ? Date.parse(n.start_at) : null, title: n?.title ?? '', colour: t?.colour ?? ORANGE };
}

function autoRows(view: ScreenView, board: Board | null, now: number): RingFace {
  const st = view.stage;
  const talk = st.scene === 'talk' ? talkCard(st.slug, board, st.manual) : null;
  const next = nextAfter(talk?.slug ?? st.slug, board, now);
  const nextRow: RingRow | null = next
    ? { label: `NEXT ${clockText(next.start_at)}`, text: next.title, colour: talkCard(next.slug, board, null)?.colour ?? ORANGE }
    : null;
  const top: RingRow = talk ? { label: 'NOW', text: talk.title, colour: talk.colour } : nextRow ?? BRAND;

  const turns: (RingRow | 'partner')[] = [];
  if (talk && nextRow) turns.push(nextRow);
  const pr = pollRow(view);
  if (pr) turns.push(pr);
  const lr = leadersRow(board, 3);
  if (lr) turns.push(lr);
  if (board) turns.push({ label: 'ON BOARD', text: `${board.on_board.toLocaleString('en-IN')} checked in, ${board.stops_found.toLocaleString('en-IN')} Hidden Stops found`, colour: BLUE });
  if (board?.partners.length) turns.push('partner');
  // Then the train's lap of the hall, and last DevFest's own logo -- unless the logo is already the top row.
  if (top !== BRAND) turns.push(EXPRESS, BRAND);
  if (!turns.length) return { kind: 'logo' };

  const slot = Math.floor(now / ROTATE_MS);
  const pick = turns[slot % turns.length];
  const bottom = pick === 'partner'
    ? partnerRow(board!.partners[Math.floor(slot / turns.length) % board!.partners.length])
    : pick;
  return { kind: 'rows', top, bottom };
}

function pollRow(view: ScreenView): RingRow | null {
  const p = view.poll;
  if (!p || p.state !== 'shown') return null;
  const { pct, leaders } = bars(p.totals);
  if (!leaders.length) return null;
  return { label: 'THE HALL VOTED', text: `${leaders.map((i) => p.options[i]).join(' and ')} ${pct[leaders[0]]}%`, colour: ORANGE };
}

function pollRows(view: ScreenView): RingFace | null {
  const p = view.poll;
  if (!p) return null;
  const { pct } = bars(p.totals);
  return {
    kind: 'rows',
    top: { label: 'POLL', text: p.question, colour: ORANGE },
    bottom: { label: p.state === 'open' ? 'SO FAR' : 'RESULT', text: p.options.map((o, i) => `${o} ${pct[i]}%`).join('   '), colour: ORANGE },
  };
}

function leadersRow(board: Board | null, n: number): RingRow | null {
  if (!board?.leaders.length) return null;
  return { label: 'HIDDEN STOPS', text: board.leaders.slice(0, n).map((l) => `${l.place} ${l.name}`).join('   '), colour: GREEN };
}

/** A partner's row: what it is -- one of ours, a community, the podcast, a company -- and its name. */
function partnerRow(p: Partner): RingRow {
  return { label: partnerKind(p.tier), text: p.name, colour: BLUE };
}
