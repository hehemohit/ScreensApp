// The part of the day and its colour (Claude Design, 21 Oct) -- morning blue,
// on stage ink, breaks and the Green Flag green, shared moments red, close
// yellow. It was drawn as a band across the top of every screen; the
// organiser took the band off (22 Oct), and the ring and the podium still
// take their colour from it. Pure, so it is tested (test/band.test.ts).
import type { Board, Stage, WallScene } from '@ams/stage-rules.ts';
import { clockText } from './clock.ts';

export type BandTone = 'morning' | 'stage' | 'break' | 'shared' | 'close';
export type BandSays = { tone: BandTone; kicker: string; right: string };

export const BAND_COLOUR: Record<BandTone, { bg: string; fg: string }> = {
  morning: { bg: '#1b62c4', fg: '#ffffff' },
  stage: { bg: '#1c1c1c', fg: '#ffffff' },
  break: { bg: '#1f7a3a', fg: '#ffffff' },
  shared: { bg: '#a3372a', fg: '#ffffff' },
  close: { bg: '#f2c14e', fg: '#1c1c1c' },
};

/** The one hall the talks are in. */
export const HALL = 'Hall 12A';

const WORD: Partial<Record<WallScene, string>> = {
  sponsors: 'our partners', community: 'community partners', countdown: 'next departure', ambient: 'DevFest Gandhinagar', logo: 'DevFest Gandhinagar',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the band says over a scene; null where there is no band (the test card, a blackout). */
export function bandFor(stage: Stage, scene: WallScene, board: Board | null, now: number): BandSays | null {
  if (stage.blackout || scene === 'test') return null;
  const time = clockText(new Date(now).toISOString());
  const talks = (board?.agenda ?? []).filter((s) => s.session_type !== 'break').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
  const first = talks[0];
  const beforeFirst = !!first && now < Date.parse(first.start_at);
  if (scene === 'talk') return { tone: 'stage', kicker: `On stage · ${HALL}`, right: time };
  if (scene === 'raffle') return { tone: 'shared', kicker: 'Raffle race · keep your ticket out', right: time };
  if (scene === 'flag') return { tone: 'break', kicker: 'Hidden Stops · the Green Flag', right: 'Stop 22' };
  if (scene === 'close') return { tone: 'close', kicker: 'That’s the line for today', right: time };
  // A break, and its loop: green, by the break's own name.
  if (stage.cue?.startsWith('break:') || scene === 'break') {
    const title = board?.agenda.find((s) => s.slug === stage.slug)?.title ?? 'Break';
    return { tone: 'break', kicker: scene === 'break' ? title : `${title} · ${WORD[scene] ?? ''}`.replace(/ · $/, ''), right: time };
  }
  // The morning: blue, boarding now; its partners count to the first talk.
  if (stage.cue === 'walkin' || beforeFirst) {
    if (scene === 'walkin' || scene === 'countdown' || scene === 'opener') return { tone: 'morning', kicker: `Boarding now · ${HALL}`, right: time };
    const mins = first ? Math.max(0, Math.round((Date.parse(first.start_at) - now) / 60_000)) : 0;
    return { tone: 'morning', kicker: cap(WORD[scene] ?? 'DevFest Gandhinagar'), right: first ? `First talk ${clockText(first.start_at)} · ${mins} min` : time };
  }
  // Between talks, the countdown to the next: still the stage's.
  if (scene === 'countdown' || scene === 'opener') return { tone: 'stage', kicker: `Boarding now · ${HALL}`, right: time };
  return { tone: 'stage', kicker: cap(WORD[scene] ?? 'DevFest Gandhinagar'), right: time };
}
