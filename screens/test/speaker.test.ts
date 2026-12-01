import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { framed, talkClock, timeUp } from '../src/plan.ts';
import { Speaker } from '../src/Speaker.tsx';
import type { Feed } from '../src/feed.ts';
import { INITIAL_STAGE, noteTone, slideWindow, type Board, type ScreenSettings, type ScreenView } from '@ams/stage-rules.ts';

const board: Board = {
  agenda: [{ slug: 'postgres', title: 'Scaling Postgres', start_at: '2026-11-01T11:00:00+05:30', end_at: '2026-11-01T11:40:00+05:30', session_type: 'talk' }],
  lineup: {}, partners: [], on_board: 0, leaders: [], stops_found: 0, assets: '',
};
const end = Date.parse('2026-11-01T11:40:00+05:30');
const onTalk = { ...INITIAL_STAGE, scene: 'talk' as const, slug: 'postgres', since: '2026-11-01T05:30:00.000Z' };
const MIN = 60_000;

describe('the speaker\'s clock', () => {
  it('counts down to the end of their session', () => {
    expect(talkClock(onTalk, board, end - 20 * MIN)).toEqual({ kind: 'left', ms: 20 * MIN, tone: 'calm' });
  });
  it('turns to a warning at five minutes and to its last at one', () => {
    expect(talkClock(onTalk, board, end - 5 * MIN)).toMatchObject({ tone: 'soon' });
    expect(talkClock(onTalk, board, end - MIN)).toMatchObject({ tone: 'last' });
  });
  it('then counts the time over', () => {
    expect(talkClock(onTalk, board, end + 90_000)).toEqual({ kind: 'left', ms: -90_000, tone: 'over' });
  });
  it('for a talk the agenda does not have, counts from when it went up', () => {
    const manual = { ...onTalk, slug: null, manual: { title: 'Lightning', speaker: 'Riya' } };
    expect(talkClock(manual, board, Date.parse(onTalk.since) + 3 * MIN)).toEqual({ kind: 'running', ms: 3 * MIN });
  });
  it('a talk put up by hand counts down its own length (the organiser, 23 Oct)', () => {
    const manual = { ...onTalk, slug: null, manual: { title: 'Lightning', speaker: 'Riya', minutes: 10 } };
    expect(talkClock(manual, board, Date.parse(onTalk.since) + 3 * MIN)).toEqual({ kind: 'left', ms: 7 * MIN, tone: 'calm' });
    expect(talkClock(manual, board, Date.parse(onTalk.since) + 11 * MIN)).toMatchObject({ kind: 'left', tone: 'over' });
  });
  it('before a talk, counts down to it', () => {
    const cd = { ...INITIAL_STAGE, scene: 'countdown' as const, slug: 'postgres', target: '2026-11-01T11:00:00+05:30' };
    expect(talkClock(cd, board, Date.parse(cd.target) - 2 * MIN)).toEqual({ kind: 'until', ms: 2 * MIN });
  });
  it('otherwise has nothing to count', () => {
    expect(talkClock({ ...INITIAL_STAGE, scene: 'walkin' }, board, end)).toEqual({ kind: 'none' });
  });
});

describe('the speaker\'s monitor outside talks (the event-day design, 18 Oct)', () => {
  const nine = Date.parse('2026-11-01T09:00:00+05:30');
  it('counts down to the part of the day\'s time while the wall loops', () => {
    const morning = { ...INITIAL_STAGE, scene: 'walkin' as const, loop: ['countdown', 'walkin'] as ('countdown' | 'walkin')[], since: new Date(nine).toISOString(), target: '2026-11-01T10:00:00+05:30' };
    expect(talkClock(morning, null, nine)).toEqual({ kind: 'until', ms: 3_600_000 });
  });
  it('shows no countdown when nothing is counted to', () => {
    expect(talkClock({ ...INITIAL_STAGE, scene: 'ambient' }, null, nine)).toEqual({ kind: 'none' });
  });
});

