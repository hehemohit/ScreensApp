import { describe, it, expect } from 'vitest';
import { ringFace } from '../src/ring.ts';
import { whole } from '../src/feed.ts';
import { railLayout, tileFor, EXPRESS_RATIO } from '../src/parts/Rail.tsx';
import { INITIAL_STAGE, type Board, type ScreenView, type Stage } from '@ams/stage-rules.ts';

const board: Board = {
  agenda: [{ slug: 'keynote', title: 'Keynote', start_at: '2026-11-01T10:00:00+05:30', end_at: '2026-11-01T10:40:00+05:30', session_type: 'keynote' }],
  lineup: {}, partners: [{ name: 'Big Co', logo: null, tier: 'platinum' }],
  on_board: 412, leaders: [{ place: 1, name: 'Neev B.' }], stops_found: 1840, assets: 'https://cms.test/assets',
};
const at = (stage: Partial<Stage>): ScreenView =>
  ({ stage: { ...INITIAL_STAGE, ...stage }, version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '' });
const NOW = Date.parse('2026-11-01T10:10:00+05:30');

describe('the LED TVs', () => {
  it('follow a hold of their own, not the ring\'s', () => {
    const v = at({ scene: 'talk', slug: 'keynote', ring: { mode: 'leaderboard', until: null }, tv: { mode: 'sponsors', until: null } });
    const ring = ringFace(v, board, NOW), tv = ringFace(v, board, NOW, 'tv');
    expect(ring.kind === 'rows' && ring.top.label).toBe('HIDDEN STOPS');
    expect(tv.kind === 'rows' && tv.top.label).toBe('OUR PARTNERS');
  });

  it('go back to their own rotation when their hold runs out', () => {
    const v = at({ scene: 'talk', slug: 'keynote', tv: { mode: 'leaderboard', until: new Date(NOW - 1).toISOString() } });
    const tv = ringFace(v, board, NOW, 'tv');
    expect(tv.kind === 'rows' && tv.top.label).toBe('NOW');
  });
});

describe('a view from before the TVs', () => {
  it('is made whole, so no screen reads a field that is not there', () => {
    const old = { ...at({ scene: 'talk' }), stage: { ...at({ scene: 'talk' }).stage, tv: undefined, scenery: undefined } } as unknown as ScreenView;
    const v = whole(old)!;
    expect(v.stage.tv).toEqual({ mode: 'auto', until: null });
    expect(v.stage.scenery).toEqual({ ring: true, tv: true });
    expect(v.stage.scene).toBe('talk');
    expect(whole(null)).toBeNull();
  });
});

describe('the rail scenery', () => {
  it('fills its band exactly, the train as tall as the rails to the contact wire', () => {
    for (const band of [133, 216, 400]) {
      const g = railLayout(band);
      expect(g.wiresH + g.trackH).toBeCloseTo(band, 6);
      // The pantographs meet the wire 66 units down a 300.77 drawing.
      expect((g.wiresH - g.trainH) / g.wiresH).toBeCloseTo(66 / 300.77, 6);
      expect(g.trainW / g.trainH).toBeCloseTo(EXPRESS_RATIO, 6);
    }
  });

  it('tiles a whole number of times round the ring, so its ends meet with no seam', () => {
    for (const [W, natural] of [[4352, 1612], [1920, 1612], [4352, 500], [300, 1612]]) {
      const t = tileFor(W, natural);
      expect(Number.isInteger(Math.round((W / t) * 1e9) / 1e9)).toBe(true);
      expect(t).toBeLessThanOrEqual(W);
    }
  });
});

import { revealRadius, REVEAL_MS, REVEAL_SOFTNESS, REVEALED } from '../src/parts/Reveal.tsx';

describe('a scene decrypting in', () => {
  it('opens from nothing at the middle to past every corner', () => {
    const corner = Math.hypot(3840, 1280) / 2;
    expect(revealRadius(0, 3840, 1280)).toBe(1);
    expect(revealRadius(REVEAL_MS / 2, 3840, 1280)).toBeGreaterThan(corner / 2);
    // Its clear inside, not just its soft edge, past every corner: no edge left in code.
    expect(revealRadius(REVEAL_MS, 3840, 1280) * (1 - REVEAL_SOFTNESS)).toBeGreaterThan(corner);
    expect(revealRadius(REVEAL_MS * 3, 3840, 1280)).toBe(revealRadius(REVEAL_MS, 3840, 1280));
  });
});

describe('which scenes decrypt in', () => {
  it('the opener and the placeholders; the rest wipe', () => {
    expect([...REVEALED].sort()).toEqual(['ambient', 'logo', 'opener']);
    for (const s of ['talk', 'walkin', 'break', 'sponsors', 'close', 'countdown']) expect(REVEALED.has(s)).toBe(false);
  });
});

import { lineLayout } from '../src/parts/MetroLine.tsx';
import { slideWindow } from '@ams/stage-rules.ts';

describe('the day as a railway along the foot of the wall', () => {
  // The wall's geometry as Wall.tsx makes it: 3840 x 1280, the slides at their place, its pad and floor.
  const g = { W: 3840, H: 1280, S: slideWindow(3840, 1280), pad: 51, floor: 50 } as Parameters<typeof lineLayout>[0];
  it('runs from the name board to the edge, under the slide window, the train on the rail at its stop', () => {
    const L = lineLayout(g, 4);
    expect(L.x0).toBeGreaterThan(g.pad * 2);
    expect(L.x1).toBeLessThanOrEqual(g.W);
    expect(L.foot - L.band).toBeGreaterThanOrEqual(g.S.y + g.S.h);
    expect(L.foot).toBeLessThanOrEqual(g.H);
    // The nose at the stop, and never back past the line's start.
    expect(L.park(2) + L.trainW).toBeCloseTo(L.stopX(2), 6);
    expect(L.park(0)).toBe(L.x0);
    // Its wheels on the rail.
    expect(L.railY).toBeGreaterThan(L.foot - L.band);
  });
});

describe('the TVs on a part of the day (the event-day design, 18 Oct)', () => {
  it('turn between the partners and the countdown, like the ring', async () => {
    const { ringFace: face, ROTATE_MS: R } = await import('../src/ring.ts');
    const { INITIAL_STAGE: I } = await import('@ams/stage-rules.ts');
    const v = { stage: { ...I, scene: 'break' as const, target: '2026-11-01T14:20:00+05:30', tv: { mode: 'sponsors-countdown' as const, until: null } }, version: 1, screens: {} as any, question: null, poll: null, now: '' };
    const b = { agenda: [], lineup: {}, partners: [{ name: 'Big Co', logo: null, tier: 'platinum' }], on_board: 0, leaders: [], stops_found: 0, assets: '' };
    const T = R * 1_000_000;
    expect([face(v as any, b as any, T, 'tv').kind, face(v as any, b as any, T + R, 'tv').kind].sort()).toEqual(['countdown', 'rows']);
  });
});
