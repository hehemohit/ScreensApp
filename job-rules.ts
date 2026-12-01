// What a job listing must be, in the one file every side reads.
//
// The site checks the form with these rules before sending it, the console
// labels listings with them, and AMS checks them again on arrival. The last of
// those is the real check -- the first only saves somebody a round trip -- and
// keeping all three on one module is what stops a form that happily accepts
// what the server then refuses.
//
// No imports, on purpose: the Astro site bundles this file for the browser.

export const WORK_MODES = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' } as const;
export const JOB_TYPES = {
  full_time: 'Full-time', part_time: 'Part-time', internship: 'Internship', contract: 'Contract',
} as const;
export const EXPERIENCE = {
  fresher: 'Fresher', '1_3': '1–3 years', '3_5': '3–5 years', '5_plus': '5+ years',
} as const;

/** The board closes with DevFest: the last minute of 1 November 2026, IST. */
export const BOARD_CLOSES_AT = Date.parse('2026-11-01T23:59:59+05:30');
export const boardClosed = (now: number = Date.now()): boolean => now > BOARD_CLOSES_AT;

export type JobInput = {
  title: string;
  company: string;
  location: string;
  work_mode: keyof typeof WORK_MODES;
  job_type: keyof typeof JOB_TYPES;
  experience: keyof typeof EXPERIENCE;
  description: string;
  salary: string;
  apply_url: string;
  company_url: string;
  company_linkedin: string;
  company_logo: string;
  hr_email: string;
  hr_name: string;
  hr_phone: string;
};
export type Field = keyof JobInput;

/** What each field is called on screen -- the form, the console, and the "what changed" mail. */
export const FIELD_LABELS: Record<Field, string> = {
  title: 'Job title', company: 'Company name', location: 'Location', work_mode: 'Work mode',
  job_type: 'Type', experience: 'Experience', description: 'Description', salary: 'Salary',
  apply_url: 'Apply link', company_url: 'Website', company_linkedin: 'LinkedIn', company_logo: 'Logo',
  hr_email: 'HR email', hr_name: 'HR name', hr_phone: 'HR phone',
};
export const FIELDS = Object.keys(FIELD_LABELS) as Field[];
export type Checked =
  | { ok: true; job: JobInput }
  | { ok: false; errors: Partial<Record<Field, string>> };

/** One line of text: whitespace collapsed, ends trimmed. Anything else is ''. */
const line = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
/** A paragraph or two: newlines kept, runs of blank lines squeezed to one. */
const block = (v: unknown): string =>
  typeof v === 'string'
    ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
    : '';
const within = (s: string, min: number, max: number) => s.length >= min && s.length <= max;
// Object.hasOwn, not `in`: `'toString' in WORK_MODES` is true.
const oneOf = (map: object, v: string): boolean => Object.hasOwn(map, v);

export function httpsUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.toString() : null;
  } catch {
    return null;
  }
}

export function linkedinUrl(raw: string): string | null {
  const url = httpsUrl(raw);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  const onLinkedin = host === 'linkedin.com' || host.endsWith('.linkedin.com');
  return onLinkedin && /^\/(company|in)\/[^/]+/.test(u.pathname) ? url : null;
}

export const isEmail = (s: string): boolean =>
  s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

/** Ten digits however it was typed, stored as +91 and the ten. */
export function indianPhone(raw: string): string | null {
  let d = raw.replace(/[\s\-().]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^\d{10}$/.test(d) ? `+91${d}` : null;
}

export function validateJob(input: unknown): Checked {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const errors: Partial<Record<Field, string>> = {};

  const title = line(b.title);
  if (!within(title, 3, 120)) errors.title = 'Give the role a title, 3 to 120 characters.';

  const company = line(b.company);
  if (!within(company, 2, 120)) errors.company = 'Add the company name.';

  const location = line(b.location);
  if (!within(location, 2, 80)) errors.location = 'Add a city, or "Remote".';

  const work_mode = line(b.work_mode);
  if (!oneOf(WORK_MODES, work_mode)) errors.work_mode = 'Choose on-site, hybrid or remote.';

  const job_type = line(b.job_type);
  if (!oneOf(JOB_TYPES, job_type)) errors.job_type = 'Choose the kind of role.';

  const experience = line(b.experience);
  if (!oneOf(EXPERIENCE, experience)) errors.experience = 'Choose the experience it needs.';

  const description = block(b.description);
  if (!within(description, 30, 1000)) errors.description = 'Describe the role in 30 to 1,000 characters.';

  const salary = line(b.salary);
  if (salary.length > 60) errors.salary = 'Keep the salary under 60 characters.';

  const apply_url = httpsUrl(line(b.apply_url));
  if (!apply_url) errors.apply_url = 'Add the link people apply at. It must start with https://';

  const company_url = httpsUrl(line(b.company_url));
  if (!company_url) errors.company_url = 'Add the company website. It must start with https://';

  const rawLinkedin = line(b.company_linkedin);
  const company_linkedin = rawLinkedin ? linkedinUrl(rawLinkedin) : '';
  if (company_linkedin === null) {
    errors.company_linkedin = 'Use a linkedin.com/company/… or linkedin.com/in/… link, or leave it empty.';
  }

  // Optional, and only ever shown as an <img> on the board: a reviewer sees it
  // before the listing goes live, so a wrong or odd image never reaches it.
  const rawLogo = line(b.company_logo);
  const company_logo = rawLogo ? (rawLogo.length <= 500 ? httpsUrl(rawLogo) : null) : '';
  if (company_logo === null) errors.company_logo = 'Use a link to the logo image that starts with https://, or leave it empty.';

  const hr_email = line(b.hr_email).toLowerCase();
  if (!isEmail(hr_email)) errors.hr_email = 'Add an email address applicants can write to.';

  const hr_name = line(b.hr_name);
  if (!within(hr_name, 2, 80)) errors.hr_name = 'Add the name of the person hiring.';

  const hr_phone = indianPhone(line(b.hr_phone));
  if (!hr_phone) errors.hr_phone = 'Add a 10-digit phone number.';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    job: {
      title, company, location,
      work_mode: work_mode as JobInput['work_mode'],
      job_type: job_type as JobInput['job_type'],
      experience: experience as JobInput['experience'],
      description, salary,
      apply_url: apply_url!, company_url: company_url!, company_linkedin: company_linkedin ?? '',
      company_logo: company_logo ?? '',
      hr_email, hr_name, hr_phone: hr_phone!,
    },
  };
}
