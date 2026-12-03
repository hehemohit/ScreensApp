// Talking to AMS.
//
// Same origin in both development and production — Vite proxies /api to the
// service in dev, and the service serves this build in production — so the
// session cookie works identically in both and there is no CORS anywhere.

import type { Bunch, Counter } from '../../counter-rules.ts';
import type { BunchResult, BunchRow } from '../../bunches.ts';
import type { Delivery } from '@/lib/mail';
import type { CorrectedOk } from '@/lib/people';
import type { Stage as StageState, Cue, ScreenId, Rect, Aspect, Press, ScreenSettings, ScreenView, PollView, AgendaRow, PaPart } from '../../stage-rules.ts';
import type { PollDraft } from '../../poll-rules.ts';
export type { ScreenSettings, ScreenView };

export type MeLinkPerson = {
  booking_id: string; name: string; organisation: string; reg_status: string;
  /** Whether there is an address to mail. Never the address itself. */
  has_email: boolean; me_url: string; qr: string;
};

export type Stats = {
  registered: number; checked_in: number; cancelled: number;
  on_board: number; contactable: number; tiers: Record<string, number>;
  /** Booked, not cancelled, and with no address to mail. */
  no_address?: number;
};

export type TagRow = { tag: string; held: number; approved: number; sent: number; failed: number };

export type Progress = TagRow & {
  total: number; per_hour: number; hours_left: number | null; status: string;
};

export type Template = { key: string; title: string; subject: string; sendNote?: string; placeholders: string[] };
export type Campaign = { tag: string; template: string; subject: string; per_hour: number; status: string };
export type Connection = {
  id: number; label: string; sheet_id: string; tab_name: string;
  last_polled_at: string | null; last_row_seen: number;
  disconnected_at: string | null; last_error: string | null;
  campaign_tag: string | null; last_added: number;
};

export type MailRow = {
  id: number; email: string; name: string; tag: string; subject: string;
  state: 'held' | 'approved' | 'sent' | 'failed';
  attempts: number; created_at: string; sent_at: string | null; error: string | null;
};
export type Total = {
  tag: string; subject: string; held: number; approved: number;
  sent: number; failed: number; last_sent: string | null;
};

export type AmsUser = {
  id: number; email: string; name: string; gates: string[];
  disabled_at: string | null; last_login: string | null;
};

export type Suppression = { email: string; reason: string; detail: string | null; created_at: string };

export type Attendee = {
  booking_id: string; name: string; organisation: string; ticket_name: string;
  reg_status: 'registered' | 'cancelled' | 'checked_in';
  registered_at: string | null; checked_in_at: string | null; email: string | null;
  /** A DevFest account is connected; the kit is saved; the size, from either. */
  account?: boolean; kit?: boolean; tshirt_size?: string | null;
};
/** The list's filters; an empty one is off. */
export type RosterFilters = { status: '' | 'registered' | 'checked_in' | 'cancelled'; ticket: string; account: '' | 'yes' | 'no'; kit: '' | 'saved' | 'not'; size: string };

/** A line in somebody's mail: what it was, where it went, what became of it. */
export type PersonMail = {
  id: number; tag: string; subject: string; state: 'held' | 'approved' | 'sent' | 'failed';
  email: string; created_at: string; sent_at: string | null; approved_by: string | null; error: string | null;
};
/** One thing done to an attendee, by whom and when. */
export type PersonEntry = { action: string; by: string | null; at: string; detail: Record<string, any> };

/**
 * One attendee, cut by the service to what this account may see: the first
 * block for the door, `swag` for the kit desk too, `organiser` for organisers.
 */
export type Person = Attendee & {
  designation: string;
  tshirt_size: string | null; food: string | null; kit_answered: boolean;
  /** Their numbers: for an organiser and the call list only, never the door. */
  phone?: string | null; whatsapp?: string | null;
  /** Whether released mail leaves this server at all. */
  sending: boolean;
  swag?: { at: string | null; size: string | null };
  /** Their card in the networking game and whether they play: an organiser's only. */
  game?: { card: GameCard; plays: boolean };
  organiser?: {
    checked_in_by: string | null; swag_by: string | null;
    account: { email: string; bound_at: string; bound_by: string } | null;
    blocked: boolean; corrected: string[];
    mails: PersonMail[]; record: PersonEntry[];
  };
};
/** A card in the networking game (game-rules.ts). */
export type GameCard = 'speaker' | 'organiser' | 'partner' | 'guest' | 'advisor' | 'media' | 'creator' | 'crew' | 'attendee';
/** What a fix answers: done, or the reason it was not. */
type Fixed<T = {}> = ({ ok: true } & T) | { ok: false; reason: string };

