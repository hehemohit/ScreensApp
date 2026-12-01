// The Stage screen's panels, each one job.

import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type DeckFetched, type Decks, type ScreenPinState, type ScreenSettings, type StageRead } from '@/api';
import {
  ANNOUNCEMENT_MAX, EVERYWHERE, MANUAL_MAX, NOTE_MAX, PARTS, noteTone, RAFFLE_MAX, RING_MODES, SCREEN_IDS, holdModeAt,
  type Aspect, type Cue, type EverywhereScene, type Hold, type Part, type Press, type RingMode, type SceneryScreen, type ScreenId, type Stage, type WallScene,
} from '../../../stage-rules.ts';
import { Button, Field, Input, Panel } from '@/components/ui/primitives';
import { clock, inMinutes, todayAt, previewSrc, localScreens, localAms } from '@/lib/stage';
import { releaseCounts } from '../../../feedback-rules.ts';

type Send = (p: Press) => Promise<boolean>;

export const SCENE_LABEL: Record<WallScene, string> = {
  test: 'Test card', walkin: 'Walk-in', countdown: 'Countdown', opener: 'Opener',
  talk: 'Talk', break: 'Break', sponsors: 'Sponsors', community: 'Community partners', logo: 'Logo', close: 'Close', ambient: 'Ambient',
  raffle: 'Raffle race', flag: 'Green Flag', networking: 'Networking leaderboard', numbers: 'Networking in numbers',
  welcome: 'Welcome Screen',
};
const RING_LABEL: Record<RingMode, string> = {
  auto: 'Auto', poll: 'Poll result', leaderboard: 'Hidden Stops', sponsors: 'Partners', countdown: 'Countdown',
  'sponsors-countdown': 'Partners and countdown', 'talk-sponsors': 'Speaker and partners', networking: 'Networking',
};
const SCREEN_NAME: Record<ScreenId, string> = { wall: 'The wall', ring: 'The 360°', speaker: 'The speaker\'s screen', tv: 'The LED TVs', podium: 'The podium' };

/* ---- the day ---------------------------------------------------------------- */

const PART_LABEL: Record<Part, string> = { morning: 'Morning', lunch: 'Lunch', jamming: 'Jamming', 'high-tea': 'High tea' };

/**
 * A part of the day, one press for every screen (the event-day design, 18 Oct):
 * the wall's loop or scene, the 360° and the TVs on the part's rotation. The
 * morning and lunch count down to a time; nothing moves on by itself.
 */
export function PartsPanel({ stage, send }: { stage: Stage; send: Send }) {
  const [morning, setMorning] = useState('10:00');
  const [lunch, setLunch] = useState('14:30');
  const now = Date.now();
  const on = (part: Part) => {
    const p = PARTS[part];
    return holdModeAt(stage.ring, now) === p.hold && (p.loop ? JSON.stringify(stage.loop) === JSON.stringify(p.loop) : !stage.loop && stage.scene === p.scene);
  };
  const go = (part: Part, time: string | null) => send({ do: 'part', part, target: time ? todayAt(time) : null });
  return (
    <Panel title="Parts of the day" help="Every screen at once. The wall's loop turns by itself until the next press.">
      <div className="grid gap-3 px-4 py-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Morning, counting to"><Input type="time" value={morning} onChange={(e) => setMorning(e.target.value)} /></Field>
          <Button variant={on('morning') ? 'outline' : 'default'} disabled={!morning} onClick={() => void go('morning', morning)}>{PART_LABEL.morning}</Button>
          <Field label="Lunch, counting to"><Input type="time" value={lunch} onChange={(e) => setLunch(e.target.value)} /></Field>
          <Button variant={on('lunch') ? 'outline' : 'default'} disabled={!lunch} onClick={() => void go('lunch', lunch)}>{PART_LABEL.lunch}</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['jamming', 'high-tea'] as Part[]).map((p) => (
            <Button key={p} variant={on(p) ? 'outline' : 'default'} onClick={() => void go(p, null)}>{PART_LABEL[p]}</Button>
          ))}
        </div>
      </div>
    </Panel>
  );
}

const RAFFLE_MAX_KEY = 'df26-raffle-max';

