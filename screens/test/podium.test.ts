import { describe, it, expect } from 'vitest';
import { podiumFace } from '../src/podium.ts';
import { INITIAL_STAGE, type Board, type ScreenView, type Stage } from '@ams/stage-rules.ts';

// The podium: a portrait screen on the lectern, facing the hall (the
// event-day design, 18 Oct) -- the speaker's name and the talk's title during
// a talk, otherwise the logo and the countdown. Never the partners.
const board: Board = {
  agenda: [{ slug: 'keynote', title: 'Shipping AI to a billion people', start_at: '2026-11-01T10:30:00+05:30', end_at: '2026-11-01T11:05:00+05:30', session_type: 'keynote' }],
  lineup: { keynote: { track: 'AI', speakers: [{ name: 'Priya Shah', role: 'Engineer', company: 'Google', photo: null }] } },
  partners: [{ name: 'Big Co', logo: null, tier: 'platinum' }],
  on_board: 0, leaders: [], stops_found: 0, assets: '',
};
const at = (stage: Partial<Stage>): ScreenView =>
  ({ stage: { ...INITIAL_STAGE, ...stage }, version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '' });
const NOW = Date.parse('2026-11-01T09:00:00+05:30');

describe('the podium', () => {
  it('names the speaker and the talk during a talk', () => {
    expect(podiumFace(at({ scene: 'talk', slug: 'keynote' }), board, NOW)).toEqual({ kind: 'speaker', name: 'Priya Shah', title: 'Shipping AI to a billion people' });
  });
  it('a talk typed by hand on the Stage screen shows what was typed', () => {
    expect(podiumFace(at({ scene: 'talk', slug: null, manual: { title: 'Lightning talk', speaker: 'Asha Rao' } }), board, NOW))
      .toEqual({ kind: 'speaker', name: 'Asha Rao', title: 'Lightning talk' });
  });
  it('shows the logo and counts down in the morning', () => {
    const morning = at({ scene: 'countdown', loop: ['countdown', 'walkin', 'ambient', 'sponsors', 'community'], since: new Date(NOW).toISOString(), target: '2026-11-01T10:00:00+05:30' });
    expect(podiumFace(morning, board, NOW)).toMatchObject({ kind: 'logo', until: Date.parse('2026-11-01T10:00:00+05:30') });
  });
  it('shows the logo alone when nothing is counted to', () => {
    expect(podiumFace(at({ scene: 'ambient' }), board, NOW)).toMatchObject({ kind: 'logo', until: null });
  });
  it('never shows the partners, even when the wall does', () => {
    expect(podiumFace(at({ scene: 'sponsors' }), board, NOW).kind).toBe('logo');
    expect(podiumFace(at({ scene: 'community' }), board, NOW).kind).toBe('logo');
  });
  it('stops counting once the time has passed', () => {
    expect(podiumFace(at({ scene: 'countdown', target: '2026-11-01T08:00:00+05:30' }), board, NOW)).toMatchObject({ kind: 'logo', until: null });
  });
  it('goes black and waits on the test card with the others', () => {
    expect(podiumFace(at({ scene: 'talk', slug: 'keynote', blackout: true }), board, NOW).kind).toBe('black');
    expect(podiumFace(at({ scene: 'test' }), board, NOW).kind).toBe('test');
    expect(podiumFace(null, board, NOW).kind).toBe('test');
  });
});

// Claude Design, 21 Oct: under the countdown, what it counts to; at a break, only when it ends.
describe('the podium says what it counts to', () => {
  it('the first talk, in the morning', () => {
    const morning = at({ cue: 'walkin', scene: 'countdown', loop: ['countdown', 'walkin'], since: new Date(NOW).toISOString(), target: '2026-11-01T10:30:00+05:30' });
    expect(podiumFace(morning, board, NOW)).toMatchObject({ kind: 'logo', line: 'First talk 10:30', digits: true });
  });
  it('at a break, back at its end, without the digits', () => {
    const b2: Board = { ...board, agenda: [...board.agenda, { slug: 'lunch', title: 'Lunch', start_at: '2026-11-01T13:00:00+05:30', end_at: '2026-11-01T14:20:00+05:30', session_type: 'break' }] };
    const lunch = at({ cue: 'break:lunch', scene: 'break', slug: 'lunch', loop: ['break', 'sponsors'], since: new Date(NOW).toISOString(), target: '2026-11-01T14:20:00+05:30' });
    expect(podiumFace(lunch, b2, NOW)).toMatchObject({ kind: 'logo', line: 'Lunch · back at 14:20', digits: false });
  });
});