export type ImportResult = {
  seen: number; written: number; skipped: number; noBookingId: number; reasons: string[];
};

export type WelcomeOverview = {
  tag: string;
  attendees: { attendees: number; with_email: number; consented: number; no_consent: number; unasked: number };
  mail: Record<string, number>;
  waiting: number;
  campaign: { status: string; per_hour: number } | null;
  recent: { email: string; state: string; sent_at: string | null; error: string | null }[];
};

export type CheckinResult = {
  ok: boolean; already?: boolean; reason?: string;
  /** Present on a successful check-in, so the door can offer their page. */
  booking_id?: string;
  name?: string; organisation?: string; ticket_name?: string; at?: string | null;
  tshirt_size?: string | null; food?: string | null;
  /** The counter a check-in came through, for a repeat scan's "came through C2" (null from the roster). */
  counter?: Counter | null;
  /** Where their ID card is, and the counters their ticket belongs to (the counters of 1 Nov). */
  bunch?: Bunch | null; counters?: Counter[];
  /** The kit, handed over at the counter: recorded by the scan, or waiting for a size. */
  kit?: { size: string | null; already: boolean; needs_size: boolean; at: string | null };
};

export type FeedbackWho = { name: string; organisation: string; submitted_at: string };
export type FeedbackScore = { average: number | null; count: number; spread: number[] };
export type FeedbackSummary = {
  responses: number;
  speaker: FeedbackScore;
  agenda: FeedbackScore;
  recommend: Record<'extremely_likely' | 'somewhat_likely' | 'neutral' | 'somewhat_unlikely' | 'extremely_unlikely', number>;
  liked: (FeedbackWho & { text: string })[];
  improve: (FeedbackWho & { text: string })[];
  want_speakers: (FeedbackWho & { text: string })[];
  want_topics: (FeedbackWho & { text: string })[];
  community: (FeedbackWho & { text: string })[];
  comments: (FeedbackWho & { text: string })[];
  testimonials: (FeedbackWho & { liked: string; photo_url: string })[];
  video: (FeedbackWho & { email: string; phone: string })[];
};

export type PrefsSummary = {
  attendees: number; answered: number; from_konfhub: number;
  sizes: Record<string, number>; no_size: number;
  foods: Record<string, number>; no_food: number;
  /** Counted, never listed: the question was asked for the percentages. */
  genders: Record<string, number>; age_bands: Record<string, number>;
  /** How many left a note. The notes live behind their own gate. */
  medical_notes: number;
  rows: {
    booking_id: string; name: string; organisation: string; ticket_name: string;
    tshirt_size: string | null; food: string | null; size_from: string | null; answered_at: string | null;
  }[];
};

export type MedicalNote = {
  booking_id: string; name: string; ticket_name: string;
  medical_note: string; answered_at: string | null;
};

export type JobStatus = 'pending' | 'approved' | 'rejected' | 'removed' | 'changes';
export type Job = {
  id: number; title: string; company: string; location: string;
  work_mode: string; job_type: string; experience: string; description: string; salary: string;
  apply_url: string; company_url: string; company_linkedin: string; company_logo: string;
  hr_email: string; hr_name: string; hr_phone: string;
  status: JobStatus; reject_reason: string; decided_by: string | null; decided_at: string | null;
  approved_at: string | null; created_at: string;
  submitter_ip: string; edited_by: string | null; edited_at: string | null; edit_count: number;
  /** The status link's token, and what the reviewer asked for while the status is 'changes'. */
  token: string; change_note: string;
};
export type JobMail = {
  tag: string; template: string; state: 'held' | 'approved' | 'sent' | 'failed';
  sent_at: string | null; error: string | null;
};
type Decided = { ok: boolean; error?: string };

export type ModeratorQuestion = {
  id: number; body: string; anonymous: boolean;
  session_slug: string | null; session_title: string | null;
  asked_at: string; state: 'new' | 'asked' | 'hidden';
  name: string; organisation: string;
};

