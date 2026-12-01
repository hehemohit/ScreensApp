import { describe, it, expect } from 'vitest';
import { ringFace, ROTATE_MS, PARTNER_MS, trainAlways } from '../src/ring.ts';
import { INITIAL_STAGE, type Board, type ScreenView, type Stage } from '@ams/stage-rules.ts';

const board: Board = {
  agenda: [
    { slug: 'keynote', title: 'Keynote', start_at: '2026-11-01T10:00:00+05:30', end_at: '2026-11-01T10:40:00+05:30', session_type: 'keynote' },
    { slug: 'postgres', title: 'Scaling Postgres', start_at: '2026-11-01T11:00:00+05:30', end_at: '2026-11-01T11:40:00+05:30', session_type: 'talk' },
  ],
  lineup: {},
  partners: [{ name: 'Big Co', logo: null, tier: 'platinum' }, { name: 'Small Co', logo: null, tier: 'community' }],
  on_board: 412, leaders: [{ place: 1, name: 'Neev B.' }, { place: 2, name: 'Ankit G.' }], stops_found: 1840,
  assets: 'https://cms.test/assets',
};
const at = (stage: Partial<Stage>, poll: ScreenView['poll'] = null): ScreenView =>
  ({ stage: { ...INITIAL_STAGE, ...stage }, version: 1, screens: {} as ScreenView['screens'], question: null, poll, now: '' });
/** A moment at the start of a rotation: six turns, two partners, so twelve slots to a full cycle. */
const T0 = ROTATE_MS * 12 * 1_000_000;
const withSpeaker: Board = { ...board, lineup: { keynote: { track: 'AI', speakers: [{ name: 'Priya Shah', role: 'Engineer', company: 'Google', photo: null }] } } };
const onKeynote = at({ scene: 'talk', slug: 'keynote' });
const rows = (f: ReturnType<typeof ringFace>) => { if (f.kind !== 'rows') throw new Error(f.kind); return f; };

describe('what the ring shows', () => {
  it('waits on the test card, goes black, and carries an announcement', () => {
    expect(ringFace(null, board, T0).kind).toBe('test');
    expect(ringFace(at({ scene: 'talk', blackout: true }), board, T0).kind).toBe('black');
    expect(ringFace(at({ scene: 'talk', announcement: 'Lunch is served' }), board, T0)).toEqual({ kind: 'announce', text: 'Lunch is served' });
    // A recorded announcement's words go round the ring as it plays, over a typed one (the sound desk, 23 Oct).
    const pa = { title: 'Lunch is served', started: new Date(T0).toISOString(), length: 44.8,
      parts: [{ at: 0, lang: '' as const, text: '' }, { at: 3.45, lang: 'en' as const, text: 'Lunch is now being served.' }, { at: 15.55, lang: 'gu' as const, text: 'બપોરનું ભોજન.' }] };
    expect(ringFace(at({ scene: 'talk', announcement: 'Typed', pa }), board, T0 + 20_000)).toEqual({ kind: 'announce', text: 'બપોરનું ભોજન.' });
    expect(ringFace(at({ scene: 'talk', pa }), board, T0 + 1_000)).toEqual({ kind: 'announce', text: 'Lunch is served' });
  });

  it('during a talk, the speaker\'s name and the partners (the event-day design, 18 Oct)', () => {
    const f = rows(ringFace(onKeynote, withSpeaker, T0));
    expect(f.top).toEqual({ label: 'NOW', text: 'Priya Shah', colour: '#116ec3' });
    expect(f.bottom.text).toBe('Big Co');
    expect(rows(ringFace(onKeynote, withSpeaker, T0 + PARTNER_MS)).bottom.text).toBe('Small Co');
    // A talk with no speaker on file says its title; no partners, the title below.
    expect(rows(ringFace(onKeynote, board, T0)).top.text).toBe('Keynote');
    expect(rows(ringFace(onKeynote, { ...withSpeaker, partners: [] }, T0)).bottom).toEqual({ label: 'TALK', text: 'Keynote', colour: '#116ec3' });
    // Held on talk-sponsors it is the same, whatever the wall says.
    expect(ringFace(at({ scene: 'talk', slug: 'keynote', ring: { mode: 'talk-sponsors', until: null } }), withSpeaker, T0)).toEqual(ringFace(onKeynote, withSpeaker, T0));
  });

  it('shows the logo across the panel when there is nothing else to say', () => {
    expect(ringFace(at({ scene: 'walkin' }), null, T0)).toEqual({ kind: 'logo' });
  });

  it('follows the wall into a countdown, the opener and the close', () => {
    const cd = ringFace(at({ scene: 'countdown', slug: 'postgres', target: '2026-11-01T11:00:00+05:30' }), board, T0);
    expect(cd).toEqual({ kind: 'countdown', target: Date.parse('2026-11-01T11:00:00+05:30'), title: 'Scaling Postgres', colour: '#3cad56' });
    expect(ringFace(at({ scene: 'opener' }), board, T0)).toEqual({ kind: 'logo' });
    expect(ringFace(at({ scene: 'close' }), board, T0)).toEqual({ kind: 'words', text: 'THANK YOU' });
    // The logo screensaver: the ring carries the logo too.
    expect(ringFace(at({ scene: 'logo' }), board, T0)).toEqual({ kind: 'logo' });
  });

  it('stays where the stage manager holds it, even through a countdown', () => {
    const held = ringFace(at({ scene: 'countdown', target: '2026-11-01T11:00:00+05:30', ring: { mode: 'leaderboard', until: null } }), board, T0);
    expect(rows(held).top.label).toBe('HIDDEN STOPS');
  });

  it('holds a poll\'s result, then lets it go', () => {
    const poll = { id: 1, question: 'Tabs or spaces?', options: ['Tabs', 'Spaces'], state: 'shown' as const, totals: [1, 3], votes: 4 };
    const until = new Date(T0 + 60_000).toISOString();
    const held = rows(ringFace(at({ scene: 'talk', slug: 'keynote', ring: { mode: 'poll', until } }, poll), board, T0));
    expect(held.top).toEqual({ label: 'POLL', text: 'Tabs or spaces?', colour: '#ff8d28' });
    expect(held.bottom.text).toBe('Tabs 25%   Spaces 75%');
    expect(rows(ringFace(at({ scene: 'talk', slug: 'keynote', ring: { mode: 'poll', until } }, poll), board, T0 + 120_000)).top.label).toBe('NOW');
  });
});

