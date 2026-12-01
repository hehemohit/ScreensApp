import { describe, it, expect } from 'vitest';
import { talkCard, nextAfter, sessionsOf, photoUrl, initials, breakNext, sceneKey, countdownSlug } from '../src/plan.ts';
import type { Board } from '@ams/stage-rules.ts';

const board: Board = {
  agenda: [
    { slug: 'postgres', title: 'Scaling Postgres', start_at: '2026-11-01T11:00:00+05:30', end_at: '2026-11-01T11:40:00+05:30', session_type: 'talk' },
    { slug: 'keynote', title: 'Keynote', start_at: '2026-11-01T10:00:00+05:30', end_at: '2026-11-01T10:40:00+05:30', session_type: 'keynote' },
  ],
  lineup: { postgres: { track: 'CLOUD', speakers: [{ name: 'Asha Rao', role: 'Engineer', company: 'Demo Co', photo: 'abc' }] } },
  partners: [], on_board: 0, leaders: [], stops_found: 0, assets: 'https://cms.test/assets',
};

describe('the talk on the wall', () => {
  it('comes from the agenda and the line-up, in the day\'s order', () => {
    expect(sessionsOf(board).map((s) => s.slug)).toEqual(['keynote', 'postgres']);
    const t = talkCard('postgres', board, null)!;
    expect(t.title).toBe('Scaling Postgres');
    expect(t.line).toBe('CLOUD');
    expect(t.speakers[0].name).toBe('Asha Rao');
    expect(t.colour).toBe('#3cad56');
  });
  it('is the general line when the line-up has nothing for it', () => {
    expect(talkCard('keynote', board, null)!.line).toBe('GENERAL');
  });
  it('is the typed talk when there is one', () => {
    const t = talkCard(null, board, { title: 'Lightning talks', speaker: 'Various' })!;
    expect(t.title).toBe('Lightning talks');
    expect(t.speakers[0].name).toBe('Various');
  });
  it('is nothing for a slug the board does not know', () => {
    expect(talkCard('gone', board, null)).toBeNull();
  });
});

describe('what is next', () => {
  it('follows the session on the wall, not the clock', () => {
    expect(nextAfter('keynote', board, Date.parse('2026-11-01T12:00:00+05:30'))?.slug).toBe('postgres');
  });
  it('falls back to the clock with no session', () => {
    expect(nextAfter(null, board, Date.parse('2026-11-01T10:30:00+05:30'))?.slug).toBe('postgres');
    expect(nextAfter(null, board, Date.parse('2026-11-01T18:00:00+05:30'))).toBeNull();
  });
});

describe('photos and initials', () => {
  it('asks Directus for a square of the right size', () => {
    expect(photoUrl(board, 'abc', 600)).toBe('https://cms.test/assets/abc?width=600&height=600&fit=cover&format=webp');
    expect(photoUrl(board, null, 600)).toBeNull();
  });
  it('makes initials of a name', () => {
    expect(initials('Asha Rao Menon')).toBe('AR');
  });
});
import { bars } from '../src/plan.ts';

describe('the poll\'s bars', () => {
  it('are whole percentages that add to a hundred', () => {
    const r = bars([1, 1, 1]);
    expect(r.pct.reduce((a, b) => a + b, 0)).toBe(100);
    expect(r.pct).toEqual([34, 33, 33]);
  });
  it('light the leader, or every answer tied for it', () => {
    expect(bars([3, 1]).leaders).toEqual([0]);
    expect(bars([2, 2, 1]).leaders).toEqual([0, 1]);
  });
  it('are empty, with nobody leading, before anybody votes', () => {
    expect(bars([0, 0])).toEqual({ pct: [0, 0], leaders: [] });
  });
});

import { cellFor } from '../src/plan.ts';

describe('a row of flaps fits where it is drawn', () => {
  it('keeps the size asked for when it fits', () => {
    expect(cellFor(5, 3000, 384)).toBe(384);
  });
  it('shrinks so a long countdown never runs off the panel', () => {
    // 403:50:12 on a ring panel: nine cells in about 920 pixels.
    const c = cellFor(9, 920, 183);
    expect(c * 9 * 0.78).toBeLessThanOrEqual(920);
    expect(c).toBeGreaterThan(100);
  });
});
import { upcoming, byTier } from '../src/plan.ts';