/** The raffle: the number pulled from the bin decides; the wall races to it. */
export function RafflePanel({ stage, send }: { stage: Stage; send: Send }) {
  const [number, setNumber] = useState('');
  const [max, setMax] = useState(() => { try { return localStorage.getItem(RAFFLE_MAX_KEY) || '1200'; } catch { return '1200'; } });
  const n = Number(number), m = Number(max);
  const valid = Number.isInteger(n) && Number.isInteger(m) && n >= 1 && m >= n && m <= RAFFLE_MAX;
  const start = () => {
    try { localStorage.setItem(RAFFLE_MAX_KEY, String(m)); } catch { /* this session only */ }
    void send({ do: 'raffle', number: n, max: m });
  };
  return (
    <Panel title="Raffle" help={stage.raffle ? `On the wall: ticket ${stage.raffle.number}.` : 'Type the number on the ticket pulled from the bin, then start the race.'}>
      <div className="flex flex-wrap items-end gap-2 px-4 py-3">
        <Field label="Ticket number"><Input inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Highest number on a ticket"><Input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} /></Field>
        <Button variant="primary" disabled={!valid} onClick={start}>Start the race</Button>
      </div>
    </Panel>
  );
}

/** The Hidden Stops Green Flag: its code on the wall, once, whenever the stage manager chooses. */
export function FlagPanel({ stage, send }: { stage: Stage; send: Send }) {
  const show = () => {
    if (!window.confirm('Show the Green Flag on the wall? Its code goes up, and the hunt counts it as shown. Any other scene takes it off the wall; only the Hunt page retires its code.')) return;
    void send({ do: 'flag', code: '' });
  };
  return (
    <Panel title="Hidden Stops Green Flag" help={stage.flag ? `On the wall now: ${stage.flag}.` : 'The hunt\'s last stop, shown from the stage.'}>
      <div className="px-4 py-3">
        <Button variant={stage.scene === 'flag' ? 'outline' : 'default'} onClick={show}>Show the Green Flag on the wall</Button>
      </div>
    </Panel>
  );
}

/* ---- the feedback form --------------------------------------------------------- */

/**
 * The attendees' feedback form, released after the closing note (the event-day
 * design, Part 5). Nothing on the screens moves; the phones learn it within a
 * few seconds. It opens by itself at midnight if nobody presses this, and
 * closes at the end of 8 November.
 */
export function FeedbackPanel({ stage, send }: { stage: Stage; send: Send }) {
  const open = () => {
    if (!window.confirm('Open the feedback form on every attendee\'s page? Do it after the closing note. Sending it unlocks their certificate.')) return;
    void send({ do: 'feedback', open: true });
  };
  const close = () => {
    if (!window.confirm('Close the feedback form again? Only if it was opened by mistake.')) return;
    void send({ do: 'feedback', open: false });
  };
  // A release pressed before the day (a rehearsal) opens nothing, then or on the day.
  const counts = !!stage.feedback && releaseCounts(Date.parse(stage.feedback));
  return (
    <Panel title="Feedback form" help={counts
      ? `Open on attendees' pages since ${clock(stage.feedback!)}. It closes by itself at the end of 8 November.`
      : stage.feedback ? 'Pressed before the day, so it opens nothing. Open it after the closing note on the day.'
      : 'Open it after the closing note. If nobody does, it opens by itself at midnight.'}>
      <div className="flex items-center gap-3 px-4 py-3">
        {!counts && <Button onClick={open}>Open the feedback form</Button>}
        {stage.feedback && <Button variant="outline" onClick={close}>Close it again</Button>}
      </div>
    </Panel>
  );
}

/* ---- the slides -------------------------------------------------------------- */

/**
 * This talk's deck (the event-day design, Part 3): the slide, Back and Next
 * beside the speaker's clicker, and the window switched between the slides
 * and the speaker's laptop.
 */
