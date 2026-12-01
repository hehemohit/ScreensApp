// The demo loop (?demo=1): every scene in turn, round and round, on sample
// content and no AMS -- for seeing the screens, and the way they change,
// without a stage manager pressing Go. The screens app turns it on from its
// menu (Ctrl+Shift+D).
import { useEffect, useMemo, useState } from 'react';
import { INITIAL_STAGE, type Board, type ScreenView, type Stage } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';

/** How long each scene stays up before the next one. */
export const DEMO_MS = 8000;

export const isDemo = (search: string): boolean => new URLSearchParams(search).has('demo');

/** The sample day, around the moment the loop started, so its clocks and countdowns read right. */
function sampleBoard(t0: number): Board {
  const at = (min: number) => new Date(t0 + min * 60_000).toISOString();
  return {
    agenda: [
      { slug: 'keynote', title: 'Opening keynote: building cloud-native AI at scale', start_at: at(10), end_at: at(55), session_type: 'talk' },
      { slug: 'tea', title: 'Tea break', start_at: at(55), end_at: at(75), session_type: 'break' },
      { slug: 'flutter', title: 'Cloud Run & Kubernetes: zero to production', start_at: at(75), end_at: at(115), session_type: 'talk' },
      { slug: 'gemini', title: 'Building agents with Gemini', start_at: at(115), end_at: at(155), session_type: 'talk' },
    ],
    lineup: {
      keynote: { track: 'AI', speakers: [{ name: 'Priya Kulkarni', role: 'Staff Engineer', company: 'Google', photo: null }] },
      flutter: { track: 'Cloud', speakers: [{ name: 'Arjun Deshmukh', role: 'GDE, Cloud', company: 'Razorpay', photo: null }] },
      gemini: { track: 'AI', speakers: [{ name: 'Neha Joshi', role: 'ML Lead', company: 'Infosys', photo: null }] },
    },
    partners: [
    { name: 'Google For Developers', logo: null, tier: 'platinum' },
    { name: 'GDG Cloud Pune', logo: null, tier: 'gold' },
    { name: 'Pune Cloud Collective', logo: null, tier: 'gold' },
    { name: 'Sahyadri Labs', logo: null, tier: 'silver' },
    { name: 'Deccan Dev Podcast', logo: null, tier: 'podcast' },
    { name: 'GDG Pune', logo: null, tier: 'partner-community' },
    { name: 'Women Techmakers Pune', logo: null, tier: 'partner-community' },
    { name: 'Flutter Pune', logo: null, tier: 'partner-community' },
    { name: 'Kotlin Pune', logo: null, tier: 'partner-community' },
    { name: 'Pune Open Source', logo: null, tier: 'partner-community' },
    { name: 'Cloud Native Pune', logo: null, tier: 'partner-community' },
    { name: 'The Hackers Meetup Pune', logo: null, tier: 'partner-community' },
    { name: 'One More Community', logo: null, tier: 'partner-community' },
    { name: 'Kothrud Tech', logo: null, tier: 'company' },
    { name: 'Baner Systems', logo: null, tier: 'company' },
    { name: 'Hinjewadi Cloud', logo: null, tier: 'company' },
    { name: 'StackGen', logo: null, tier: 'company' },
    { name: 'One More Company', logo: null, tier: 'company' },
  ],
    on_board: 842, stops_found: 1290,
    leaders: [{ place: 1, name: 'Riya' }, { place: 2, name: 'Dev' }, { place: 3, name: 'Aman' }, { place: 4, name: 'Sara' }],
    // The networking game's top ten, by first name and last initial as the board sends them.
    game: { state: 'open', players: 412, swaps: 1530, points: 2210, leaders: ['Riya S.', 'Dev P.', 'Aman K.', 'Sara M.', 'Kabir R.', 'Ira N.', 'Om T.', 'Zara V.', 'Neil B.', 'Meera J.'].map((name, i) => ({ place: i + 1, name, points: 31 - i * 2 - (i > 4 ? 1 : 0) })) },
    assets: '',
  };
}

/** The loop's scenes, in order: each a stage, as a press would leave it. */
function steps(t0: number): Partial<Stage>[] {
  const at = (min: number) => new Date(t0 + min * 60_000).toISOString();
  return [
    { scene: 'walkin' },
    { scene: 'ambient' },
    { scene: 'countdown', slug: 'keynote', target: at(10) },
    { scene: 'logo' },
    { scene: 'talk', slug: 'keynote', since: at(-30) },
    { scene: 'sponsors' },
    { scene: 'community' },
    { scene: 'break', slug: 'tea' },
    { scene: 'networking' },
    { scene: 'raffle', raffle: { number: 482, max: 1200 } },
    { scene: 'flag', flag: 'K7M2QX' },
    { scene: 'close' },
  ];
}

/** The feed a screen hears in the demo loop: the next scene every DEMO_MS, for ever. Idle when not `on`. */
export function useDemoFeed(on: boolean): Feed {
  const [t0] = useState(() => Date.now());
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setN((i) => i + 1), DEMO_MS);
    return () => clearInterval(t);
  }, [on]);
  const list = steps(t0);
  // When this scene came up: the race runs from it, started a little early so it finishes inside its turn.
  const shownAt = useMemo(() => Date.now(), [n]);
  const step = list[n % list.length];
  const stage: Stage = { ...INITIAL_STAGE, cue: `demo:${n}`, ...step, ...(step.scene === 'raffle' ? { since: new Date(shownAt - 2500).toISOString() } : {}) };
  const view: ScreenView = { stage, version: n + 1, screens: {} as ScreenView['screens'], question: null, poll: null, now: new Date().toISOString() };
  return { view, board: sampleBoard(t0), online: true, offset: 0, refused: null, settled: true };
}
