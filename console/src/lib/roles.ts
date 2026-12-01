// Roles, in words, over the gates AMS actually checks.
//
// AMS knows four gates. People think in roles: the organiser who can do
// everything, the volunteer on the door, the reviewer of job listings. A role
// is a name for a set of gates; anything else is shown as Custom, with its
// gates listed, rather than forced into a role it is not.

export type Role = 'Organiser' | 'Volunteer' | 'Reviewer' | 'Caller' | 'Stage manager' | 'Custom';

export const ROLES: { role: Exclude<Role, 'Custom'>; gates: string[]; what: string }[] = [
  { role: 'Organiser', gates: ['campaigns', 'checkin', 'settings', 'jobs'], what: 'Everything: mail, the door, the job board, and who has access.' },
  { role: 'Volunteer', gates: ['checkin'], what: 'The door only: scan badges and find people by name. No mail, no lists to export.' },
  { role: 'Reviewer', gates: ['jobs'], what: 'The job board only: approve, reject or take down listings.' },
  // The organiser, 14 October: people without a size get a call.
  { role: 'Caller', gates: ['calls'], what: 'The call list only: find who has no T-shirt size, call or WhatsApp them, and set their size and lunch. No mail, no lists to export.' },
  // The organiser, 15 October: one person runs both screens from their hand.
  { role: 'Stage manager', gates: ['stage', 'qa'], what: 'The two screens in the hall: the cues, a question on the wall, polls, announcements and blackout. Also reads and hides questions. No mail, no attendee list.' },
];

/** What each gate lets somebody do, spelled out for whoever hands it out. */
export const GATE_MEANS: Record<string, { label: string; what: string }> = {
  campaigns: { label: 'Mail', what: 'Create and fill campaigns, release mail, see everything sent and every attendee.' },
  checkin: { label: 'Door', what: 'Search the attendee list and check people in. No mailing.' },
  settings: { label: 'Who has access', what: 'Add and remove people, and change what they hold — including this.' },
  jobs: { label: 'Job board', what: 'Review job listings: approve, reject with a reason, or take a live one down.' },
  qa: {
    label: 'Questions',
    what: 'Read the questions attendees send during a talk, mark one asked, and hide a bad one. Cannot see the attendee list or send mail. Nobody has this unless you give it to them.',
  },
  stage: {
    label: 'Stage',
    what: 'Run the wall and the 360° screen: Go and Back through the day, put a question or a poll up, announce, black out. Cannot see the attendee list or send mail.',
  },
  calls: {
    label: 'Call list',
    what: 'See attendees’ phone numbers, call or WhatsApp them, and set their T-shirt size and lunch. Cannot send mail or change anything else. The door does not get the numbers.',
  },
  medical: {
    label: 'Medical notes',
    what: 'Read what attendees told us about medical conditions, and the list for the first-aid team. Nobody has this unless you give it to them, and the notes are deleted a week after the event.',
  },
};

/**
 * Gates AMS still knows and the console no longer hands out: the swag desk's
 * and a booth's. Their screens were taken out (5 Oct), so there is nothing an
 * account holding only one of them could open.
 */
export const RETIRED_GATES = ['swag', 'booth'];
export const offered = (gates: string[]) => gates.filter((g) => !RETIRED_GATES.includes(g));

const same = (a: string[], b: string[]) => a.length === b.length && a.every((g) => b.includes(g));

/** The role a set of gates is, exactly; Custom when it is not one of the three. */
export function roleOfGates(gates: string[]): Role {
  return ROLES.find((r) => same(r.gates, gates))?.role ?? 'Custom';
}

/**
 * How the signed-in person is addressed in the sidebar: the nearest role, so
 * somebody holding mail but not the job board still reads as an organiser.
 */
export function roleOf(gates: string[]): string {
  const has = (g: string) => gates.includes(g);
  if (has('campaigns') || has('settings')) return 'Organiser';
  if (has('checkin') && !has('jobs')) return 'Volunteer';
  if (has('jobs') && !has('checkin')) return 'Reviewer';
  if (has('calls')) return 'Caller';
  if (has('stage')) return 'Stage manager';
  return 'Team';
}
