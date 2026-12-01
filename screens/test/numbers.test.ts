import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Wall } from '../src/Wall.tsx';
import type { Feed } from '../src/feed.ts';
import { INITIAL_STAGE, slideWindow, type Board, type GameBoard, type ScreenSettings, type ScreenView } from '@ams/stage-rules.ts';

// The networking game in numbers on the wall (the organiser, 23 Oct: the graph
// of who met whom was too heavy, "we can just show numbers"): the badge swaps,
// the players and the points, from the board the wall already has.
const game = (state: GameBoard['state'], swaps: number): GameBoard => ({ state, players: 1240, swaps, points: 15382, leaders: [] });
const base: Board = { agenda: [], lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: 'https://cms.test/assets' };
const view: ScreenView = {
  stage: { ...INITIAL_STAGE, scene: 'numbers', since: '2026-10-01T00:00:00Z' },
  version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '',
};
const settings: ScreenSettings = { id: 'wall', width: 3840, height: 1152, aspect: '16:9', seam_x: 0, slide: slideWindow(3840, 1152), slide_set: false, last_seen: null };
const draw = (board: Board) => renderToStaticMarkup(createElement(Wall, {
  feed: { view, board, online: true, offset: 0, refused: null, settled: true } as Feed, settings, armed: false, preview: true, copy: true, demo: false,
}));

describe('the networking game in numbers on the wall', () => {
  it('shows the badge swaps, the players and the points', () => {
    const html = draw({ ...base, game: game('open', 5032) });
    expect(html).toContain('5,032');
    expect(html).toContain('Badge swaps');
    expect(html).toContain('1,240');
    expect(html).toContain('Players');
    expect(html).toContain('15,382');
    expect(html).toContain('Points scored');
  });
  it('says when the game has closed', () => {
    expect(draw({ ...base, game: game('closed', 5032) })).toContain('The game has closed');
  });
  it('says nobody has swapped yet rather than a row of noughts', () => {
    const html = draw({ ...base, game: game('open', 0) });
    expect(html).toContain('Nobody has swapped badges yet');
    expect(html).not.toContain('Points scored');
  });
  it('shrinks the figures when one runs long, so none leaves its column', () => {
    // The size the swaps are drawn at: the same for all three figures.
    const size = (html: string) => Number(/font-size:(\d+)px;line-height:1;[^>]*>980</.exec(html)?.[1]);
    const short = size(draw({ ...base, game: { ...game('open', 980), points: 4210 } }));
    const long = size(draw({ ...base, game: { ...game('open', 980), points: 12345678 } }));
    expect(short).toBeGreaterThan(0);
    expect(draw({ ...base, game: { ...game('open', 980), points: 12345678 } })).toContain('1,23,45,678');
    expect(long).toBeLessThan(short);
  });
  it('draws a board from before the game', () => {
    expect(draw(base)).toContain('Nobody has swapped badges yet');
  });
});
