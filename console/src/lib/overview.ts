// The overview's one line about bookings, as words.
//
// Pure, like nav.ts: a sentence that does arithmetic in front of an organiser
// is worth testing, and it cannot be while it lives inside a component.

export type BookingsLine = {
  /** Who is coming: bookings with the cancellations taken off. */
  booked: number;
  cancelled: number;
  /** "24 bookings in KonfHub less 2 cancelled." */
  sum: string;
  /** Whether everybody booked can be mailed; empty when that is not known. */
  reach: string;
  /** Somebody booked has no address. */
  gap: boolean;
};

export function bookingsLine(s: { on_board: number; cancelled: number; no_address?: number }): BookingsLine {
  const booked = s.on_board;
  const all = booked + s.cancelled;
  const n = (x: number) => x.toLocaleString('en-IN');

  const sum = all === 0 ? 'Bookings appear here the moment KonfHub sends them.'
    : s.cancelled === 0 ? `${n(all)} booking${all === 1 ? '' : 's'} in KonfHub, none cancelled.`
    : `${n(all)} booking${all === 1 ? '' : 's'} in KonfHub less ${n(s.cancelled)} cancelled.`;

  /*
   * Said only when it is known. The old card worked it out from a count of
   * every address held, cancelled bookings included, so a cancelled person
   * with an address could hide a booked one without.
   */
  const gap = (s.no_address ?? 0) > 0;
  const reach = booked === 0 || s.no_address === undefined ? ''
    : gap ? `${n(s.no_address)} ${s.no_address === 1 ? 'has' : 'have'} no email address and cannot be mailed.`
    : booked === 1 ? 'They have an email address, so they can be mailed.'
    : `All ${n(booked)} have an email address, so everyone can be mailed.`;

  return { booked, cancelled: s.cancelled, sum, reach, gap };
}
