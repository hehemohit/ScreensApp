import { describe, it, expect } from 'vitest';
import { bandFor, BAND_COLOUR } from '../src/band.ts';
import { INITIAL_STAGE, type Board, type Stage } from '@ams/stage-rules.ts';

// Claude Design, 21 Oct: every screen is a station sign, its top band the part
// of the day in its colour -- morning blue, on stage ink, breaks and the Green
// Flag green, shared moments red, close yellow -- with a mono kicker.
const board: Board = {
  agenda: [
    { slug: 'keynote', title: 'Opening keynote', start_at: '2026-11-01T10:05:00+05:30', end_at: '2026-11-01T11:00:00+05:30', session_type: 'keynote' },
    { slug: 'lunch', title: 'Lunch', start_at: '2026-11-01T13:00:00+05:30', end_at: '2026-11-01T14:20:00+05:30', session_type: 'break' },
  ],
  lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: '',
};
const nine = Date.parse('2026-11-01T09:12:00+05:30');
const at = (s: Partial<Stage>) => ({ ...INITIAL_STAGE, ...s }) as Stage;

describe('the platform band', () => {
  it('the morning is blue, boarding now', () => {
    const b = bandFor(at({ cue: 'walkin', scene: 'countdown' }), 'walkin', board, nine);
    expect([b?.tone, b?.kicker, b?.right]).toEqual(['morning', 'Boarding now · Hall 12A', '09:12']);
  });
  it('the morning\'s partners count to the first talk', () => {
    const b = bandFor(at({ cue: 'walkin', scene: 'countdown' }), 'sponsors', board, nine);
    expect([b?.tone, b?.kicker, b?.right]).toEqual(['morning', 'Our partners', 'First talk 10:05 · 53 min']);
  });
  it('on stage is ink', () => {
    expect(bandFor(at({ cue: 'talk:keynote', scene: 'talk', slug: 'keynote' }), 'talk', board, nine)).toMatchObject({ tone: 'stage', kicker: 'On stage · Hall 12A' });
  });
  it('a break is green, by its name', () => {
    expect(bandFor(at({ cue: 'break:lunch', scene: 'break', slug: 'lunch', loop: ['break', 'sponsors'] }), 'sponsors', board, nine)).toMatchObject({ tone: 'break', kicker: 'Lunch · our partners' });
  });
  it('the shared moments are red; the Green Flag green; the close yellow', () => {
    expect(bandFor(at({ scene: 'raffle' }), 'raffle', board, nine)).toMatchObject({ tone: 'shared', kicker: 'Raffle race · keep your ticket out' });
    expect(bandFor(at({ scene: 'flag', flag: 'JHANDI' }), 'flag', board, nine)).toMatchObject({ tone: 'break', kicker: 'Hidden Stops · the Green Flag', right: 'Stop 22' });
    expect(bandFor(at({ cue: 'close', scene: 'close' }), 'close', board, nine)).toMatchObject({ tone: 'close', kicker: 'That’s the line for today' });
  });
  it('no band on the test card or in a blackout', () => {
    expect(bandFor(at({ scene: 'test' }), 'test', board, nine)).toBeNull();
    expect(bandFor(at({ blackout: true, scene: 'talk' }), 'talk', board, nine)).toBeNull();
  });
  it('a colour for each part, ink text on the yellow', () => {
    expect(BAND_COLOUR.morning).toEqual({ bg: '#1b62c4', fg: '#ffffff' });
    expect(BAND_COLOUR.close.fg).toBe('#1c1c1c');
  });
});