describe('a part of the day\'s rotation (the event-day design, 18 Oct)', () => {
  const morning = at({ scene: 'countdown', loop: ['countdown', 'walkin', 'ambient', 'sponsors', 'community'], target: '2026-11-01T10:00:00+05:30', ring: { mode: 'sponsors-countdown', until: null } });
  it('turns between the partners and the countdown', () => {
    const a = ringFace(morning, board, T0), b = ringFace(morning, board, T0 + ROTATE_MS);
    expect([a.kind, b.kind].sort()).toEqual(['countdown', 'rows']);
    const cd = a.kind === 'countdown' ? a : b;
    expect(cd).toMatchObject({ kind: 'countdown', target: Date.parse('2026-11-01T10:00:00+05:30') });
  });
  it('counts down alone when there are no partners yet', () => {
    expect(ringFace(morning, { ...board, partners: [] }, T0).kind).toBe('countdown');
    expect(ringFace(morning, { ...board, partners: [] }, T0 + ROTATE_MS).kind).toBe('countdown');
  });
  it('keeps the countdown on the part\'s time while the wall loops past it', () => {
    const later = at({ ...morning.stage, scene: 'walkin' });
    const f = [ringFace(later, board, T0), ringFace(later, board, T0 + ROTATE_MS)].find((x) => x.kind === 'countdown');
    expect(f).toMatchObject({ target: Date.parse('2026-11-01T10:00:00+05:30') });
  });
  it('runs the DevFest Express whenever the scenery is up', () => {
    expect(trainAlways(true)).toBe(true);
    expect(trainAlways(false)).toBe(false);
  });
});

describe('a part\'s countdown names what starts at its time (final review, 18 Oct)', () => {
  it('the morning, on the countdown, names the session starting at ten', () => {
    const morning = at({ scene: 'countdown', slug: null, loop: ['countdown', 'walkin'], target: '2026-11-01T10:00:00+05:30', ring: { mode: 'sponsors-countdown', until: null } });
    const faces = [ringFace(morning, board, T0), ringFace(morning, board, T0 + ROTATE_MS)];
    expect(faces.find((f) => f.kind === 'countdown')).toMatchObject({ title: 'Keynote' });
  });
});

describe('the networking leaderboard on the ring and the TVs (the game, 22 Oct)', () => {
  const game = { state: 'open' as const, players: 9, swaps: 14, points: 51, leaders: [1, 2, 3, 4, 5, 6].map((p) => ({ place: p, name: ['Asha M.', 'Rahul I.', 'Neil B.', 'Zara T.', 'Ira K.', 'Dev S.'][p - 1], points: 12 - p })) };
  const held = (screen: 'ring' | 'tv') => at({ scene: 'break', ...(screen === 'ring' ? { ring: { mode: 'networking', until: null } } : { tv: { mode: 'networking', until: null } }) });
  it('held on networking, the top five', () => {
    for (const screen of ['ring', 'tv'] as const) {
      const f = rows(ringFace(held(screen), { ...board, game }, T0, screen));
      expect(f.top.label).toBe('NETWORKING');
      expect(f.bottom.text).toBe('1 Asha M.   2 Rahul I.   3 Neil B.   4 Zara T.   5 Ira K.');
    }
  });
  it('with no game on the board, says nobody has scored yet', () => {
    expect(rows(ringFace(held('ring'), board, T0)).bottom.text).toBe('Nobody has scored yet');
    expect(rows(ringFace(held('ring'), { ...board, game: { state: 'open', players: 0, swaps: 0, points: 0, leaders: [] } }, T0)).bottom.text).toBe('Nobody has scored yet');
  });
  it('once closed, the winners', () => {
    const f = rows(ringFace(held('ring'), { ...board, game: { ...game, state: 'closed' } }, T0));
    expect(f.top.text).toBe('The winners');
    expect(f.bottom.text).toBe('1 Asha M.   2 Rahul I.');
  });
});