export type StagePoll = PollView & { session_slug: string | null };
export type ConnectionEntry = {
  id: string;
  kind: 'console' | 'screen';
  screen: string;
  ip: string;
  local: boolean;
  preview: boolean;
  label: string;
  status: 'approved' | 'pending' | 'rejected';
  connectedAt: string;
  lastSeen: string;
};
export type ConnectionsSnapshot = {
  head: { host: string; port: number; pin?: string; lanUrls: string[] };
  connections: ConnectionEntry[];
  debugEvents?: { at: string; msg: string }[];
};

export type StageRead = {
  stage: StageState; version: number; cues: Cue[]; screens: Record<ScreenId, ScreenSettings>; screens_url: string; decks: Decks;
  /** The agenda and who speaks in each session, for the day's list. */
  agenda: AgendaRow[]; lineup: Record<string, { speakers: { name: string }[] }>;
};
/** Each session's deck: its pages and version, or why there is none (decks.ts). */
export type Decks = Record<string, { pages: number; v: string } | { error: string }>;
export type DeckFetched = { slug: string; ok: boolean; pages?: number; error?: string };
/** A screen's current link, to show again; `url` null for one made before links were kept. */
/** The screens' PIN (19 Oct): null until the organiser sets one. */
export type ScreenPinState = { pin: string | null; set_by?: string; set_at?: string };

/** Thrown with the status, so a 401 can log the screen out rather than alarm. */
/** An announcement made on the Sound page and kept in AMS. */
export type PaMade = { id: number; title: string; at: string; cat: string; parts: PaPart[]; length: number };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/ams${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body?.error ?? `http ${res.status}`);
  return body as T;
}

const post = <T>(path: string, body?: unknown) =>
  call<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

