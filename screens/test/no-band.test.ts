import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Wall } from '../src/Wall.tsx';
import { TV } from '../src/TV.tsx';
import { Podium } from '../src/Podium.tsx';
import type { Feed } from '../src/feed.ts';
import { INITIAL_STAGE, slideWindow, type Board, type ScreenId, type ScreenSettings, type ScreenView } from '@ams/stage-rules.ts';

const board: Board = {
  agenda: [{ slug: 'keynote', title: 'Keynote', start_at: '2026-11-01T10:00:00+05:30', end_at: '2026-11-01T10:40:00+05:30', session_type: 'keynote' }],
  lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: 'https://cms.test/assets',
};
const view: ScreenView = {
  stage: { ...INITIAL_STAGE, scene: 'talk', slug: 'keynote', cue: 'talk:keynote', since: '2026-10-01T00:00:00Z' },
  version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '',
};
const feed: Feed = { view, board, online: true, offset: 0, refused: null, settled: true };
const settings = (id: ScreenId, width: number, height: number): ScreenSettings =>
  ({ id, width, height, aspect: '16:9', seam_x: 0, slide: slideWindow(width, height), slide_set: false, last_seen: null });

// The band's own marks: its words ("On stage · Hall 12A") and the colour fade only it has.
const banded = (html: string) => html.includes('Hall 12A') || html.includes('transition:background 600ms');

describe('no band across the top of any screen (the organiser, 22 Oct)', () => {
  it('not on the wall during a talk', () => {
    const html = renderToStaticMarkup(createElement(Wall, { feed, settings: settings('wall', 3840, 1152), armed: false, preview: true, copy: true, demo: false }));
    expect(html.length).toBeGreaterThan(0);
    expect(banded(html)).toBe(false);
  });
  it('not on the TVs', () => {
    const html = renderToStaticMarkup(createElement(TV, { feed, settings: settings('tv', 1920, 1080) }));
    expect(html.length).toBeGreaterThan(0);
    expect(banded(html)).toBe(false);
  });
  it('not on the podium', () => {
    const html = renderToStaticMarkup(createElement(Podium, { feed, settings: settings('podium', 1080, 1920) }));
    expect(html.length).toBeGreaterThan(0);
    expect(banded(html)).toBe(false);
  });
});