describe('the walk-in board and the partners wall', () => {
  it('lists what has not finished yet, earliest first, up to the board\'s rows', () => {
    expect(upcoming(board, Date.parse('2026-11-01T10:50:00+05:30'), 5).map((s) => s.slug)).toEqual(['postgres']);
    expect(upcoming(board, Date.parse('2026-11-01T09:00:00+05:30'), 1).map((s) => s.slug)).toEqual(['keynote']);
  });
  it('groups partners by tier, the biggest first, and drops an empty tier', () => {
    const g = byTier([{ name: 'C', logo: null, tier: 'community' }, { name: 'P', logo: null, tier: 'platinum' }, { name: 'X', logo: null, tier: 'unheard-of' }]);
    expect(g.map((t) => t.tier)).toEqual(['platinum', 'community']);
    expect(g[1].partners.map((p) => p.name)).toEqual(['C', 'X']);
  });
});

import { textOn } from '../src/plan.ts';

describe('a line colour as text on the white wall', () => {
  it('is the site\'s deeper ink of it, as the site does on its light pages', () => {
    expect(textOn('#116ec3')).toBe('#116ec3');
    expect(textOn('#3cad56')).toBe('#24713b');
    expect(textOn('#e94335')).toBe('#c53030');
    expect(textOn('#ff8d28')).toBe('#ad4e00');
  });
  it('leaves a colour it does not know as it is', () => {
    expect(textOn('#123456')).toBe('#123456');
  });
});

describe('a break counts to one time, and says that time (the event-day design, 18 Oct)', () => {
  const day = {
    agenda: [
      { slug: 'lunch', title: 'Lunch', start_at: '2026-11-01T12:50:00+05:30', end_at: '2026-11-01T14:20:00+05:30', session_type: 'break' },
      { slug: 'wit', title: 'Women in Tech panel', start_at: '2026-11-01T14:00:00+05:30', end_at: '2026-11-01T14:40:00+05:30', session_type: 'talk' },
      { slug: 'jam', title: 'Jamming session', start_at: '2026-11-01T14:20:00+05:30', end_at: '2026-11-01T14:40:00+05:30', session_type: 'talk' },
    ],
    lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: '',
  };
  const one = Date.parse('2026-11-01T13:00:00+05:30');
  it('lunch counting to 14:20 says 14:20 and the jamming, not the panel at 14:00', () => {
    const n = breakNext({ slug: null, target: '2026-11-01T14:20:00+05:30' }, day, one);
    expect(n).toEqual({ at: Date.parse('2026-11-01T14:20:00+05:30'), title: 'Jamming session', slug: 'jam' });
  });
  it('a break with no time of its own counts to the next session', () => {
    expect(breakNext({ slug: 'lunch', target: null }, day, one)).toEqual({ at: Date.parse('2026-11-01T14:00:00+05:30'), title: 'Women in Tech panel', slug: 'wit' });
  });
  it('a time nothing starts at still counts, with no title', () => {
    expect(breakNext({ slug: null, target: '2026-11-01T15:00:00+05:30' }, day, one)).toEqual({ at: Date.parse('2026-11-01T15:00:00+05:30'), title: '', slug: null });
  });
});

describe('a scene is new when it should play again (final review, 18 Oct)', () => {
  const base = { cue: null, slug: null, since: '2026-11-01T17:10:00.000Z' };
  it('a second raffle press races again', () => {
    expect(sceneKey(base, 'raffle')).not.toBe(sceneKey({ ...base, since: '2026-11-01T17:11:00.000Z' }, 'raffle'));
  });
  it('a loop\'s turn is a new scene, and the same scene is not', () => {
    expect(sceneKey(base, 'walkin')).not.toBe(sceneKey(base, 'ambient'));
    expect(sceneKey(base, 'talk')).toBe(sceneKey({ ...base, since: 'later' }, 'talk'));
  });
});

// The review (21 Oct): the countdown turn of a break's loop counts to the next session, not to the break itself.
describe('what a countdown counts to', () => {
  it('a countdown cue: its own session', () => {
    expect(countdownSlug({ scene: 'countdown', slug: 'postgres', target: null }, null, 0)).toBe('postgres');
  });
  it('a break\'s loop on its countdown turn: the next departure, not the break', () => {
    const board = { agenda: [
      { slug: 'lunch', title: 'Lunch', start_at: '2026-11-01T13:00:00+05:30', end_at: '2026-11-01T14:20:00+05:30', session_type: 'break' },
      { slug: 'ondevice', title: 'Shipping on-device models', start_at: '2026-11-01T14:20:00+05:30', end_at: '2026-11-01T15:00:00+05:30', session_type: 'talk' },
    ], lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: '' } as any;
    expect(countdownSlug({ scene: 'break', slug: 'lunch', target: '2026-11-01T14:20:00+05:30' }, board, Date.parse('2026-11-01T13:10:00+05:30'))).toBe('ondevice');
  });
});
