import { describe, it, expect } from 'vitest';
import { deckUrl, slidesDrawn, slidesFor } from '../src/decks.ts';
import { INITIAL_STAGE, type Board, type ScreenView, type Stage } from '@ams/stage-rules.ts';

// The slide in the wall's window (the event-day design, Part 3).
const board: Board = {
  agenda: [{ slug: 'keynote', title: 'Keynote', start_at: '2026-11-01T05:00:00Z', end_at: '2026-11-01T05:40:00Z', session_type: 'keynote' }],
  lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: '',
  decks: { keynote: { pages: 3, v: '2026-10-31T10:00:00.000Z' }, other: { error: 'not shared with the link' } },
};
const at = (stage: Partial<Stage>): ScreenView =>
  ({ stage: { ...INITIAL_STAGE, ...stage }, version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '' });

describe('the deck a screen draws', () => {
  it('is asked for by its version, so a new one is never an old one kept', () => {
    expect(deckUrl('keynote', '2026-10-31T10:00:00.000Z')).toBe('/api/ams/decks/keynote.pdf?v=2026-10-31T10%3A00%3A00.000Z');
    expect(deckUrl('keynote', 'v1', 'http://127.0.0.1:4314')).toBe('http://127.0.0.1:4314/api/ams/decks/keynote.pdf?v=v1');
  });
  it('on a talk with a deck: this slide and the next', () => {
    expect(slidesFor(at({ scene: 'talk', slug: 'keynote', slide: 2 }), board)).toEqual({ slug: 'keynote', page: 2, pages: 3, next: 3, v: '2026-10-31T10:00:00.000Z' });
  });
  it('the last slide has no next', () => {
    expect(slidesFor(at({ scene: 'talk', slug: 'keynote', slide: 3 }), board)?.next).toBeNull();
  });
  it('nothing when the laptop is on, off a talk, or with no deck', () => {
    expect(slidesFor(at({ scene: 'talk', slug: 'keynote', laptop: true }), board)).toBeNull();
    expect(slidesFor(at({ scene: 'walkin' }), board)).toBeNull();
    expect(slidesFor(at({ scene: 'talk', slug: 'other' }), board)).toBeNull();
    expect(slidesFor(at({ scene: 'talk', slug: null, manual: { title: 'Lightning', speaker: 'Asha' } }), board)).toBeNull();
  });
});

describe('a deck this machine could not load', () => {
  const view = at({ scene: 'talk', slug: 'keynote', slide: 2 });
  const url = deckUrl('keynote', '2026-10-31T10:00:00.000Z');
  it('is drawn, with its address, while it loads', () => {
    expect(slidesDrawn(view, board, new Set())).toMatchObject({ page: 2, url });
  });
  it('leaves the window to the laptop, not black', () => {
    expect(slidesDrawn(view, board, new Set([url]))).toBeNull();
  });
  it('a new version is tried afresh', () => {
    expect(slidesDrawn(view, board, new Set([deckUrl('keynote', 'an-older-one')]))).not.toBeNull();
  });
});
