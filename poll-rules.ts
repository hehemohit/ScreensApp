// What a poll must be, and what a phone is told about one. Shared by AMS, the
// console and the me page, like question-rules.ts: one file decides, and a
// rule the page checks is one AMS checks again.

export const POLL_QUESTION_MAX = 120;
export const POLL_OPTION_MAX = 40;
export const POLL_OPTIONS_MIN = 2;
export const POLL_OPTIONS_MAX = 4;
/** How long a phone still shows a poll after it closes: long enough to read "closed". */
export const CLOSED_SHOWN_MS = 5 * 60_000;

export type PollState = 'draft' | 'open' | 'closed' | 'shown';
export type PollDraft = { session_slug: string | null; question: string; options: string[] };

const words = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** A poll as the form sent it. Too long is refused, never cut; empty answer boxes are left out. */
export function validatePoll(raw: unknown): { ok: true; poll: PollDraft } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const question = words(r.question);
  if (!question) return { ok: false, error: 'A poll needs a question' };
  if (question.length > POLL_QUESTION_MAX) return { ok: false, error: `A question is at most ${POLL_QUESTION_MAX} characters` };
  const options = Array.isArray(r.options) ? r.options.map(words).filter(Boolean) : [];
  if (options.length < POLL_OPTIONS_MIN || options.length > POLL_OPTIONS_MAX) return { ok: false, error: 'A poll has 2 to 4 answers' };
  if (options.some((o) => o.length > POLL_OPTION_MAX)) return { ok: false, error: `An answer is at most ${POLL_OPTION_MAX} characters` };
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return { ok: false, error: 'Two answers are the same' };
  return { ok: true, poll: { session_slug: words(r.session_slug) || null, question, options } };
}

/** What every phone is told: the poll without a single count, and the talk on the wall. */
export type PhonePoll = {
  poll: { id: number; question: string; options: string[]; state: PollState } | null;
  on_stage: string | null;
  /** Whether the feedback form is open: the poll route adds it, so a page left open learns it within seconds (the event-day design, Part 5). */
  feedback_open?: boolean;
};