// Claude Design, 21 Oct: time left is white, amber under five minutes, and red with a red frame under one.
describe('the speaker\'s screen frames its last minute', () => {
  const MIN = 60_000;
  it('no frame while there is time', () => {
    expect(framed({ kind: 'left', ms: 4 * MIN, tone: 'soon' })).toBe(false);
    expect(framed({ kind: 'running', ms: 3 * MIN })).toBe(false);
  });
  it('a red frame in the last minute and over it', () => {
    expect(framed({ kind: 'left', ms: 40_000, tone: 'last' })).toBe(true);
    expect(framed({ kind: 'left', ms: -90_000, tone: 'over' })).toBe(true);
  });
});

// The stage manager's notes, coloured by how pressing they are; and Time up, the whole screen red (the organiser, 23 Oct).
describe('the stage manager\'s notes, coloured by how pressing they are', () => {
  it('a heads-up is yellow, two minutes orange, the end red', () => {
    expect(noteTone('Five minutes')).toBe('heads-up');
    expect(noteTone('Two minutes')).toBe('soon');
    expect(noteTone('One minute left')).toBe('soon');
    expect(noteTone('1 min')).toBe('soon');
    expect(noteTone('Wrap up')).toBe('now');
    expect(noteTone('Time’s up')).toBe('now');
    expect(noteTone('Time up')).toBe('now');
    expect(noteTone('Mic is off')).toBe('now');
  });
  it('questions are the next part, green; a nudge is blue', () => {
    expect(noteTone('Time for questions')).toBe('next');
    expect(noteTone('Speak up')).toBe('adjust');
    expect(noteTone('Repeat the question for the stream')).toBe('adjust');
  });
  it('anything else stays the yellow it always was', () => {
    expect(noteTone('Ten minutes')).toBe('heads-up');
    expect(noteTone('Smile, you are on the stream')).toBe('heads-up');
  });
});

describe('time up: the whole screen red', () => {
  it('once the talk\'s time has run out', () => {
    expect(timeUp({ kind: 'left', ms: -1000, tone: 'over' }, null)).toBe(true);
    expect(timeUp({ kind: 'left', ms: 0, tone: 'over' }, null)).toBe(true);
  });
  it('or when the stage manager sends Time up', () => {
    expect(timeUp({ kind: 'left', ms: 10 * MIN, tone: 'calm' }, 'Time’s up')).toBe(true);
    expect(timeUp({ kind: 'left', ms: 10 * MIN, tone: 'calm' }, "Time's up")).toBe(true);
    expect(timeUp({ kind: 'none' }, 'time up!')).toBe(true);
  });
  it('not before', () => {
    expect(timeUp({ kind: 'left', ms: 30_000, tone: 'last' }, null)).toBe(false);
    expect(timeUp({ kind: 'left', ms: 30_000, tone: 'last' }, 'Wrap up')).toBe(false);
    expect(timeUp({ kind: 'running', ms: 3 * MIN }, null)).toBe(false);
  });
});

describe('the speaker\'s screen draws them', () => {
  const settings: ScreenSettings = { id: 'speaker', width: 1920, height: 1080, aspect: '16:9', seam_x: 0, slide: slideWindow(1920, 1080), slide_set: false, last_seen: null };
  const at = (min: number) => new Date(Date.now() + min * MIN).toISOString();
  const draw = (endsIn: number, note: string | null) => {
    const b: Board = { ...board, agenda: [{ ...board.agenda[0], start_at: at(-40), end_at: at(endsIn) }] };
    const view: ScreenView = { stage: { ...onTalk, note }, version: 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: '' };
    return renderToStaticMarkup(createElement(Speaker, { feed: { view, board: b, online: true, offset: 0, refused: null, settled: true } as Feed, settings }));
  };
  it('a red Time up across the whole screen once the time is over', () => {
    const html = draw(-2, null);
    expect(html).toContain('Time’s up');
    expect(html).toContain('data-time-up');
  });
  it('a note in its colour while there is time', () => {
    const html = draw(10, 'Wrap up');
    expect(html).not.toContain('data-time-up');
    expect(html).toContain('data-tone="now"');
    expect(draw(10, 'Time for questions')).toContain('data-tone="next"');
  });
  it('Time’s up from the stage manager turns it red at once', () => {
    expect(draw(10, 'Time’s up')).toContain('data-time-up');
  });
});
