// What the console offers somebody, and in what order.
//
// Pure on purpose. The console is two products sharing a login -- a mail desk
// for the weeks before and an event-day tool on the day itself -- and which
// one leads depends on the date. That is logic worth testing, and it cannot be
// tested while it lives inside a component.
//
// Nothing here decides access. A destination appears when the person holds the
// gate for it, by exactly the rules the old flat menu used; what changed is how
// the destinations are grouped and which four reach a phone's bottom bar.

export type Page =
  | 'overview' | 'attendees' | 'door' | 'bunches' | 'melink'
  | 'campaigns' | 'system' | 'welcome' | 'invite' | 'mail' | 'blocked'
  | 'jobs' | 'questions' | 'preferences' | 'feedback' | 'settings' | 'hunt' | 'stage' | 'sounddesk';

export type Item = {
  id: Page; label: string; count?: number;
  /**
   * Links drawn indented beneath this one on a wide screen. They are places
   * inside the same destination -- the mail desk's tabs -- so they never take
   * a slot of their own in a phone's bar.
   */
  children?: { id: Page; label: string; count?: number }[];
};

export type Phase = 'before' | 'day';
export type GroupId = 'before' | 'day' | 'admin';
export type Group = { id: GroupId; label: string; items: Item[] };
export type Nav = { top: Item[]; groups: Group[] };

/** The day itself, as a calendar date where the event is. */
export const EVENT_DATE = '2026-11-01';

/**
 * Which console leads today.
 *
 * By the calendar in Gandhinagar, not by the clock of whoever is looking: an
 * organiser checking from another timezone the night before is still "before".
 * Everything that is not the day is "before", including afterwards -- once the
 * doors close the mail desk is the half that matters again.
 */
export const phaseAt = (now: number = Date.now()): Phase =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(now)) === EVENT_DATE
    ? 'day' : 'before';

/**
 * Whole calendar days until the day, where the event is.
 *
 * Both ends are dates, not instants: "one day away" is true from midnight to
 * midnight in Gandhinagar, whatever the hour and wherever the reader is.
 */
