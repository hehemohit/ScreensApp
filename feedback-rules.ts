// What a feedback answer must be, and when feedback is taken -- read by AMS and
// by the feedback page, like job-rules.ts. Only plain modules imported: the
// site bundles this.
//
// The questions are last year's DevFest Gandhinagar form, kept so the answers
// compare year on year: two required ("liked", "improve"), the rest optional.

import { httpsUrl, indianPhone } from './job-rules.ts';

/** From the start of the day itself... */
export const FEEDBACK_OPENS_AT = Date.parse('2026-11-01T00:00:00+05:30');
/** ...to the end of the following Sunday. */
export const FEEDBACK_CLOSES_AT = Date.parse('2026-11-08T23:59:59+05:30');
/**
 * Within that window, it opens when the AV manager releases it on the Stage
 * screen after the closing note (the event-day design, Part 5) -- or, if
 * nobody does, by itself at midnight after the day, so a forgotten press
 * loses no one's feedback.
 */
export const FEEDBACK_FALLBACK_AT = Date.parse('2026-11-02T00:00:00+05:30');
export const feedbackOpen = (now: number = Date.now(), releasedAt: number | null = null): boolean =>
  now >= FEEDBACK_OPENS_AT && now <= FEEDBACK_CLOSES_AT
  && ((releasedAt !== null && releaseCounts(releasedAt) && now >= releasedAt) || now >= FEEDBACK_FALLBACK_AT);

/** A release counts from the day itself: one pressed in a rehearsal before it opens nothing, then or on the day. */
export const releaseCounts = (releasedAt: number): boolean => releasedAt >= FEEDBACK_OPENS_AT;

/** When the stage released the form, as a time; null while it has not. */
export function releasedAt(stage: { feedback?: string | null }): number | null {
  const t = stage.feedback ? Date.parse(stage.feedback) : NaN;
  return Number.isFinite(t) ? t : null;
}

export const RECOMMEND = {
  extremely_likely: 'Extremely likely',
  somewhat_likely: 'Somewhat likely',
  neutral: 'Neither likely nor unlikely',
  somewhat_unlikely: 'Somewhat unlikely',
  extremely_unlikely: 'Extremely unlikely',
} as const;
export type Recommend = keyof typeof RECOMMEND;

export type FeedbackAnswers = {
  liked: string;
  improve: string;
  speaker_rating: number | null;
  agenda_rating: number | null;
  want_speakers: string;
  want_topics: string;
  community: string;
  recommend: Recommend | '';
  comments: string;
  publish: boolean;
  photo_url: string;
  video: boolean;
  video_phone: string;
};
export type FeedbackField = keyof FeedbackAnswers;
export type FeedbackChecked =
  | { ok: true; answers: FeedbackAnswers }
  | { ok: false; errors: Partial<Record<FeedbackField, string>> };

const text = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : '';
const yes = (v: unknown) => v === true || v === 'true' || v === 'on' || v === 'yes';

export function validateFeedback(input: unknown): FeedbackChecked {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const errors: Partial<Record<FeedbackField, string>> = {};

  const long = (field: FeedbackField, max: number, required = false): string => {
    const t = text(b[field]);
    if (required && t.length < 2) errors[field] = 'Please write a line or two here.';
    else if (t.length > max) errors[field] = `Keep it under ${max.toLocaleString('en-IN')} characters.`;
    return t;
  };
  const rating = (field: FeedbackField): number | null => {
    const raw = b[field];
    if (raw === undefined || raw === null || raw === '') return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 10) { errors[field] = 'Pick from 1 to 10.'; return null; }
    return n;
  };

  const liked = long('liked', 1000, true);
  const improve = long('improve', 1000, true);
  const speaker_rating = rating('speaker_rating');
  const agenda_rating = rating('agenda_rating');
  const want_speakers = long('want_speakers', 500);
  const want_topics = long('want_topics', 500);
  const community = long('community', 1000);
  const comments = long('comments', 1000);

  const r = text(b.recommend);
  const recommend = (Object.hasOwn(RECOMMEND, r) ? r : '') as Recommend | '';
  if (r && !recommend) errors.recommend = 'Pick one of the options.';

  const publish = yes(b.publish);
  const rawPhoto = text(b.photo_url);
  const photo_url = publish && rawPhoto ? httpsUrl(rawPhoto) ?? '' : '';
  if (publish && rawPhoto && !photo_url) errors.photo_url = 'Use a link that starts with https://';

  const video = yes(b.video);
  const rawPhone = text(b.video_phone);
  const video_phone = video && rawPhone ? indianPhone(rawPhone) ?? '' : '';
  if (video && rawPhone && !video_phone) errors.video_phone = 'Add a 10-digit mobile number, or leave it empty.';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    answers: {
      liked, improve, speaker_rating, agenda_rating, want_speakers, want_topics,
      community, recommend, comments, publish, photo_url, video, video_phone,
    },
  };
}
