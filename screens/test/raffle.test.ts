import { describe, it, expect } from 'vitest';
import { raffleRunners, laneAt, LANES, RACE_MS } from '../src/raffle.ts';

// The raffle on the wall (the event-day design, Part 4): the paper ticket's
// number decides; the race is a show that brings that number in first.
describe('the raffle race is a show for a number already drawn', () => {
  it('runs the drawn number once among made-up ones', () => {
    const r = raffleRunners(482, 1200);
    expect(r.numbers).toHaveLength(LANES);
    expect(r.numbers.filter((n) => n === 482)).toHaveLength(1);
    expect(r.numbers[r.winner]).toBe(482);
    expect(new Set(r.numbers).size).toBe(LANES);
    expect(r.numbers.every((n) => n >= 1 && n <= 1200)).toBe(true);
  });
  it('draws the same field after a reload', () => expect(raffleRunners(482, 1200)).toEqual(raffleRunners(482, 1200)));
  it('fits a small raffle', () => expect([...raffleRunners(2, 3).numbers].sort()).toEqual([1, 2, 3]));
  it('lets the winner in first, and only at the end', () => {
    const { winner } = raffleRunners(482, 1200);
    for (let i = 0; i < LANES; i++) for (const t of [0.2, 0.5, 0.8, 0.95]) expect(laneAt(i, winner, t)).toBeLessThan(1);
    expect(laneAt(winner, winner, 1)).toBe(1);
    for (let i = 0; i < LANES; i++) if (i !== winner) expect(laneAt(i, winner, 1)).toBeLessThan(1);
  });
  it('lets somebody else lead for a while, or it is no race', () => {
    const { winner } = raffleRunners(482, 1200);
    const leaderAt = (t: number) => [...Array(LANES).keys()].reduce((a, b) => (laneAt(b, winner, t) > laneAt(a, winner, t) ? b : a), 0);
    expect([0.3, 0.5, 0.7].some((t) => leaderAt(t) !== winner)).toBe(true);
  });
  it('takes about nine seconds', () => expect(RACE_MS).toBe(9000));
});