export function SlidesPanel({ stage, decks, send }: { stage: Stage; decks: Decks; send: Send }) {
  const onTalk = stage.scene === 'talk';
  const deck = onTalk && stage.slug ? decks[stage.slug] : undefined;
  const pages = deck && 'pages' in deck ? deck.pages : 0;
  const help = !onTalk ? 'Slides run on a talk.'
    : !stage.slug ? 'A talk typed by hand has no deck: the window shows the laptop.'
    : !deck ? 'No deck collected for this talk: the window shows the laptop.'
    : !pages ? `No slides for this talk: ${'error' in deck ? deck.error : 'not fetched yet'}. The window shows the laptop.`
    : stage.laptop ? 'The window shows the speaker\'s laptop.'
    : `Slide ${stage.slide} of ${pages}. The speaker\'s clicker moves it; so do Page Down and Page Up here.`;
  return (
    <Panel title="Slides" help={help}>
      {onTalk && pages > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <Button variant="outline" onClick={() => void send({ do: 'slide', to: 'prev', pages: 0 })} disabled={stage.laptop || stage.slide <= 1}>Slide back</Button>
          <span className="fig min-w-[5.5rem] text-center text-[14px]">{stage.slide} / {pages}</span>
          <Button variant="outline" onClick={() => void send({ do: 'slide', to: 'next', pages: 0 })} disabled={stage.laptop || stage.slide >= pages}>Next slide</Button>
          <span className="flex-1" />
          <Button variant={stage.laptop ? 'outline' : 'default'} onClick={() => void send({ do: 'laptop', on: false })}>Slides</Button>
          <Button variant={stage.laptop ? 'default' : 'outline'} onClick={() => void send({ do: 'laptop', on: true })}>Laptop</Button>
        </div>
      )}
      {onTalk && !pages && (
        <div className="px-4 py-3 text-[13px] text-[var(--ink-2)]">The vendor keeps the laptop's feed under the page.</div>
      )}
    </Panel>
  );
}