export const api = {
  me: () => call<{ email: string; name: string; gates: string[] }>('/me'),
  // The screens app's console (22 Oct): the app answers both itself and keeps the token from the page.
  appSignIn: (email: string, password: string) => post<{ email: string; name: string; gates: string[]; expires: string }>('/auth/app', { email, password }),
  appPinSignIn: (pin: string) => post<{ email: string; name: string; gates: string[]; expires: string }>('/auth/app/pin', { pin }),
  appSignOut: () => post<{ ok: true }>('/auth/app/out', {}),
  users: () => call<{ users: AmsUser[]; gates: string[] }>('/users'),
  addUser: (b: { email: string; name: string; password: string; gates: string[] }) =>
    post<{ ok: boolean; id?: number; error?: string }>('/users', b),
  setGates: (id: number, gates: string[]) =>
    post<{ ok: boolean; error?: string }>('/users/gates', { id, gates }),
  disableUser: (id: number, disabled: boolean) =>
    post<{ ok: boolean; error?: string }>('/users/disable', { id, disabled }),
  login: (email: string, password: string) =>
    post<{ ok: true; expires: string }>('/login', { email, password }),
  logout: () => post<{ ok: true }>('/logout'),

  stats: () => call<Stats>('/stats'),
  bunch: (counter: Counter, no: number, scan: string, move = false) => post<BunchResult>('/bunch', { counter, no, scan, move }),
  bunches: () => call<{ bunches: BunchRow[]; unbunched: { ticket_name: string; n: number }[] }>('/bunches'),
  invitees: () => call<{ n: number; rows: { name: string; organisation: string; at: string }[] }>('/invitees'),
  invitee: (name: string, organisation: string) =>
    post<{ ok: true; id: number; name: string } | { ok: false; reason: 'no-name' }>('/invitees', { name, organisation }),
  collectKit: (booking_id: string, size: string) =>
    post<{ ok: boolean; size?: string | null; reason?: string }>('/swag', { booking_id, size }),
  attendees: (q = '', offset = 0, limit = 50, f?: Partial<RosterFilters>) =>
    call<{ total: number; matched: number; rows: Attendee[]; tickets?: string[] }>(`/attendees?${new URLSearchParams({
      q, offset: String(offset), limit: String(limit),
      ...Object.fromEntries(Object.entries(f ?? {}).filter(([, v]) => v)),
    })}`),
  /** A scan; `counter` from the Door, so the kit is handed over with the card (the roster's own check-in sends none). */
  checkinScan: (scan: string, counter?: Counter | null) => post<CheckinResult>('/checkin', { scan, counter: counter ?? undefined }),
  feedback: () => call<FeedbackSummary>('/feedback/summary'),
  checkinBooking: (booking_id: string, counter?: Counter | null) => post<CheckinResult>('/checkin', { booking_id, counter: counter ?? undefined }),

  tags: () => call<{ tags: TagRow[] }>('/outbox'),
  progress: (tag: string) => call<Progress>(`/outbox?tag=${encodeURIComponent(tag)}`),
  release: (tag: string, limit = 0) => post<{ released: number }>('/outbox/release', { tag, limit }),
  hold: (tag: string) => post<{ held: number }>('/outbox/hold', { tag }),
  retry: (tag: string) => post<{ requeued: number }>('/outbox/retry', { tag }),

  mail: (f: { tag?: string; state?: string; q?: string; offset?: number; limit?: number } = {}) =>
    call<{ rows: MailRow[]; matched: number; totals: Total[]; by_day: { day: string; tag: string; n: number }[] }>(
      `/mail?${new URLSearchParams({
        tag: f.tag ?? '', state: f.state ?? '', q: f.q ?? '',
        offset: String(f.offset ?? 0), limit: String(f.limit ?? 100),
      })}`),

  welcome: () => call<WelcomeOverview>('/welcome'),
  welcomeBackfill: () => post<{ considered: number; queued: number }>('/welcome/backfill'),
  /* The export goes up as bytes, not JSON: it is a file. */
  welcomeImport: (file: File) =>
    call<{ imported: ImportResult; queued: { considered: number; queued: number } }>('/welcome/import', {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: file,
    }),

  suppressions: () => call<{
    rows: Suppression[];
    counts: { hardbounce: number; complaint: number; soft_bounced: number; total: number };
  }>('/suppressions'),
  unsuppress: (email: string) => post<{ removed: boolean }>('/suppressions/remove', { email }),
  feedSheet: (id: number, campaign_tag: string | null) => post<{ ok: true }>('/sheets/feed', { id, campaign_tag }),

  templates: () => call<Template[]>('/templates'),
  campaigns: () => call<{ campaigns: Campaign[] }>('/campaigns'),
  campaign: (tag: string) => call<Progress & Campaign>(`/campaigns?tag=${encodeURIComponent(tag)}`),
  createCampaign: (body: {
    tag: string; template: string; merge: Record<string, string>;
    per_hour: number; allow_fast_rate?: boolean;
  }) => post<{ ok: boolean; tag?: string; subject?: string; error?: string }>('/campaigns', body),
  fill: (body: { tag: string; from?: 'attendees' | 'prefs' | 'prefs-missing'; connection_id?: number; text?: string }) =>
    post<{ ok: boolean; seen?: number; skipped?: number; shared?: number; added?: number; error?: string }>('/campaigns/fill', body),

  sheets: () => call<{ connections: Connection[]; google: string | null }>('/sheets'),
  attachSheet: (body: { url: string; tab?: string; label?: string }) =>
    post<{ ok: boolean; id?: number; title?: string; tabs?: string[]; error?: string }>('/sheets/attach', body),
  pollSheet: (id: number) =>
    post<{ ok: boolean; rows?: unknown[]; skipped?: number; error?: string }>('/sheets/poll', { id }),
  removeSheet: (id: number) => post<{ ok: true }>('/sheets/remove', { id }),

  jobs: (status: JobStatus) => call<Job[]>(`/jobs/review?status=${status}`),
  jobCounts: () => call<Record<JobStatus, number>>('/jobs/counts'),
  prefs: () => call<PrefsSummary>('/prefs/summary'),
  day: () => call<DayBoard>('/day'),
  /* ---- one attendee ---- */
  person: (id: string) => call<Person>(`/attendees/detail?id=${encodeURIComponent(id)}`),
  /** The welcome mail, to this one person, whether or not they have had one. */
  resendWelcome: (booking_id: string) =>
    post<Fixed<{ email: string; tag: string; delivery?: Delivery }> & { sending: boolean }>('/welcome/resend', { booking_id }),
  undoCheckin: (booking_id: string) => post<Fixed<{ mail: 'removed' | 'sent' | 'none' }>>('/attendees/undo-checkin', { booking_id }),
  setGame: (booking_id: string, change: { card?: GameCard; plays?: boolean }) =>
    post<{ ok: true }>('/attendees/game', { booking_id, ...change }),
  setKit: (booking_id: string, kit: { tshirt_size?: string; food?: string }) =>
    post<Fixed<{ tshirt_size: string | null; food: string | null }>>('/attendees/kit', { booking_id, ...kit }),
  /** `allow_shared`: the organiser has been told another booking uses the address, and means it. */
  correctDetails: (booking_id: string, fields: { name?: string; organisation?: string; email?: string }, allow_shared = false) =>
    post<CorrectedOk | { ok: false; reason: string; others?: number; names?: string[] }>(
      '/attendees/details', { booking_id, ...fields, ...(allow_shared ? { allow_shared: true } : {}) }),
  unlinkAccount: (booking_id: string) => post<Fixed<{ email: string }>>('/attendees/unlink', { booking_id }),
  newLoginLink: (booking_id: string) => post<Fixed<{ mails_rewritten: number; mails_removed: number }>>('/attendees/new-link', { booking_id }),

  /** Find somebody at the desk, by badge code, booking id or part of a name. */
  meLink: (q: string) => call<{ people: MeLinkPerson[] }>(`/me-link?q=${encodeURIComponent(q)}`),
  /** Send their page again -- to the address on file, or one typed here. */
  resendMeLink: (booking_id: string, email?: string) =>
    post<{ ok: boolean; email?: string; reason?: string; delivery?: Delivery }>('/me-link/resend', { booking_id, email }),
  questionsToModerate: () => call<{ questions: ModeratorQuestion[] }>('/questions/moderate'),
  ratings: () => call<TalkRating[]>('/ratings'),
  setQuestionState: (id: number, state: 'asked' | 'hidden' | 'new') =>
    post<{ ok: boolean }>('/questions/state', { id, state }),
  /** Health data: only a `medical` holder gets past the gate on this one. */
  medicalNotes: () => call<{ notes: MedicalNote[]; delete_after: number }>('/prefs/medical'),
  deleteMedicalNotes: () => post<{ deleted: number }>('/prefs/medical/delete', {}),
  approveJob: (id: number) => post<Decided>('/jobs/approve', { id }),
  rejectJob: (id: number, reason: string) => post<Decided>('/jobs/reject', { id, reason }),
  askJob: (id: number, reason: string) => post<Decided>('/jobs/ask', { id, reason }),
  removeJob: (id: number) => post<Decided>('/jobs/remove', { id }),
  jobDetail: (id: number) => call<{ job: Job; mails: JobMail[] }>(`/jobs/detail?id=${id}`),
  /* Returns the body on failure too: a 422 carries per-field messages the form shows. */
  editJob: async (id: number, fields: Record<string, string>) => {
    const res = await fetch('/api/ams/jobs/edit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...fields, id }),
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body } as {
      status: number;
      body: { ok?: boolean; changed?: string[]; job?: Job; error?: string; fields?: Record<string, string> };
    };
  },

  deliveries: (limit = 20) =>
    call<{ id: number; received_at: string; event_type: string; booking_id: string; payload: unknown }[]>(
      `/deliveries?limit=${limit}`),

  /* ---- Hidden Stops ---- */
  hunt: () => call<HuntView>('/hunt/console'),
  huntState: (patch: { waves?: number[]; opens?: Partial<Record<'gates' | 'break' | 'lunch', string>>; closing?: string; void?: string[] }) =>
    post<HuntView>('/hunt/state', patch),
  huntMint: () => post<{ stop: string; code: string }[]>('/hunt/codes', {}),
  huntReplace: (stop: string) => post<{ ok: boolean; code: string }>('/hunt/codes/replace', { stop }),
  huntFlag: (show: boolean) => post<{ shown: boolean; code?: string; shown_at?: string }>('/hunt/flag', { show }),
  huntFinisher: (booking_id: string, what: 'at-steps' | 'given' | 'passed') => post<HuntView>('/hunt/finishers', { booking_id, what }),
  /* ---- the stage ---- */
  stage: () => call<StageRead>('/stage'),
  press: (p: Press) => post<{ ok: true; stage: StageState; version: number }>('/stage/press', p),
  // The Sound page (23 Oct): announcements made here, drafted and spoken by Gemini on the server.
  soundPa: () => call<{ items: PaMade[] }>('/sound/pa'),
  soundSave: (b: { title: string; at: string; cat: string; parts: PaPart[]; length: number; wav: string }) => post<{ ok: true; id: number }>('/sound/pa', b),
  soundDelete: (id: number) => call<{ ok: true }>(`/sound/pa/${id}`, { method: 'DELETE' }),
  soundDraft: (en: string) => post<{ ok: true; en: string; gu: string; hi: string }>('/sound/draft', { en }),
  soundSpeak: (text: string, lang: 'en' | 'gu' | 'hi') => post<{ ok: true; audio: string; mime: string }>('/sound/speak', { text, lang }),
  fetchDecks: () => post<{ results: DeckFetched[]; decks: Decks }>('/stage/decks/fetch', {}),
  stageQuestions: () => call<{ questions: ModeratorQuestion[] }>('/stage/questions'),
  setScreen: (s: { id: ScreenId; width: number; height: number; aspect: Aspect; seam_x: number; slide: Rect | null }) =>
    post<{ ok: true; screens: Record<ScreenId, ScreenSettings> }>('/stage/screens', s),
  previews: () => post<Record<ScreenId, string>>('/stage/previews'),
  screenPin: () => call<ScreenPinState>('/stage/pin'),
  setScreenPin: (pin?: string) => post<ScreenPinState>('/stage/pin', pin ? { pin } : {}),
  stageConnections: () => call<ConnectionsSnapshot>('/stage/connections'),
  approveConnection: (id: string) => post<ConnectionsSnapshot>('/stage/connections/approve', { id }),
  rejectConnection: (id: string) => post<ConnectionsSnapshot>('/stage/connections/reject', { id }),
  disconnectConnection: (id: string) => post<ConnectionsSnapshot>('/stage/connections/disconnect', { id }),
  testConnection: () => post<ConnectionsSnapshot>('/stage/connections/test', {}),
  polls: () => call<{ polls: StagePoll[] }>('/stage/polls'),
  createPoll: (b: PollDraft) => post<{ ok: true; id: number }>('/stage/polls', b),
  editPoll: (id: number, b: PollDraft) => post<{ ok: true }>('/stage/polls/edit', { id, ...b }),
  deletePoll: (id: number) => post<{ ok: true }>('/stage/polls/delete', { id }),
};

