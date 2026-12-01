import { describe, it, expect } from 'vitest';
import { scatter, seeded, SHAPES, type Box } from '../src/shapes.ts';

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the DevFest shapes', () => {
  it('scatter the same way on every screen for the same seed', () => {
    expect(scatter(3840, 1280, 14, 128, [], 11)).toEqual(scatter(3840, 1280, 14, 128, [], 11));
    expect(scatter(3840, 1280, 14, 128, [], 11)).not.toEqual(scatter(3840, 1280, 14, 128, [], 12));
    expect(seeded(5)()).toBe(seeded(5)());
  });

  it('keep off the words, off each other, and on the screen', () => {
    const keep: Box[] = [{ x: 1000, y: 200, w: 1800, h: 700 }, { x: 0, y: 1150, w: 3840, h: 130 }];
    const placed = scatter(3840, 1280, 14, 128, keep, 11);
    expect(placed.length).toBeGreaterThan(6);
    for (const p of placed) {
      expect(keep.some((k) => overlaps(p, k))).toBe(false);
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x + p.w).toBeLessThanOrEqual(3840);
      expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y + p.h).toBeLessThanOrEqual(1280);
    }
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(overlaps(placed[i], placed[j])).toBe(false);
  });

  it('give up quietly when there is no room, rather than draw over the words', () => {
    expect(scatter(1920, 1080, 10, 100, [{ x: 0, y: 0, w: 1920, h: 1080 }], 3)).toEqual([]);
  });

  it('are each drawn at their own shape', () => {
    expect(SHAPES.length).toBe(14);
    expect(SHAPES.every((s) => s.ratio > 0 && Number.isFinite(s.ratio))).toBe(true);
  });
});