/** Every session's deck fetched from its link: after the last change to a link, and again when a speaker sends a new version. */
export function DecksPanel({ onFetched }: { onFetched: (decks: Decks) => void }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<DeckFetched[] | null>(null);
  const [failed, setFailed] = useState('');
  const run = async () => {
    setBusy(true);
    setFailed('');
    try {
      const r = await api.fetchDecks();
      setResults(r.results);
      onFetched(r.decks);
    } catch (e) {
      setFailed(e instanceof ApiError ? `The fetch did not run (${e.status}).` : 'The fetch did not run.');
    } finally {
      setBusy(false);
    }
  };
  const good = results?.filter((r) => r.ok).length ?? 0;
  return (
    <Panel title="Decks" count={results?.length} help="Each session's slides link, from the CMS. Fetch after the last link changes, and again when a speaker sends a new version.">
      <div className="grid gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Button onClick={() => void run()} disabled={busy}>{busy ? 'Fetching the decks' : 'Fetch the decks'}</Button>
          {results && <span className="text-[13px] text-[var(--ink-2)]">{results.length === 0 ? 'No session has a slides link yet.' : `${good} of ${results.length} fetched.`}</span>}
        </div>
        {failed && <p role="alert" className="text-[13px] font-semibold text-[var(--broken)]">{failed}</p>}
        {results && results.length > 0 && (
          <ul className="grid gap-1 text-[13px]">
            {results.map((r) => (
              <li key={r.slug} className="flex gap-3">
                <span className="min-w-0 flex-1 truncate">{r.slug}</span>
                <span className={r.ok ? 'text-[var(--ink-2)]' : 'font-semibold text-[var(--broken)]'}>{r.ok ? `${r.pages} slides` : r.error}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

export function CuesPanel({ cues, stage, send }: { cues: Cue[]; stage: Stage; send: Send }) {
  const on = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { on.current?.scrollIntoView({ block: 'nearest' }); }, [stage.cue]);
  return (
    <Panel title="The day" count={cues.length} help="Tap a cue to jump to it. Go and Back are at the bottom.">
      <div className="max-h-[22rem] overflow-y-auto">
        {cues.map((c) => {
          const current = c.key === stage.cue;
          return (
            <button key={c.key} ref={current ? on : undefined} type="button" onClick={() => void send({ do: 'cue', key: c.key })}
              className={`flex w-full items-center gap-3 border-b px-4 py-2.5 text-left last:border-b-0 ${current ? 'bg-[var(--held-bg)] font-semibold' : ''}`}>
              <span className="w-24 shrink-0 text-[12px] text-[var(--ink-3)]">{SCENE_LABEL[c.scene]}</span>
              <span className="min-w-0 flex-1 truncate text-[14px]">{c.label}</span>
              {c.target && <span className="fig text-[12px] text-[var(--ink-3)]">{clock(c.target)}</span>}
              {current && <span className="text-[12px] text-[var(--ink-2)]">On now</span>}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

/* ---- every screen at once ------------------------------------------------------ */

const EVERYWHERE_LABEL: Record<EverywhereScene, string> = {
  logo: 'Logo', ambient: 'Ambient', walkin: 'Walk-in', sponsors: 'Partners', close: 'Close', countdown: 'Countdown',
};

/**
 * One press for every screen: the wall's scene, and the 360° and the TVs on
 * the same thing with it. Follow the wall lets the two boards go back to
 * running by themselves after.
 */
export function EverywherePanel({ stage, send }: { stage: Stage; send: Send }) {
  const [time, setTime] = useState('');
  const now = Date.now();
  const following = holdModeAt(stage.ring, now) === 'auto' && holdModeAt(stage.tv ?? { mode: 'auto', until: null }, now) === 'auto';
  const on = (s: EverywhereScene) => stage.scene === s && !stage.cue && holdModeAt(stage.ring, now) === EVERYWHERE[s] && holdModeAt(stage.tv ?? { mode: 'auto', until: null }, now) === EVERYWHERE[s];
  const put = (scene: EverywhereScene, target: string | null = null) => send({ do: 'everywhere', scene, target });
  return (
    <Panel title="Every screen at once" help={following ? 'The 360° and the TVs are following the wall.' : 'The 360° or the TVs are held on something. Follow the wall lets them go.'}>
      <div className="grid gap-3 px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(EVERYWHERE) as EverywhereScene[]).filter((s) => s !== 'countdown').map((s) => (
            <Button key={s} size="sm" variant={on(s) ? 'outline' : 'default'} onClick={() => void put(s)}>{EVERYWHERE_LABEL[s]}</Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Count down everywhere, minutes"><Input value={time} inputMode="numeric" maxLength={3} placeholder="10" className="w-24" onChange={(e) => setTime(e.target.value.replace(/\D/g, ''))} /></Field>
          <Button disabled={!inMinutes(Number(time))} onClick={() => void put('countdown', inMinutes(Number(time)))}>Count down</Button>
          <span className="flex-1" />
          <Button disabled={following} onClick={() => void send({ do: 'follow' })}>Follow the wall</Button>
        </div>
      </div>
    </Panel>
  );
}

/* ---- by hand ------------------------------------------------------------------ */

export function HandPanel({ stage, send }: { stage: Stage; send: Send }) {
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [speaker, setSpeaker] = useState('');
  // How long a hand-put talk runs, so the speaker's screen counts down what is left (23 Oct).
  const [minutes, setMinutes] = useState('10');
  const mins = /^\d{1,3}$/.test(minutes) && +minutes >= 1 && +minutes <= 180 ? +minutes : null;
  const put = (scene: WallScene, extra: { target?: string; title?: string; speaker?: string; minutes?: number } = {}) =>
    send({ do: 'scene', scene, slug: null, target: extra.target ?? null, title: extra.title ?? '', speaker: extra.speaker ?? '', ...(extra.minutes ? { minutes: extra.minutes } : {}) });
  return (
    <Panel title="By hand" help="Anything that is not on the day's list: a scene, a countdown to a time, a talk the agenda does not have.">
      <div className="grid gap-3 px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {(['walkin', 'ambient', 'logo', 'sponsors', 'break', 'opener', 'close', 'test'] as WallScene[]).map((s) => (
            <Button key={s} size="sm" variant={stage.scene === s && !stage.cue ? 'outline' : 'default'} onClick={() => void put(s)}>{SCENE_LABEL[s]}</Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Count down, minutes"><Input value={time} inputMode="numeric" maxLength={3} placeholder="10" className="w-24" onChange={(e) => setTime(e.target.value.replace(/\D/g, ''))} /></Field>
          <Button disabled={!inMinutes(Number(time))} onClick={() => void put('countdown', { target: inMinutes(Number(time)) })}>Count down</Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="A talk the agenda does not have"><Input value={title} maxLength={MANUAL_MAX} placeholder="Title" onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Speaker"><Input value={speaker} maxLength={MANUAL_MAX} placeholder="Name" onChange={(e) => setSpeaker(e.target.value)} /></Field>
          <Field label="Minutes"><Input value={minutes} inputMode="numeric" maxLength={3} className="w-20" onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} /></Field>
          <Button disabled={!title.trim() || !mins} onClick={() => void put('talk', { title, speaker, minutes: mins ?? undefined })}>Put it up</Button>
        </div>
      </div>
    </Panel>
  );
}

/* ---- the 360° and the LED TVs ----------------------------------------------------- */

/**
 * A departure board's panel: the ring's or the TVs', which run the same board
 * on holds of their own. Its mode, and whether the rail scenery -- the wires,
 * the track, the Express -- runs under it.
 */
function BoardPanel({ title, screen, hold, scenery, send }: { title: string; screen: SceneryScreen; hold: Hold; scenery: boolean; send: Send }) {
  const mode = holdModeAt(hold, Date.now());
  const help = mode === 'auto'
    ? 'Running by itself: now and next, then the poll result, Hidden Stops, on board and partners in turn.'
    : `Held on ${RING_LABEL[mode]}${hold.until ? ` until ${clock(hold.until)}` : ''}. Auto lets it go.`;
  return (
    <Panel title={title} help={help}>
      <div className="grid gap-3 px-4 py-3">
        <div className="stage-seg" role="group" aria-label={`${title}: what it shows`}>
          {RING_MODES.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m}
              onClick={() => void send(screen === 'tv' ? { do: 'tv', mode: m } : { do: 'ring', mode: m })}>{RING_LABEL[m]}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={scenery} onChange={() => void send({ do: 'scenery', screen, on: !scenery })} />
          Rail scenery: the wires, the track and the Express along the foot
        </label>
      </div>
    </Panel>
  );
}

export function RingPanel({ stage, send }: { stage: Stage; send: Send }) {
  return <BoardPanel title="The 360°" screen="ring" hold={stage.ring} scenery={stage.scenery?.ring ?? true} send={send} />;
}

/** The LED TVs about the venue: one link on every TV, on a hold of their own. A poll's result goes onto them as onto the ring. */
export function TvPanel({ stage, send }: { stage: Stage; send: Send }) {
  return <BoardPanel title="The LED TVs" screen="tv" hold={stage.tv ?? { mode: 'auto', until: null }} scenery={stage.scenery?.tv ?? true} send={send} />;
}

/* ---- an announcement ------------------------------------------------------------ */

export function AnnouncePanel({ stage, send }: { stage: Stage; send: Send }) {
  const [text, setText] = useState('');
  return (
    <Panel title="Announcement" help={stage.announcement ? `On both screens now: ${stage.announcement}` : 'One line, over everything, on both screens.'}>
      <div className="flex flex-wrap items-end gap-2 px-4 py-3">
        <Field label="Text" className="min-w-[16rem] flex-1">
          <Input value={text} maxLength={ANNOUNCEMENT_MAX} placeholder="Please take your seats, we start in five minutes" onChange={(e) => setText(e.target.value)} />
        </Field>
        <Button disabled={!text.trim()} onClick={() => void send({ do: 'announce', text })}>Show</Button>
        <Button disabled={!stage.announcement} onClick={() => void send({ do: 'clear-announcement' })}>Clear</Button>
      </div>
    </Panel>
  );
}

/** The lines a stage manager reaches for most, one tap each, each with a dot in the colour the speaker will see. Time’s up turns their screen red. */
const NOTES = ['Five minutes', 'Two minutes', 'Wrap up', 'Time’s up', 'Time for questions', 'Speak up', 'Mic is off'];

export function NotePanel({ stage, send }: { stage: Stage; send: Send }) {
  const [text, setText] = useState('');
  return (
    <Panel title="Note to the speaker" help={stage.note ? `On the speaker's screen now: ${stage.note}` : 'On the speaker\'s screen only. The hall does not see it. A new talk clears it.'}>
      <div className="grid gap-3 px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {NOTES.map((n) => (
            <Button key={n} size="sm" variant={stage.note === n ? 'outline' : 'default'} onClick={() => void send({ do: 'note', text: n })}><span className="sg-tone" data-tone={noteTone(n)} aria-hidden />{n}</Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Or your own" className="min-w-[14rem] flex-1">
            <Input value={text} maxLength={NOTE_MAX} placeholder="Repeat the question for the stream" onChange={(e) => setText(e.target.value)} />
          </Field>
          <Button disabled={!text.trim()} onClick={() => void send({ do: 'note', text })}>Send</Button>
          <Button disabled={!stage.note} onClick={() => void send({ do: 'clear-note' })}>Clear</Button>
        </div>
      </div>
    </Panel>
  );
}

/* ---- the screens themselves ------------------------------------------------------ */

export function ScreensPanel({ read, mayPin, onSaved }: { read: StageRead; mayPin: boolean; onSaved: (s: Record<ScreenId, ScreenSettings>) => void }) {
  // The screens' PIN (19 Oct), on view for whoever hands it out; the links themselves carry nothing.
  const [pin, setPin] = useState<ScreenPinState | null>(null);
  const [said, setSaid] = useState('');
  useEffect(() => { if (mayPin) api.screenPin().then(setPin).catch(() => setPin(null)); }, [mayPin]);
  const link = (id: ScreenId) => `${read.screens_url}/${id}`;
  // Every screen's link, and the PIN, on the clipboard as one list for the vendor.
  const copyAll = () => void navigator.clipboard.writeText([...SCREEN_IDS.map((id) => `${SCREEN_NAME[id]}: ${link(id)}`), ...(pin?.pin ? [`PIN: ${pin.pin}`] : [])].join('\n'))
    .then(() => setSaid(pin?.pin ? 'Every link copied, one a line, with the PIN.' : 'Every link copied, one a line.'));
  return (
    <Panel title="The screens" help={said || "The vendor's numbers. The slide window follows the wall's size."}
      action={<Button size="sm" onClick={copyAll}>Copy all links</Button>}>
      {mayPin && <PinRow pin={pin} onSet={setPin} />}
      {SCREEN_IDS.map((id) => read.screens[id] && <ScreenRow key={id} s={read.screens[id]} link={link(id)} onSaved={onSaved} />)}
    </Panel>
  );
}

/**
 * The screens' PIN: one for every screen, typed once in the screens app's
 * setup or on a screen's page in a browser, and remembered there. It does not
 * change partway through the day; screens already running carry on if it does.
 */
export function PinRow({ pin, onSet }: { pin: ScreenPinState | null; onSet: (p: ScreenPinState) => void }) {
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const set = async () => {
    setNote('');
    if (!/^\d{6}$/.test(draft)) { setNote('The PIN is 6 digits.'); return; }
    if (pin?.pin && !confirm('Change the screens\' PIN? Screens already running carry on; any screen set up from now needs the new one.')) return;
    try {
      onSet(await api.setScreenPin(draft));
      setDraft('');
      setNote('Saved.');
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : 'That did not save.');
    }
  };
  return (
    <div className="grid gap-2 border-b px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">The screens' PIN</span>
        <span className="text-[12px] text-[var(--ink-2)]">{pin?.pin ? `Set by ${pin.set_by}` : 'Not set: no screen can connect until it is.'}</span>
      </div>
      {pin?.pin && <p className="fig text-[24px] tracking-[0.2em]">{pin.pin}</p>}
      <div className="flex flex-wrap items-end gap-2">
        <Field label={pin?.pin ? 'New PIN' : 'PIN'}>
          <Input inputMode="numeric" autoComplete="off" maxLength={6} value={draft} onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Button onClick={() => void set()}>{pin?.pin ? 'Change the PIN' : 'Set the PIN'}</Button>
      </div>
      <p className="text-[12px] text-[var(--ink-2)]">One PIN for every screen, 6 digits. It goes in the screens app's setup, before the screen is picked, and opens the console in the app.</p>
      {note && <p className="text-[12px]" role="status">{note}</p>}
    </div>
  );
}

/** A screen's link, on view with a copy button: only the screen's address, nothing secret in it. */
function LinkLine({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 break-all rounded-md border bg-[var(--panel)] px-2 py-1.5 text-[12px]">{url}</code>
      <Button size="sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
    </div>
  );
}

export function ScreenRow({ s, link, onSaved }: { s: ScreenSettings; link: string; onSaved: (s: Record<ScreenId, ScreenSettings>) => void }) {
  const [width, setWidth] = useState(String(s.width));
  const [height, setHeight] = useState(String(s.height));
  const [aspect, setAspect] = useState<Aspect>(s.aspect);
  const [seam, setSeam] = useState(String(s.seam_x));
  // The vendor may ask for the window somewhere else ("forty pixels left"): placed by hand, or back to where the rules put it.
  const [byHand, setByHand] = useState(s.slide_set);
  const [box, setBox] = useState({ x: String(s.slide.x), y: String(s.slide.y), w: String(s.slide.w), h: String(s.slide.h) });
  const [note, setNote] = useState('');
  const save = async () => {
    setNote('');
    const slide = s.id === 'wall' && byHand ? { x: Number(box.x), y: Number(box.y), w: Number(box.w), h: Number(box.h) } : null;
    try {
      const r = await api.setScreen({ id: s.id, width: Number(width), height: Number(height), aspect, seam_x: Number(seam), slide });
      onSaved(r.screens);
      setNote('Saved. The screen redraws at the new size.');
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : 'That did not save.');
    }
  };
  const ago = s.last_seen ? Math.round((Date.now() - Date.parse(s.last_seen)) / 1000) : null;
  return (
    <div className="grid gap-3 border-b px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">{SCREEN_NAME[s.id]}</span>
        <span className="text-[12px] text-[var(--ink-2)]">{ago === null ? 'Never connected' : ago < 30 ? 'Connected' : `Last heard ${ago}s ago`}</span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Width (px)"><Input inputMode="numeric" value={width} onChange={(e) => setWidth(e.target.value)} /></Field>
        <Field label="Height (px)"><Input inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} /></Field>
        {s.id === 'wall' && (
          <Field label="Slides">
            <select className="h-[38px] rounded-md border bg-[var(--panel)] px-2" value={aspect} onChange={(e) => setAspect(e.target.value as Aspect)}>
              <option value="16:9">16:9</option><option value="4:3">4:3</option>
            </select>
          </Field>
        )}
        {s.id === 'ring' && (
          <Field label="Seam at (px)"><Input inputMode="numeric" value={seam} onChange={(e) => setSeam(e.target.value)} /></Field>
        )}
        <Button onClick={() => void save()}>Save</Button>
      </div>
      {s.id === 'wall' && (
        <div className="grid gap-2">
          <p className="fig text-[12px] text-[var(--ink-2)]">
            Slide window {s.slide.w} × {s.slide.h} at ({s.slide.x}, {s.slide.y}). These four numbers are what the vendor needs.
          </p>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={byHand} onChange={(e) => setByHand(e.target.checked)} />
            Place the slide window by hand. Untick and save to put it back where it belongs.
          </label>
          {byHand && (
            <div className="flex flex-wrap items-end gap-2">
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <Field key={k} label={k}><Input inputMode="numeric" value={box[k]} onChange={(e) => setBox({ ...box, [k]: e.target.value })} /></Field>
              ))}
            </div>
          )}
        </div>
      )}
      {note && <p className="text-[12px]" role="status">{note}</p>}
      <LinkLine url={link} />
    </div>
  );
}

/* ---- the screens, live --------------------------------------------------------------- */

export function Previews({ read }: { read: StageRead }) {
  const [urls, setUrls] = useState<Record<ScreenId, string> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.previews().then(setUrls).catch(() => setFailed(true)); }, []);
  if (failed) return <Panel title="The screens, live"><p className="t-help px-4 py-3">The previews did not load. The screens themselves are not affected.</p></Panel>;
  if (!urls) return null;
  return (
    <Panel title="The screens, live">
      {/* The wide ones, the wall and the 360°, a row each; the 16:9 ones -- the speaker's screen, the TVs -- side by side under them. */}
      <div className="grid gap-3 px-4 py-3 sm:grid-cols-2">
        {SCREEN_IDS.filter((id) => id !== 'ring').map((id) => read.screens[id] && urls[id] && (
          <div key={id} className={read.screens[id].width / read.screens[id].height > 2 ? 'sm:col-span-2' : ''}>
            <Scaled url={urls[id]} width={read.screens[id].width} height={read.screens[id].height} label={SCREEN_NAME[id]} />
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** A screen's real page at its real size, scaled down to the panel's width. */
export function Scaled({ url, width, height, label, bare }: { url: string; width: number; height: number; label: string; bare?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div>
      {!bare && <div className="mb-1 text-[12px] text-[var(--ink-2)]">{label}, {width} × {height}</div>}
      <div ref={box} className="relative w-full overflow-hidden rounded-md bg-black" style={{ height: Math.round(height * scale) }}>
        <iframe title={label} src={previewSrc(url, localScreens(), localAms())} width={width} height={height}
          className="absolute left-0 top-0 origin-top-left border-0" style={{ transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}
