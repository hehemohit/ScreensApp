// What the door says after a scan.
//
// Pure, and out of Door.tsx, because these are the words and the colour a
// volunteer acts on with a queue in front of them -- and the colour in
// particular must be provably right. test/verdict.test.ts holds it to that.

/** What a scan came back with. */
export type Scan = {
  ok: boolean; already?: boolean; reason?: string;
  name?: string; at?: string | null;
  /** Where they were checked in, and the card and size they took: for "In already". */
  counter?: string | null; bunch?: { counter: string; no: number } | null; size?: string | null;
  /** When this device saw the answer. */
  when: number;
};

/**
 * The whole screen's colour, and it is an instruction of its own.
 *
 * `go` is green and means somebody new is in. `stop` is red and means no.
 * `wait` is orange: somebody already in, which is neither (Claude Design,
 * 21 Oct). Everything else -- no connection, a stray code, a question -- is
 * `paper`: nothing to wave through and nothing to refuse.
 */
export type Surface = 'go' | 'stop' | 'wait' | 'paper';

export type Verdict = {
  surface: Surface;
  /** The state, for the dot and the word on a paper verdict. */
  tone: 'through' | 'held' | 'broken' | 'moving';
  /** "09:15 · Checked in just now" */
  eyebrow: string;
  /** The instruction, at 76px. */
  head: string;
  body: string;
  /** A time and a place, stamped, for somebody who was already through. */
  stamp?: string;
  /** The code was not ours: offer the box to type it. */
  typeIn?: boolean;
  again: string;
};

/** 09:15: a door runs on the wall clock, in the event's own 24-hour time. */
export const hhmm = (at: string | number | null | undefined): string =>
  at ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

const NEXT = 'Scan the next badge';

/*
 * The door's outcomes, in the words a volunteer can act on at arm's length:
 * the verdict is the instruction ("Let them in"), not a status ("checked_in").
 */
export function verdict(r: Scan): Verdict {
  const t = hhmm(r.when);
  if (r.ok && !r.already) {
    return { surface: 'go', tone: 'through', eyebrow: `${t} · Checked in just now`, head: 'Let them in', body: '', again: NEXT };
  }
  if (r.ok && r.already) {
    // "Sneha Rao came through C2 at 08:41 and took bunch 1, size L." Only what is known is said.
    const where = r.counter ? ` ${r.counter}` : '';
    const took = [r.bunch ? `bunch ${r.bunch.no}` : '', r.size ? `size ${r.size}` : ''].filter(Boolean).join(', ');
    return {
      surface: 'wait', tone: 'held', eyebrow: `${t} · Checked in at ${hhmm(r.at)}${r.counter ? `, ${r.counter}` : ''}`, head: 'In already',
      body: `${r.name ?? 'They'} came through${where} at ${hhmm(r.at)}${took ? ` and took ${took}` : ''}. If they say they didn't, call the desk lead.`,
      again: NEXT,
    };
  }
  if (r.reason === 'cancelled') {
    return {
      surface: 'stop', tone: 'broken', eyebrow: `${t} · Booking cancelled`, head: 'Cancelled',
      body: 'This booking was cancelled. Send them to the help desk at the gate.', again: NEXT,
    };
  }
  if (r.reason === 'network') {
    return {
      surface: 'paper', tone: 'held', eyebrow: `${t} · No connection`, head: 'Not checked in',
      body: 'The phone could not reach AMS. Check the connection, then scan the badge again.', again: 'Try again',
    };
  }
  return {
    surface: 'paper', tone: 'moving', eyebrow: `${t} · Not a DevFest badge`, head: 'This code is not ours',
    body: 'Nobody was checked in. Try the QR on the front of the badge, or type the code under it.',
    typeIn: true, again: 'Try scanning again',
  };
}
