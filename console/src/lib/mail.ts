// The mail desk's small rules: which mail a person made, how long a release
// takes, and which tab a page belongs under.
//
// Pure, like nav.ts, and for the same reason.

import type { Page } from './nav.ts';

/**
 * Mail the system sent on its own account, as opposed to a campaign somebody
 * sat down and made.
 *
 * Both are rows in the same two tables and follow the same held, approved,
 * sent rules. The difference is who meant it: nobody creates "the welcome for
 * booking a36ad4a8" on purpose, and a list that mixes those with real
 * campaigns buries the ones a person has to decide about. On the day, every
 * resend from the desk is a campaign of one, and so is every welcome an
 * organiser sends again from somebody's page.
 *
 * Exact tags and exact prefixes only -- `me-link-reminder` would be a campaign
 * somebody made and must not vanish into this tab because of how it starts.
 */
export const isSystemTag = (tag: string): boolean =>
  tag === 'attendee-welcome'
  || tag === 'me-link'
  || isOneOff(tag)
  || /^job-\d+-/.test(tag);

/** A welcome sent again to one person: `attendee-welcome:<booking>:<ms>`. */
export const isWelcomeResend = (tag: string): boolean => tag.startsWith('attendee-welcome:');

/**
 * A mail sent to one person by somebody pressing a button on their page or at
 * the desk. Counted on one line each, never listed as standing mail.
 */
export const isOneOff = (tag: string): boolean => tag.startsWith('me-link:') || isWelcomeResend(tag);

/**
 * Whole minutes a release will take at a campaign's rate.
 *
 * Rounded up. It is told to somebody deciding whether to press the button, and
 * "about four minutes" for something still going at four and a half is the
 * wrong direction to be wrong in.
 */
export const minutesToSend = (held: number, perHour: number): number =>
  held <= 0 ? 0 : Math.max(1, Math.ceil((held / Math.max(1, perHour)) * 60));

export type MailTab = 'campaigns' | 'system' | 'log' | 'blocked';

/**
 * Which tab of the mail desk a page is, or null when it is not mail at all.
 *
 * The Welcome and Invite screens are not tabs -- they are reached from inside
 * one -- but they still light the Mail link and sit under the right tab.
 */
export const mailTabOf = (page: Page | string): MailTab | null =>
  page === 'campaigns' || page === 'invite' ? 'campaigns'
  : page === 'system' || page === 'welcome' ? 'system'
  : page === 'mail' ? 'log'
  : page === 'blocked' ? 'blocked'
  : null;

/**
 * Which of the menu's three links under Mail is lit for a page.
 *
 * Three links, four tabs: the log and the blocked list share "Log and
 * blocked", because a bounce is something you go looking for from the log.
 */
export const mailLinkOf = (page: Page | string): Page | null => {
  const tab = mailTabOf(page);
  return tab === null ? null : tab === 'campaigns' ? 'campaigns' : tab === 'system' ? 'system' : 'mail';
};

/** What the service says became of one mail it was asked to send now. */
export type Delivery = { state: 'sent' | 'off' | 'not-allowed' | 'failed' | 'queued'; error?: string; retry?: boolean };

/**
 * The words under a send button, once the service has answered.
 *
 * "Sent" only when the provider took it. Every other answer says where the
 * mail is now and what happens to it next, because "queued" on its own leaves
 * somebody at a desk wondering whether to press again. `bad` is a mail that
 * will not arrive without somebody doing something; `wait` is one that will.
 */
export function delivered(email: string, d: Delivery | undefined): { text: string; bad?: boolean; wait?: boolean } {
  switch (d?.state) {
    case 'sent':
      return { text: `Sent to ${email}.` };
    case 'off':
      return { text: `Not sent yet: sending is switched off on this server. It stays queued for ${email} and goes when sending is turned on.`, wait: true };
    case 'not-allowed':
      return { text: `Not sent: ${email} is not on this machine's allow-list, so mail to it is refused here.`, bad: true };
    case 'failed':
      return d.retry
        ? { text: `Not sent yet. The mail provider refused it: ${d.error ?? 'no reason given'}. It stays queued for ${email} and is tried again in about a minute.`, bad: true }
        : { text: `Not sent. The mail provider refused it: ${d.error ?? 'no reason given'}. It has been tried three times and is marked failed.`, bad: true };
    case 'queued':
      return { text: `Queued for ${email}. The mail provider has not answered yet, so it leaves shortly.`, wait: true };
    default:
      // A service from before this was answered. Queued is all that is known.
      return { text: `Queued for ${email}.`, wait: true };
  }
}
