// The counters of 1 November: six of them in front of the gate, each named
// for the ticket types it serves, and the line the two people at a counter
// read off the checker's phone. Read by AMS and by the console; only plain
// modules imported, because the console bundles it (like verdict.ts).
//
// The split by ticket type is what volunteers say to the queue, not a rule
// the scan enforces: any counter checks in any ticket (the organiser, 18 Oct).
// Nothing here sorts anybody by name or alphabet.

export const COUNTERS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'] as const;
export type Counter = (typeof COUNTERS)[number];
export const isCounter = (v: unknown): v is Counter => (COUNTERS as readonly unknown[]).includes(v);

/** ID cards are kept in stacks of this many, one ticket type each. */
export const BUNCH_SIZE = 20;

export type Bunch = { counter: Counter; no: number };

/** Which counters serve a ticket type. Invitees (C6) are not attendees and have no ticket here. */
const TICKET_COUNTERS: Record<string, readonly Counter[]> = {
  'Zero Index': ['C1'],
  'Super Early Bird': ['C1'],
  'Early Bird': ['C2'],
  Regular: ['C3', 'C4', 'C5'],
  Tatkal: ['C6'],
  'Premium Tatkal': ['C6'],
};

export function countersFor(ticketName: string): readonly Counter[] {
  return TICKET_COUNTERS[ticketName] ?? [];
}

/** C2, or C3–C5 for a run of counters. */
const span = (cs: readonly Counter[]): string => (cs.length > 1 ? `${cs[0]}–${cs[cs.length - 1]}` : cs[0] ?? '');

/**
 * What the two people at a counter read after a scan (Claude Design, 21 Oct):
 * the slab printed upside down for the one handing over ("C3 B1 L"), the
 * three cells under the verdict, and the short line kept in "Last three".
 * `elsewhere` is set when this phone knows its counter and the card is at
 * another one: information, never a refusal. A size not yet chosen is "?".
 */
export function cardFacts(
  r: { bunch: Bunch | null; size: string | null; ticket_name: string },
  here: Counter | null,
): {
  slab: string[]; cells: { counter: string; bunch: string; size: string }; short: string;
  elsewhere: Bunch | null; noBunch: string | null;
} {
  const size = r.size || '?';
  if (!r.bunch) {
    const cs = countersFor(r.ticket_name);
    return {
      slab: ['No bunch', size], cells: { counter: '–', bunch: '–', size }, short: `No bunch · ${size}`, elsewhere: null,
      noBunch: cs.length ? `Not in a bunch. ${r.ticket_name} cards are at ${span(cs)}.` : 'Not in a bunch.',
    };
  }
  const elsewhere = here && r.bunch.counter !== here ? r.bunch : null;
  return {
    slab: [r.bunch.counter, `B${r.bunch.no}`, size],
    cells: { counter: r.bunch.counter, bunch: String(r.bunch.no), size },
    short: `${elsewhere ? `${r.bunch.counter} ` : ''}B${r.bunch.no} · ${size}`,
    elsewhere, noBunch: null,
  };
}

/** What a full bunch's screen says is left of its ticket type: "Regular has 96 left across C3 to C5." */
export function leftToBunch(ticketName: string, n: number): string {
  if (n <= 0) return `Every ${ticketName} card is in a bunch.`;
  const cs = countersFor(ticketName);
  const where = cs.length > 1 ? ` across ${cs[0]} to ${cs[cs.length - 1]}` : cs.length ? ` at ${cs[0]}` : '';
  return `${ticketName} has ${n} left${where}.`;
}
