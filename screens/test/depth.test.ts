import { describe, it, expect } from 'vitest';
import { floaters } from '../src/parts/Depth.tsx';
import type { Box } from '../src/shapes.ts';

const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const W = 3840, H = 1280;
const keep: Box[] = [{ x: 102, y: 350, w: 1100, h: 384 }, { x: 1400, y: 51, w: 2338, h: 600 }, { x: 0, y: 1149, w: 3840, h: 131 }];

describe('the shapes in depth', () => {
  for (const quiet of [false, true]) {
    const list = floaters(W, H, 11, quiet, keep);
    it(`${quiet ? 'quiet: ' : ''}never touch each other, all their drift and turn included`, () => {
      expect(list.length).toBeGreaterThan(quiet ? 5 : 8);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) expect(hit(list[i].reach, list[j].reach)).toBe(false);
    });
    it(`${quiet ? 'quiet: ' : ''}never reach the content, nor off the screen`, () => {
      for (const f of list) {
        for (const k of keep) expect(hit(f.reach, k)).toBe(false);
        expect(f.reach.x).toBeGreaterThanOrEqual(0); expect(f.reach.y).toBeGreaterThanOrEqual(0);
        expect(f.reach.x + f.reach.w).toBeLessThanOrEqual(W); expect(f.reach.y + f.reach.h).toBeLessThanOrEqual(H);
        // The drift stays inside the reach that was kept clear.
        expect(Math.hypot(f.dx, f.dy)).toBeLessThanOrEqual(Math.max(f.w, f.h) * 0.1 + 1);
      }
    });
  }
  it('blur more, and fade more, the further they are', () => {
    const list = floaters(W, H, 11, false, []);
    const by = (layer: number) => list.find((f) => f.layer === layer)!;
    expect(by(0).blur).toBe(0);
    expect(by(2).blur).toBeGreaterThan(by(1).blur);
    expect(by(2).opacity).toBeLessThan(by(0).opacity);
    expect(by(2).h).toBeLessThan(by(0).h);
  });
  it('are the same on every screen for the same seed', () => {
    expect(floaters(W, H, 7, false, keep)).toEqual(floaters(W, H, 7, false, keep));
  });
});
