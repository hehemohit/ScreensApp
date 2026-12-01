// What an attendee's preferences must be, and until when they are taken -- read
// by AMS and by the "me" page, like job-rules.ts. No imports: the site bundles
// this file for the browser.

/** KonfHub's own options, so a size copied from a booking needs no mapping. */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;
export type Size = (typeof SIZES)[number];

export const FOODS = { regular: 'Regular', jain: 'Jain' } as const;
export type Food = keyof typeof FOODS;

/**
 * Gender, for the demographics in the report.
 *
 * `undisclosed` is a real answer, not a missing one. The question is required,
 * and a required question with no way out is a trap: it would mean somebody
 * who does not want to say cannot have a T-shirt.
 */
export const GENDERS = {
  woman: 'Woman',
  man: 'Man',
  non_binary: 'Non-binary',
  self_described: 'Prefer to self-describe',
  undisclosed: 'Prefer not to say',
} as const;
export type Gender = keyof typeof GENDERS;
export const GENDER_SELF_MAX = 40;

/**
 * Age in bands, because a band is what a report prints.
 *
 * An exact age buys an average nobody publishes, and a date of birth
 * identifies a person far more precisely than "most attendees were 22-25".
 */
export const AGE_BANDS = {
  under_18: '18 and under',
  '19_21': '19-21',
  '22_25': '22-25',
  '26_30': '26-30',
  '31_40': '31-40',
  '41_plus': '41 and over',
} as const;
export type AgeBand = keyof typeof AGE_BANDS;

/** One note, not a medical history. Long enough for what first aid needs. */
export const MEDICAL_MAX = 300;

/**
 * When the medical notes are deleted: a week after the event, the same day
 * feedback closes. The page and the console both say this date out loud,
 * because telling somebody you will delete it is part of asking for it.
 */
export const MEDICAL_KEEP_UNTIL = Date.parse('2026-11-08T23:59:59+05:30');

/**
 * When answers stop being taken: the T-shirt order date, once it is fixed.
 * null means open. The page never shows the date; the email can.
 */
export const PREFS_CLOSE_AT: number | null = null;

export const prefsOpen = (now: number = Date.now(), closesAt: number | null = PREFS_CLOSE_AT): boolean =>
  closesAt === null || now <= closesAt;

/** A size as KonfHub or a person typed it, or null for anything else. */
export function asSize(raw: unknown): Size | null {
  const t = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return (SIZES as readonly string[]).includes(t) ? (t as Size) : null;
}

/**
 * What a save may carry: any of these, and only these.
 *
 * Age and the medical note are not here. The page stopped asking for both on
 * 30 September; the columns and the constants above remain for the rows that
 * already hold an answer and for the report that counts them.
 */
export type Prefs = {
  tshirt_size?: Size;
  food?: Food;
  gender?: Gender;
  /** Only when `gender` is `self_described`; null otherwise. */
  gender_self?: string | null;
};
export type PrefsField = 'tshirt_size' | 'food' | 'gender' | 'gender_self' | 'form';
export type PrefsChecked =
  | { ok: true; prefs: Prefs }
  | { ok: false; errors: Partial<Record<PrefsField, string>> };

const trimmed = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const sent = (b: Record<string, unknown>, k: string) => b[k] !== undefined && b[k] !== null;

/**
 * What was sent is checked; what was not is left alone.
 *
 * The page saves on every tap, so one answer is a whole request. It used to be
 * four answers or nothing -- and when the page stopped asking for one of the
 * four, every save was refused by a check whose message had nowhere on the
 * page to appear. A rule that cannot be satisfied by the form it guards is the
 * failure this shape is meant to make impossible: nothing here is required
 * except that there is something to save.
 *
 * A value that is sent and wrong is an error, never a skip. Silently dropping
 * "4XL" would tell somebody their size was saved when it was not.
 */
export function validatePrefs(input: unknown): PrefsChecked {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const errors: Partial<Record<PrefsField, string>> = {};
  const prefs: Prefs = {};

  if (sent(b, 'tshirt_size')) {
    const size = asSize(b.tshirt_size);
    if (size) prefs.tshirt_size = size; else errors.tshirt_size = 'Pick a T-shirt size.';
  }

  if (sent(b, 'food')) {
    const f = trimmed(b.food);
    // Object.hasOwn, not `in`: `'toString' in FOODS` is true.
    if (Object.hasOwn(FOODS, f)) prefs.food = f as Food; else errors.food = 'Pick Regular or Jain.';
  }

  if (sent(b, 'gender')) {
    const g = trimmed(b.gender);
    if (!Object.hasOwn(GENDERS, g)) errors.gender = 'Pick one, or Prefer not to say.';
    else {
      prefs.gender = g as Gender;
      // The description belongs to one answer. Changing the answer drops it,
      // so an old "agender" is not left sitting beside a new "woman".
      prefs.gender_self = null;
      if (g === 'self_described') {
        const self = trimmed(b.gender_self).slice(0, GENDER_SELF_MAX);
        if (self) prefs.gender_self = self;
        else errors.gender_self = 'Tell us how to describe it, or pick another option.';
      }
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  if (Object.keys(prefs).length === 0) return { ok: false, errors: { form: 'There was nothing to save.' } };
  return { ok: true, prefs };
}
