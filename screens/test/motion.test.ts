import { describe, it, expect } from 'vitest';
import { typeStep, stagger, confetti, pieceAt, isCalm, cycleOf, BRAND_COLOURS, LOOP_MS, walkingOn, searchRun } from '../src/motion.ts';
import { INITIAL_STAGE } from '@ams/stage-rules.ts';

describe('typing a line on', () => {
  it('types a short line at the reel\'s pace, a character every 40 ms', () => {
    expect(typeStep(10)).toBe(40);
  });
  it('types a long question faster, so the whole of it is up within 1.2 s', () => {
    expect(typeStep(300) * 300).toBeLessThanOrEqual(1200);
    expect(typeStep(300)).toBeGreaterThan(0);
  });
  it('copes with nothing to type', () => {
    expect(typeStep(0)).toBe(40);
  });
});

describe('a list arriving one by one', () => {
  it('starts each item a beat after the one before', () => {
    expect([0, 1, 2].map((i) => stagger(i, 500))).toEqual([500, 570, 640]);
  });
  it('never keeps the last of a long list waiting', () => {
    expect(stagger(40, 500)).toBe(1400);
  });
});

describe('confetti', () => {
  it('is the same burst every time for the same seed, so the wall and a recording agree', () => {
    expect(confetti(7, 20)).toEqual(confetti(7, 20));
    expect(confetti(7, 20)).not.toEqual(confetti(8, 20));
  });
  it('is the logo\'s four colours, as many pieces as asked', () => {
    const ps = confetti(3, 120);
    expect(ps).toHaveLength(120);
    expect(new Set(ps.map((p) => p.colour))).toEqual(new Set(BRAND_COLOURS));
  });
  it('bursts upward and outward, then falls', () => {
    const ps = confetti(1, 200);
    expect(ps.every((p) => p.vy < 0)).toBe(true);
    expect(ps.some((p) => p.vx < 0) && ps.some((p) => p.vx > 0)).toBe(true);
    const p = ps[0];
    expect(pieceAt(p, 0)).toMatchObject({ x: p.x, y: p.y });
    expect(pieceAt(p, 3).y).toBeGreaterThan(p.y);
  });
});

describe('calm', () => {
  it('is asked for in the link, or by the machine', () => {
    expect(isCalm('?calm=1', false)).toBe(true);
    expect(isCalm('?preview=1', true)).toBe(true);
    expect(isCalm('?preview=1', false)).toBe(false);
    expect(isCalm('?calm=0', false)).toBe(false);
  });
});

describe('the logo loop', () => {
  it('turns over on the same clock everywhere, so the wall and the ring loop together', () => {
    expect(cycleOf(LOOP_MS * 5 + 1)).toBe(5);
    expect(cycleOf(LOOP_MS * 6 - 1)).toBe(5);
    expect(cycleOf(LOOP_MS * 6)).toBe(6);
  });
});

describe('the speaker walk-on', () => {
  // Its own step of the talk (the organiser, 23 Oct): held while the stage is on it, until Slides or Go -- never on a timer.
  const onTalk = { ...INITIAL_STAGE, scene: 'talk' as const, slug: 'postgres', since: '2026-11-01T11:00:00.000Z' };
  it('shows while the stage is on the talk\'s walk-on step, however long', () => {
    expect(walkingOn({ ...onTalk, walkOn: true }, true)).toBe(true);
  });
  it('and not on its slides', () => {
    expect(walkingOn({ ...onTalk, walkOn: false }, true)).toBe(false);
    expect(walkingOn(onTalk, true)).toBe(false);
  });
  it('is only for a talk with a speaker to walk on, and never in a blackout', () => {
    expect(walkingOn({ ...onTalk, walkOn: true }, false)).toBe(false);
    expect(walkingOn({ ...onTalk, scene: 'countdown', walkOn: true }, true)).toBe(false);
    expect(walkingOn({ ...onTalk, walkOn: true, blackout: true }, true)).toBe(false);
  });
});

describe('a flap searching for its character', () => {
  it('spins through others of its kind, then lands on it', () => {
    const run = searchRun('7', 5, 1);
    expect(run).toHaveLength(6);
    expect(run[5]).toBe('7');
    expect(run.slice(0, 5).every((c) => /[0-9]/.test(c))).toBe(true);
    expect(searchRun('K', 4, 2).slice(0, 4).every((c) => /[A-Z]/.test(c))).toBe(true);
  });
  it('does not search for a colon or a space', () => {
    expect(searchRun(':', 5, 1)).toEqual([':']);
    expect(searchRun(' ', 5, 1)).toEqual([' ']);
  });
});