export type HuntStop = {
  id: string; n: number; name: string; where: 'line' | 'hall'; wave: number; opens: string | null; how: string;
  state: 'found' | 'open' | 'locked' | 'soon' | 'closed'; found_by: number; code: string | null; void: boolean;
};
export type HuntFinisher = {
  place: number; booking_id: string; name: string; organisation: string; badge_code: string; finished_at: string;
  at_steps_at: string | null; given_at: string | null; passed_at: string | null; standing: 'winner' | 'reserve' | 'finished';
};
/** Holds every website stop; the first ten are refunded by hand. Nothing on it is stored or marked. */
export type HuntLineFinisher = {
  place: number; booking_id: string; name: string; organisation: string; ticket_name: string; finished_at: string;
};
export type HuntView = {
  state: { waves: number[]; opens: Record<'gates' | 'break' | 'lunch' | 'flag', string>; closing: string; prizes_left: number; void: string[]; closed: boolean };
  stops: HuntStop[]; players: number; finishers: HuntFinisher[]; line_finishers: HuntLineFinisher[];
  /** People by how many of the counted stickers they hold: [{ held: 3, people: 41 }, ...]. */
  holding: { held: number; people: number }[];
  total: number; line: number; prizes: number; reserves: number;
  /** Off the record: the stop on no list, and how many moved their clock for it. */
  secrets: { id: string; name: string; found_by: number }[];
};

/* ---- the day on one board ------------------------------------------------- */
export type Stock = { size: string; left: number; given: number; of: number };
export type Need = {
  kind: 'help-desk' | 'swag' | 'questions' | 'stage';
  tag: string; head: string; meta: string; act: string; page: string; booking_id?: string;
};
export type DayBoard = {
  door: { in: number; of: number; last_at: string | null; invitees: number };
  kit: { given: number; of: number };
  questions: { waiting: number; talk: string | null };
  hunt: { refunds_left: number; prizes: number; finished: number; closing: string; flag_shown: boolean };
  stock: Stock[];
  needs: Need[];
  mail: { held: number; last_subject: string | null; last_at: string | null };
};

/** A talk's ratings, as totals only: nobody's name is ever attached. */
export type TalkRating = { slug: string; title: string; start_at: string; not_for_me: number; good: number; great: number; total: number };
