// What an attendee may put on their profile, and how long a connection lives.
//
// Read by AMS and by the "me" page, like prefs-rules.ts and question-rules.ts.
// No imports: the site bundles this file for the browser.

export const NAME_MAX = 80;
export const ORG_MAX = 80;
export const ROLE_MAX = 80;
export const PHONE_MAX = 20;
export const LINK_MAX = 200;

/**
 * Thirty days after the event, and then they are gone.
 *
 * A connection is two people's contact details, swapped for a day. Keeping
 * them in our database indefinitely is a liability neither of them agreed to,
 * and the me page offers a download beside this promise.
 */
export const CONNECTIONS_KEEP_UNTIL = Date.parse('2026-12-01T23:59:59+05:30');

/**
 * What one person may choose to give another in a swap.
 *
 * A name, an organisation and a role always go: they are printed on the badge
 * the other person is already looking at. These three are the ones somebody
 * decides about, each time, for each person.
 */
export const SWAP_FIELDS = ['email', 'link', 'phone'] as const;
export type SwapField = (typeof SWAP_FIELDS)[number];
export const SWAP_LABEL: Record<SwapField, string> = { email: 'Email', link: 'LinkedIn or website', phone: 'Phone' };
/** An address and a link. A phone number only when somebody turns it on. */
export const SWAP_DEFAULT: readonly SwapField[] = ['email', 'link'];

/**
 * The choice as sent, reduced to what it may be.
 *
 * In a fixed order and without repeats, so two rows that mean the same thing
 * are the same. An empty list is a real answer -- "my name and nothing else"
 * -- and is kept; something that is not a list at all means nobody chose, and
 * gets the default.
 */
export function cleanShares(input: unknown): SwapField[] {
  if (!Array.isArray(input)) return [...SWAP_DEFAULT];
  return SWAP_FIELDS.filter((f) => input.includes(f));
}

/**
 * A link somebody typed, or nothing.
 *
 * The same guard the slide decks use, for the same reason: this ends up in an
 * href on somebody else's page. A missing scheme is assumed to be https,
 * because a bare host resolves against our own domain and 404s; anything that
 * is not http(s) renders nothing.
 */
export function safeLink(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text || text.length > LINK_MAX) return null;
  const bareHost = /^(?!\/)[^\s:/]+\.[^\s:/]+(\/\S*)?$/;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text
    : bareHost.test(text) ? `https://${text}`
    : '';
  if (!candidate) return null;
  try {
    const u = new URL(candidate);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export type ProfileChecked =
  | { ok: true; fields: { name: string; organisation: string; role: string; phone: string; link: string | null; cv_link: string | null } }
  | { ok: false; errors: Record<string, string> };

export function validateProfile(input: unknown): ProfileChecked {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const errors: Record<string, string> = {};

  const name = text(b.name);
  if (!name) errors.name = 'A name is the one thing this needs.';
  else if (name.length > NAME_MAX) errors.name = `Keep the name under ${NAME_MAX} characters.`;

  const organisation = text(b.organisation);
  if (organisation.length > ORG_MAX) errors.organisation = `Keep this under ${ORG_MAX} characters.`;
  const role = text(b.role);
  if (role.length > ROLE_MAX) errors.role = `Keep this under ${ROLE_MAX} characters.`;
  const phone = text(b.phone);
  if (phone.length > PHONE_MAX) errors.phone = `Keep this under ${PHONE_MAX} characters.`;

  // A link that was typed but is not a web address is worth saying, rather
  // than silently dropping what somebody meant to share.
  const typedLink = text(b.link);
  const link = safeLink(typedLink);
  if (typedLink && !link) errors.link = 'That does not look like a web address.';

  // The CV is a link like any other, and gets the same guard: it ends up in
  // an href on a sponsor's screen.
  const typedCv = text(b.cv_link);
  const cv_link = safeLink(typedCv);
  if (typedCv && !cv_link) errors.cv_link = 'That does not look like a web address.';

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, fields: { name, organisation, role, phone, link, cv_link } };
}
