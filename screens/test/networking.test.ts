import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Wall } from '../src/Wall.tsx';
import type { Feed } from '../src/feed.ts';
import { INITIAL_STAGE, slideWindow, type Board, type GameBoard, type ScreenSettings, type ScreenView } from '@ams/stage-rules.ts';

// The networking leaderboard on the wall (the game, 22 Oct): the top ten, the
// first two marked once the organiser closes it, and a board from before the
// game still drawn.
const names = ['Asha M.', 'Rahul I.', 'Neil B.', 'Zara T.', 'Ira K.', 'Dev S.', 'Kavya D.', 'Om P.', 'Riya S.', 'Sam J.'];
const game = (state: GameBoard['state']): GameBoard => ({ state, players: 412, swaps: 1530, points: 2210, leaders: names.map((name, i) => ({ place: i + 1, name, points: 30 - i * 2 })) });
const base: Board = { agenda: [], lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: 'https://cms.test/assets' };
const view: ScreenView = {
  stage: { ...INITIAL_STAGE, scene: 'networking', since: '2026-10-01T00:00:00Z' },
  version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '',
};
const settings: ScreenSettings = { id: 'wall', width: 3840, height: 1152, aspect: '16:9', seam_x: 0, slide: slideWindow(3840, 1152), slide_set: false, last_seen: null };
const draw = (board: Board) => renderToStaticMarkup(createElement(Wall, {
  feed: { view, board, online: true, offset: 0, refused: null, settled: true } as Feed, settings, armed: false, preview: true, copy: true, demo: false,
}));

describe('the networking leaderboard on the wall', () => {
  it('shows ten places with names and points while it runs', () => {
    const html = draw({ ...base, game: game('open') });
    for (const n of names) expect(html).toContain(n);
    expect(html).toContain('30');
    expect(html).not.toContain('Winner');
  });
  it('marks the first two once it closes', () => {
    const html = draw({ ...base, game: game('closed') });
    expect(html.match(/Winner/g)?.length).toBe(2);
  });
  it('draws a board from before the game', () => {
    expect(draw(base)).toContain('Nobody has scored yet');
  });
  it('has no band across the top', () => {
    expect(draw({ ...base, game: game('open') })).not.toContain('Hall 12A');
  });
});