export const daysAway = (now: number = Date.now()): number => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(now));
  return Math.round((Date.parse(`${EVENT_DATE}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
};

/** The countdown as the strip says it. */
export const countdown = (days: number): string =>
  days > 1 ? `T–${days} days` : days === 1 ? 'T–1 day' : days === 0 ? 'Today' : 'Done';

export function navFor(gates: string[], counts: { held?: number; jobs?: number } = {}): Nav {
  const has = (g: string) => gates.includes(g);
  const organiser = has('campaigns') || has('settings');

  const before: Item[] = [
    /*
     * One desk. It was five links -- Campaigns, Welcome, Invite to buy,
     * Everything sent, Blocked addresses -- and the same held mail could be
     * reached three ways. Welcome and Invite are still there, inside it.
     */
    ...(has('campaigns') ? ([{
      id: 'campaigns', label: 'Mail', count: counts.held,
      children: [
        { id: 'campaigns', label: 'Campaigns' },
        { id: 'system', label: 'Sent by the system' },
        { id: 'mail', label: 'Log and blocked' },
      ],
    }] as Item[]) : []),
    ...(has('campaigns') || has('medical') ? [{ id: 'preferences' as Page, label: 'Preferences' }] : []),
    ...(has('jobs') ? [{ id: 'jobs' as Page, label: 'Job board', count: counts.jobs }] : []),
    /*
     * ID cards into bunches of twenty, after printing and before the day (the
     * event-day design, 18 Oct). The organisers' team does it, so it is
     * offered to an organiser who also works the door; the route itself is the
     * door's gate.
     */
    ...(organiser && has('checkin') ? [{ id: 'bunches' as Page, label: 'ID card bunches' }] : []),
  ];

  const day: Item[] = [
    // The stage manager's (15 Oct): both screens in the hall, from one hand.
    ...(has('stage') ? [{ id: 'stage' as Page, label: 'Stage setup' }] : []),
    // The sound desk (23 Oct): the pads, the announcements, and making new ones.
    ...(has('stage') ? [{ id: 'sounddesk' as Page, label: 'Sound' }] : []),
    /*
     * The swag desk and the booths had screens here (a kit counter, a booth's
     * own page, the list of booths). The day runs without either, so they were
     * taken out of the console (the organiser, 5 Oct); AMS still answers at
     * their addresses, and nothing here asks it to.
     */
    ...(has('checkin') ? [{ id: 'door' as Page, label: 'Door' }] : []),
    ...(has('qa') || has('campaigns') ? [{ id: 'questions' as Page, label: 'Questions' }] : []),
    ...(has('campaigns') ? [{ id: 'feedback' as Page, label: 'Feedback' }] : []),
    ...(has('settings') || has('campaigns') ? [{ id: 'hunt' as Page, label: 'Hidden stops' }] : []),
  ];

  /*
   * Everybody, and one person at a time. For an organiser it sits at the top,
   * outside both groups, because it is wanted in September and on the day
   * alike -- and the Overview, where the list used to live, turns into the day
   * board on 1 November. For somebody who only works the door it follows the
   * Door (above): their account is for one job, and the list is for the quiet
   * moments beside it. Offered to the two gates the console already tells "you
   * can see every attendee"; what each may do there is decided on the screen
   * and, for real, by the routes.
   */
  const people: Item = { id: 'attendees', label: 'Attendees' };
  /*
   * "Their page" was a screen of its own here, for handing somebody their
   * link at the desk. Attendees does that for the person in hand now (the
   * mail, or the code to scan), so the link is gone from the menu (the
   * organiser, 4 Oct); the screen still answers at its address.
   */
  if (!organiser && has('checkin')) {
    day.splice(day.findIndex((it) => it.id === 'door') + 1, 0, people);
  } else if (!organiser && has('calls')) {
    // The call list (14 Oct) is work for the weeks before: find who has no size, call them.
    before.push(people);
  }

  return {
    top: organiser ? [{ id: 'overview', label: 'Overview' }, ...(has('checkin') || has('campaigns') || has('calls') ? [people] : [])] : [],
    groups: ([
      { id: 'before', label: 'Before the day', items: before },
      { id: 'day', label: 'On the day', items: day },
      { id: 'admin', label: 'Admin', items: has('settings') ? [{ id: 'settings' as Page, label: 'Who has access' }] : [] },
    ] as Group[]).filter((g) => g.items.length),
  };
}

export const allItems = (nav: Nav): Item[] => [...nav.top, ...nav.groups.flatMap((g) => g.items)];

/*
 * What goes under the thumb, most wanted first for each phase.
 *
 * On the day an organiser's phone wants the desks; in September it wants the
 * mail. Anything not named here keeps its menu order after the ones that are.
 */
const WANTED: Record<Phase, Page[]> = {
  day: ['stage', 'door', 'attendees', 'overview', 'questions', 'feedback'],
  before: ['overview', 'campaigns', 'preferences', 'jobs', 'door', 'attendees'],
};

/** How many destinations a bottom bar holds before the rest go under More. */
export const BAR_MAX = 5;

/**
 * The bottom bar on a phone.
 *
 * Up to five destinations fit and all show. Past that, four show and the rest
 * live behind More -- never a strip that scrolls sideways, which is how an
 * organiser's sixteen destinations came to show two and a half of themselves.
 */
export function barFor(nav: Nav, phase: Phase): { bar: Item[]; more: boolean } {
  const items = allItems(nav);
  const rank = (it: Item) => {
    const i = WANTED[phase].indexOf(it.id);
    return i < 0 ? WANTED[phase].length + items.indexOf(it) : i;
  };
  const sorted = [...items].sort((a, b) => rank(a) - rank(b));
  return sorted.length <= BAR_MAX
    ? { bar: sorted, more: false }
    : { bar: sorted.slice(0, BAR_MAX - 1), more: true };
}

/** A heading in the phone's More sheet, and what is under it. */
export type SheetGroup = { id: string; label: string; now: boolean; items: Item[] };

/**
 * What More holds on a phone: everything the bar does not, each exactly once.
 *
 * Grouped the way the wide menu is, today's group first. The links that sit
 * above both groups -- Overview, Attendees -- get a heading of their own.
 * They used to be folded into "Before the day", which filed Attendees under
 * the wrong phase on the day and, for an account with no before-the-day group
 * at all, left it nowhere.
 */
export function sheetFor(nav: Nav, phase: Phase): SheetGroup[] {
  const { bar } = barFor(nav, phase);
  const left = (items: Item[]) => items.filter((it) => !bar.some((b) => b.id === it.id));
  const groups = [...nav.groups].sort((a, b) => Number(b.id === phase) - Number(a.id === phase));
  return [
    { id: 'top', label: 'Any day', now: false, items: left(nav.top) },
    ...groups.map((g) => ({ id: g.id as string, label: g.label, now: g.id === phase, items: left(g.items) })),
  ].filter((g) => g.items.length);
}

/**
 * Whether a group starts folded on a wide screen.
 *
 * Only the big console folds. A door volunteer has three destinations, all "on
 * the day", and folding them away in September would leave an empty menu.
 */
export const folded = (nav: Nav, group: Group, phase: Phase, current: Page): boolean =>
  allItems(nav).length > 6
  && group.id !== 'admin'
  && group.id !== phase
  && !group.items.some((it) => it.id === current);
