// The words the Attendees screen says about one person.
//
// Kept apart from the components so they can be tested as sentences: what a
// record line reads as, what a refusal means, what a correction did. A screen
// that acts on a real person's booking is mostly its wording, and the wording
// is where "sent" was once said of a mail that had not left.

import { isWelcomeResend } from './mail.ts';

export type Entry = { action: string; by: string | null; at: string; detail: Record<string, any> };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "name", "name and address", "name, organisation and address". */
export const listOf = (words: string[]): string =>
  (words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* Why a thing was not done, in the words of somebody standing next to you. */
export const WHY: Record<string, string> = {
  'not-found': 'This booking is no longer there.',
  cancelled: 'This booking is cancelled, so nothing is sent to it or changed on it.',
  'no-address': 'There is no address on this booking. Add one under Their details first.',
  'bad-address': 'That does not look like an email address.',
  blocked: 'Mail to this address is blocked: it bounced or was marked as spam. Allow it again under Mail, Blocked, or correct the address.',
  'no-template': 'The template for this mail is missing on this server, so nothing was queued. Trying again will not help; tell whoever runs the server.',
  'no-ticket-name': 'This booking has no ticket name, which the welcome prints. Nothing was queued.',
  'too-soon': 'This was asked for less than a minute ago. Wait a minute before sending another.',
  'too-many': 'Too many mails have been sent by hand in the last hour, so this one was not queued. Wait a few minutes. At the desk, show them the code instead.',
  'not-queued': 'Nothing was queued. Try again.',
  'not-checked-in': 'They are not checked in.',
  'kit-given': 'A kit has already been handed to them, so the check-in stays. Attendance and the kit count have to agree.',
  'bad-size': 'That is not a size we have.',
  'bad-food': 'That is not a lunch we have.',
  'no-change': 'Nothing is different from what is already saved.',
  'bad-name': 'A name cannot be blank, longer than 120 characters, or hold characters that do not print.',
  'bad-organisation': 'That organisation is too long, or holds characters that do not print.',
  'not-linked': 'No account is linked to this booking.',
  'no-size': 'Pick the size being handed over.',
  'shared-address': 'Another booking already uses that address.',
};
export const why = (reason: string | undefined, fallback = 'That did not work. Try again.'): string => WHY[reason ?? ''] ?? fallback;

/** What a mail's state is called in a sentence, or nothing when the mail is not in the log. */
const became = (state: unknown): string =>
  (state === 'sent' ? ': sent' : state === 'failed' ? ': failed' : state === 'approved' || state === 'held' ? ': queued, not sent yet' : '');

const who = (by: string | null): boolean => !!by && (by.startsWith('self:') || by.startsWith('account:'));

/** What an undo did to the check-in mail, as a sentence to follow "Check-in undone". */
const mailAfterUndo = (mail: unknown): string =>
  (mail === 'removed' ? ' Their check-in mail had not left and was removed.'
    : mail === 'sent' ? ' Their check-in mail had already left; it only carries their own page.' : '');

export const undoneText = (mail: unknown): string => `Check-in undone. They are booked again.${mailAfterUndo(mail)}`;

const lunch = (food: unknown): string => (food === 'jain' ? 'Jain lunch' : food === 'regular' ? 'Regular lunch' : 'no lunch');

/** One line of the record, in plain words. */
export function entryText(e: Entry): string {
  const d = e.detail ?? {};
  switch (e.action) {
    // Written when the mail is queued, so what became of it is read from the mail.
    case 'welcome': return `Welcome mail by hand, to ${d.email ?? 'them'}${became(d.mail)}`;
    case 'login-link': return who(e.by)
      ? `Login link they asked for, to ${d.email ?? 'them'}${became(d.mail)}`
      : `Login link, to ${d.email ?? 'them'}${became(d.mail)}`;
    case 'checkin': return 'Checked in';
    case 'kit-given': return `Kit handed over${d.size ? `, size ${d.size}` : ''}`;
    case 'undo-checkin': {
      const made = d.was_by ? ` (it was made by ${d.was_by})` : '';
      const mail = mailAfterUndo(d.mail);
      return mail ? `Check-in undone${made}.${mail.replace('; it only carries their own page', '')}` : `Check-in undone${made}`;
    }
    case 'kit': return `Kit corrected from ${d.from?.tshirt_size ?? 'no size'}, ${lunch(d.from?.food)} to ${d.to?.tshirt_size ?? 'no size'}, ${lunch(d.to?.food)}`;
    case 'details': {
      const what = Object.entries(d.changed ?? {})
        .map(([k, v]: [string, any]) => `${k === 'email' ? 'address' : k} from “${v?.from ?? 'nothing'}” to “${v?.to}”`).join('; ');
      const mail = [
        d.mails_moved ? `${plural(d.mails_moved, 'waiting mail')} moved to the new address` : '',
        d.mails_removed ? `${d.mails_removed} removed` : '',
      ].filter(Boolean).join('; ');
      return mail ? `Corrected ${what}. ${mail}.` : `Corrected ${what}`;
    }
    case 'unlink': return `Account ${d.email ?? ''} unlinked`;
    case 'new-link': {
      const mail = [
        d.mails_rewritten ? `${plural(d.mails_rewritten, 'waiting mail')} now ${d.mails_rewritten === 1 ? 'carries' : 'carry'} it` : '',
        d.mails_removed ? `${d.mails_removed} to another address removed` : '',
      ].filter(Boolean).join('; ');
      return mail ? `New login link issued. ${mail}.` : 'New login link issued';
    }
    default: return e.action;
  }
}

/** What a mail in somebody's list is, by its tag. The pill beside it says what became of it. */
export const mailName = (m: { tag: string; subject: string }): string =>
  (isWelcomeResend(m.tag) ? 'Welcome, by hand'
    : m.tag === 'attendee-welcome' ? 'Welcome, on booking'
    : m.tag.startsWith('me-link:') ? 'Login link, by hand'
    : m.tag === 'me-link' ? 'Login link, on check-in'
    : m.subject || m.tag);

export type CorrectedOk = {
  ok: true; changed: string[]; mails_moved: number; mails_removed: number;
  queued_to_old: number; delivered_to_old: number; account: string | null; shared_with: number;
};

/**
 * What a saved correction did, said once.
 *
 * The first sentence is the save. The rest is what happened to their mail
 * and what the organiser still has to do, each only when there is something
 * to say. `warn` when a thing is left that the save could not do for them.
 */
export function correctedText(r: CorrectedOk): { text: string; warn: boolean } {
  const out = [`Saved. KonfHub will no longer overwrite ${r.changed.length === 1 ? 'it' : 'them'}.`];
  if (r.mails_moved) {
    out.push(`${plural(r.mails_moved, 'waiting mail')} that ${r.mails_moved === 1 ? 'carries' : 'carry'} their login link now ${r.mails_moved === 1 ? 'goes' : 'go'} to the new address.`);
  }
  if (r.mails_removed) {
    out.push(`${plural(r.mails_removed, 'waiting mail')} to the old address ${r.mails_removed === 1 ? 'was' : 'were'} removed; send the welcome again from Mail, above, if they still need it.`);
  }
  if (r.queued_to_old) {
    out.push(`${plural(r.queued_to_old, 'other mail')} with no link of theirs in it ${r.queued_to_old === 1 ? 'is' : 'are'} still queued to the old address and will go there.`);
  }
  if (r.delivered_to_old) {
    out.push(`${plural(r.delivered_to_old, 'mail')} already delivered to the old address ${r.delivered_to_old === 1 ? 'carries' : 'carry'} their login link and cannot be recalled. Issue a new login link below to stop it working.`);
  }
  if (r.account) out.push(`${r.account} still holds this booking as a signed-in account. Unlink it below if that is the wrong person.`);
  if (r.shared_with) out.push(`${plural(r.shared_with, 'other booking')} ${r.shared_with === 1 ? 'uses' : 'use'} this address too.`);
  return { text: out.join(' '), warn: !!(r.delivered_to_old || r.account) };
}

/** What issuing a new link did. */
export function newLinkText(r: { mails_rewritten: number; mails_removed: number }): string {
  const out = ['New link issued. The old one no longer opens.'];
  if (r.mails_rewritten) out.push(`${plural(r.mails_rewritten, 'mail')} still waiting to leave now ${r.mails_rewritten === 1 ? 'carries' : 'carry'} the new link.`);
  if (r.mails_removed) out.push(`${plural(r.mails_removed, 'waiting mail')} to another address ${r.mails_removed === 1 ? 'was' : 'were'} removed.`);
  out.push('Send it to them from Mail, above.');
  return out.join(' ');
}
