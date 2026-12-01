// The podium: a portrait 16:9 screen on the front of the lectern, facing the
// hall (the event-day design, 18 Oct). During a talk it names the speaker and
// the talk; otherwise the DevFest logo, with a countdown when a part of the day
// counts to a time. It never shows the partners. Pure, so it is tested.
import { wallSceneAt, type Board, type ScreenView } from '@ams/stage-rules.ts';
import { talkCard } from './plan.ts';
import { clockText } from './clock.ts';

export type PodiumFace =
  | { kind: 'speaker'; name: string; title: string }
  /** `line` says what the countdown counts to; at a break it is all there is (`digits` false). */
  | { kind: 'logo'; until: number | null; line: string | null; digits: boolean }
  | { kind: 'black' } | { kind: 'test' };

export function podiumFace(view: ScreenView | null, board: Board | null, now: number): PodiumFace {
  if (!view) return { kind: 'test' };
  const st = view.stage;
  if (st.blackout) return { kind: 'black' };
  if (st.scene === 'test') return { kind: 'test' };
  if (wallSceneAt(st, now) === 'talk') {
    const t = talkCard(st.slug, board, st.manual);
    return { kind: 'speaker', name: (t?.speakers ?? []).map((s) => s.name).join(' & '), title: t?.title ?? '' };
  }
  const target = st.target ? Date.parse(st.target) : NaN;
  const until = Number.isFinite(target) && target > now ? target : null;
  // At a break, when it ends; otherwise what the countdown counts to (Claude Design, 21 Oct).
  if (st.cue?.startsWith('break:')) {
    const title = board?.agenda.find((s) => s.slug === st.slug)?.title ?? 'Break';
    return { kind: 'logo', until, line: until !== null ? `${title} · back at ${clockText(st.target!)}` : title, digits: false };
  }
  const firstTalk = (board?.agenda ?? []).filter((s) => s.session_type !== 'break').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))[0];
  const which = firstTalk && Date.parse(firstTalk.start_at) === target ? 'First talk' : 'Next talk';
  return { kind: 'logo', until, line: until !== null ? `${which} ${clockText(st.target!)}` : null, digits: until !== null };
}
