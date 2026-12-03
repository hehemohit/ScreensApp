// What a question must be, and when the box is open.
//
// Read by AMS and by the "me" page, like prefs-rules.ts and job-rules.ts. No
// imports: the site bundles this file for the browser.

/** A question, not a talk of one's own. */
export const QUESTION_MAX = 300;
/** Per person, per talk. One person cannot fill the moderator's screen. */
export const PER_TALK_MAX = 3;

/**
 * The fallback window, used only while AMS's copy of the agenda is empty.
 *
 * Not a second source of truth: the moment there is an agenda, the window is
 * taken from it. This exists so that an unpublished agenda means "we do not
 * know the times" rather than "refuse everybody".
 */
export const EVENT_DAY_OPENS = Date.parse('2026-12-06T09:00:00+05:30');
export const EVENT_DAY_CLOSES = Date.parse('2026-12-06T19:00:00+05:30');

export type QuestionChecked =
  | { ok: true; body: string; anonymous: boolean }
  | { ok: false; errors: { body?: string } };

export function validateQuestion(input: unknown): QuestionChecked {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const body = typeof b.body === 'string' ? b.body.trim() : '';

  if (!body) return { ok: false, errors: { body: 'Type a question first.' } };
  // Refused rather than truncated: half a question is worse than being told.
  if (body.length > QUESTION_MAX) {
    return { ok: false, errors: { body: `Keep it under ${QUESTION_MAX} characters.` } };
  }
  // Strictly true, so a stray string cannot switch somebody's name off.
  return { ok: true, body, anonymous: b.anonymous === true };
}

/**
 * When AMS takes questions.
 *
 * From the first talk's start to an hour after the last one's end. The hour is
 * for the closing session running over and for the people who write their
 * question on the way out.
 */
export function askWindow(talks: { start_at: string; end_at: string }[]): { opens: number; closes: number } {
  const starts = talks.map((t) => Date.parse(t.start_at)).filter((n) => Number.isFinite(n));
  const ends = talks.map((t) => Date.parse(t.end_at)).filter((n) => Number.isFinite(n));
  if (!starts.length || !ends.length) return { opens: EVENT_DAY_OPENS, closes: EVENT_DAY_CLOSES };
  return { opens: Math.min(...starts), closes: Math.max(...ends) + 3_600_000 };
}
