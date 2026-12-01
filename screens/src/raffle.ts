// The raffle on the wall (the event-day design, Part 4). The paper ticket
// pulled from the bin decides; this is the show that brings its number in
// first. Pure, so the field and the finish are tested, and a wall reloaded
// mid-race draws the same field again.

/** How long the race runs, from the press. */
export const RACE_MS = 9000;
/** How many trains race. */
export const LANES = 6;

/** A small seeded generator (mulberry32): the same number always gives the same field. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The numbers on the trains: the drawn one once, at `winner`, and made-up others from 1 to `max`. */
export function raffleRunners(number: number, max: number, lanes = LANES): { numbers: number[]; winner: number } {
  const n = Math.max(1, Math.min(lanes, max));
  const rand = seeded(number * 7919 + max);
  const others: number[] = [];
  if (max - 1 <= n * 4) {
    // A small raffle: take the others in a shuffled order rather than hunt for unused ones.
    const pool = Array.from({ length: max }, (_, i) => i + 1).filter((x) => x !== number);
    while (others.length < n - 1 && pool.length) others.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  } else {
    while (others.length < n - 1) {
      const x = 1 + Math.floor(rand() * max);
      if (x !== number && !others.includes(x)) others.push(x);
    }
  }
  const winner = Math.floor(rand() * n);
  const numbers = [...others.slice(0, winner), number, ...others.slice(winner)];
  return { numbers, winner };
}

/**
 * How far along a lane is, 0 to 1, at `t` (0 to 1 of the race). The others
 * start quick and tire short of the line; the winner starts slow and comes
 * through at the end -- so the lead changes, and only the drawn number arrives.
 */
export function laneAt(i: number, winner: number, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  if (i === winner) return x === 1 ? 1 : Math.pow(x, 1.6);
  const reach = 0.86 + 0.1 * (((i * 37) % 10) / 10);
  return reach * (1 - Math.pow(1 - x, 1.4));
}
