import { describe, it, expect } from 'vitest';
import { fitSize } from '../src/fit.ts';

/** Text of n characters in a box w wide: lines * line height, roughly as a browser lays it out. */
const measureFor = (n: number, w: number) => (size: number) => Math.ceil((n * size * 0.55) / w) * size * 1.2;

describe('fit never goes under the floor', () => {
  it('takes the ceiling when it fits', () => {
    expect(fitSize(measureFor(20, 1800), 800, 50, 120)).toEqual({ size: 120, fits: true });
  });
  it('shrinks a 300-character question until it fits', () => {
    const r = fitSize(measureFor(300, 1798), 784, 50, 120);
    expect(r.fits).toBe(true);
    expect(r.size).toBeGreaterThanOrEqual(50);
    expect(r.size).toBeLessThan(120);
    expect(measureFor(300, 1798)(r.size)).toBeLessThanOrEqual(784);
  });
  it('stops at the floor and says it does not fit, rather than going smaller', () => {
    expect(fitSize(measureFor(3000, 400), 300, 50, 120)).toEqual({ size: 50, fits: false });
  });
});
