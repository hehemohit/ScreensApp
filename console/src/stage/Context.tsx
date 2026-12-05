// The Stage screen's right column: only what the moment needs (Claude
// Design, 21 Oct). A talk gets its slides, the questions, the poll, a line to
// the speaker and an announcement; between talks, the loop, an announcement,
// every screen at once, and a talk put up by hand.

import { useCallback, useEffect, useState } from 'react';
import { api, type Decks, type ModeratorQuestion, type StagePoll } from '@/api';
import {
  ANNOUNCEMENT_MAX, EVERYWHERE, MANUAL_MAX, NOTE_MAX, holdModeAt, noteTone, wallSceneAt,
  type Cue, type EverywhereScene, type PollView, type Press, type Stage, type WallScene,
} from '../../../stage-rules.ts';
import { useLive } from '@/live';
import { LOOP_LABEL, clock, gameLine, inMinutes, pollsFor, todayAt, type DayRow } from '@/lib/stage';
import type { AgendaRow } from '../../../stage-rules.ts';
import { GAME_OPENS, gameState } from '../../../game-rules.ts';
import { PollsPanel } from '@/stage/PollsPanel';

type Send = (p: Press) => Promise<boolean>;

export function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sg-card">
      <header><h3>{title}</h3>{aside && <span>{aside}</span>}</header>
      {children}
    </section>
  );
}

/* ---- while a talk is on --------------------------------------------------------- */

const isBlankCapture = (stage: Stage) =>
  stage.scene === 'talk' && !stage.slug && !stage.manual?.title && !stage.manual?.speaker;

const goBlankCapture = (send: Send) =>
  send({ do: 'scene', scene: 'talk', slug: null, target: null, title: '', speaker: '' });

export function SlidesCard({ stage, decks, send }: { stage: Stage; decks: Decks; send: Send }) {
  const deck = stage.slug ? decks[stage.slug] : undefined;
  const pages = deck && 'pages' in deck ? deck.pages : 0;
  const blank = isBlankCapture(stage);
  const blankBtn = (
    <div className="sg-chips" style={{ marginTop: 8 }}>
      <button type="button" aria-pressed={blank} onClick={() => void goBlankCapture(send)}>
        Blank slide (capture only)
      </button>
    </div>
  );
  if (!pages) {
    return (
      <Card title="Slides" aside="laptop">
        <p className="sg-help">{!stage.slug ? 'A talk put up by hand has no deck: the window shows the presentation laptop.'
          : deck && 'error' in deck ? `No slides for this talk (${deck.error}): the window shows the presentation laptop.`
          : 'No deck for this talk: the window shows the presentation laptop.'}</p>
        {blankBtn}
      </Card>
    );
  }
  return (
    <Card title="Slides" aside="clicker: PgDn / PgUp">
      <div className="sg-slides">
        <button type="button" className="sg-pill" data-line="" disabled={stage.laptop || stage.slide <= 1} onClick={() => void send({ do: 'slide', to: 'prev', pages: 0 })}>Slide back</button>
        <span className="sg-count">{stage.slide} / {pages}</span>
        <button type="button" className="sg-pill" data-line="" disabled={stage.laptop || stage.slide >= pages} onClick={() => void send({ do: 'slide', to: 'next', pages: 0 })}>Next slide</button>
      </div>
      {/* The presentation laptop first: every talk starts on it; our slides are the backup (the organiser, 22 Oct). */}
      <div className="sg-seg" role="group" aria-label="The slide window shows">
        <button type="button" aria-pressed={stage.laptop} onClick={() => void send({ do: 'laptop', on: true })}>Presentation laptop</button>
        <button type="button" aria-pressed={!stage.laptop} onClick={() => void send({ do: 'laptop', on: false })}>Our slides</button>
      </div>
      {blankBtn}
      <p className="sg-help">{stage.laptop ? 'The window shows the presentation laptop. Its clicker works on that laptop; switch to Our slides if it fails.' : 'The clicker moves the slide. Go waits for the end of the talk.'}</p>
    </Card>
  );
}

/** This talk's questions first, then those filed with no talk; shown exactly as written. */
export function QuestionsCard({ stage, send }: { stage: Stage; send: Send }) {
  const [rows, setRows] = useState<ModeratorQuestion[]>([]);
  const load = useCallback(() => { api.stageQuestions().then((r) => setRows(r.questions)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  useLive('connect', () => load());
  useLive('question', (d: { items: ModeratorQuestion[] }) => {
    setRows((cur) => {
      const have = new Set(cur.map((q) => q.id));
      const added = (d.items ?? []).filter((q) => !have.has(q.id));
      return added.length ? [...added.reverse(), ...cur] : cur;
    });
  });
  const up = stage.overlay?.kind === 'question' ? stage.overlay.id : null;
  const mine = rows.filter((q) => q.state !== 'hidden' && ((stage.slug !== null && q.session_slug === stage.slug) || q.session_slug === null));
  const waiting = mine.filter((q) => q.state === 'new').length;
  const show = async (q: ModeratorQuestion) => {
    if (await send({ do: 'show-question', id: q.id })) setRows((cur) => cur.map((x) => (x.id === q.id ? { ...x, state: 'asked' } : x)));
  };
  return (
    <Card title="Questions" aside={`${waiting} waiting`}>
      {mine.length === 0 ? <p className="sg-help">None yet for this talk.</p> : (
        <ul className="sg-qs">
          {mine.slice(0, 6).map((q) => (
            <li key={q.id} data-asked={q.state === 'asked' && q.id !== up ? '' : undefined}>
              <span><b>{q.body}</b><small>{q.anonymous ? 'anonymous' : q.name}</small></span>
              {q.id === up
                ? <button type="button" className="sg-pill" data-small="" data-ink="" onClick={() => void send({ do: 'take-down' })}>Take down</button>
                : <button type="button" className="sg-pill" data-small="" data-line="" onClick={() => void show(q)}>Show</button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const POLL_STATE: Record<StagePoll['state'], string> = { draft: 'ready', open: 'open', closed: 'closed', shown: 'result shown' };

/** The talk's poll, one press at a time: Open it, Close it, Show the result, Take it down. The rest folds away. */
export function PollCard({ stage, cues, live, send }: { stage: Stage; cues: Cue[]; live: PollView | null; send: Send }) {
  const [polls, setPolls] = useState<StagePoll[]>([]);
  const [all, setAll] = useState(false);
  const load = useCallback(() => { api.polls().then((r) => setPolls(r.polls)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  const merged = polls.map((p) => (live && p.id === live.id ? { ...p, ...live } : p));
  const { mine } = pollsFor(stage, merged);
  const up = stage.overlay?.kind === 'poll' ? stage.overlay.id : null;
  const p = mine[0];
  const act = async (x: Press) => { if (await send(x)) load(); };
  return (
    <Card title="Poll" aside={p ? `${POLL_STATE[p.state]}${p.votes ? ` · ${p.votes} so far` : ''}` : undefined}>
      {p ? (
        <div className="sg-poll">
          <b>{p.question}</b>
          {p.state === 'draft' && <button type="button" className="sg-pill" data-ink="" data-small="" onClick={() => void act({ do: 'open-poll', id: p.id })}>Open it</button>}
          {p.state === 'open' && <button type="button" className="sg-pill" data-ink="" data-small="" onClick={() => void act({ do: 'close-poll' })}>Close it</button>}
          {p.id === up && p.state !== 'shown' && p.state !== 'open' && <button type="button" className="sg-pill" data-line="" data-small="" onClick={() => void act({ do: 'show-result' })}>Show the result</button>}
          {p.id === up && <button type="button" className="sg-pill" data-line="" data-small="" onClick={() => void act({ do: 'take-down' })}>Take down</button>}
          {p.state !== 'draft' && p.state !== 'open' && p.id !== up && <button type="button" className="sg-pill" data-line="" data-small="" onClick={() => void act({ do: 'open-poll', id: p.id })}>Open again</button>}
        </div>
      ) : <p className="sg-help">No poll for this talk.</p>}
      <button type="button" className="sg-link" onClick={() => setAll(!all)}>{all ? 'Hide the polls' : 'Every poll, and a new one'}</button>
      {all && <div className="sg-fold"><PollsPanel stage={stage} cues={cues} live={live} send={send} /></div>}
    </Card>
  );
}

/** The lines a stage manager reaches for most, one tap each; each with a dot in the colour the speaker will see (stage-rules.ts noteTone). Time’s up turns their screen red. */
const NOTES = ['Five minutes', 'Two minutes', 'Wrap up', 'Time’s up', 'Time for questions'];

export function NoteCard({ stage, send }: { stage: Stage; send: Send }) {
  const [text, setText] = useState('');
  return (
    <Card title="To the speaker only" aside={stage.note ? 'on their screen' : undefined}>
      {stage.note && (
        <p className="sg-up"><span>{stage.note}</span><button type="button" className="sg-link" onClick={() => void send({ do: 'clear-note' })}>Clear</button></p>
      )}
      <form className="sg-line" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send({ do: 'note', text }).then((ok) => ok && setText('')); }}>
        <input value={text} maxLength={NOTE_MAX} placeholder="Five minutes left" aria-label="A line to the speaker" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="sg-pill" data-line="" disabled={!text.trim()}>Send</button>
      </form>
      <div className="sg-chips">
        {NOTES.map((n) => <button key={n} type="button" data-tone={noteTone(n)} aria-pressed={stage.note === n} onClick={() => void send({ do: 'note', text: n })}>{n}</button>)}
      </div>
    </Card>
  );
}

export function AnnounceCard({ stage, send }: { stage: Stage; send: Send }) {
  const [text, setText] = useState('');
  return (
    <Card title="Announce on every screen" aside={stage.announcement ? 'up now' : undefined}>
      {stage.announcement && (
        <p className="sg-up"><span>{stage.announcement}</span><button type="button" className="sg-link" onClick={() => void send({ do: 'clear-announcement' })}>Take down</button></p>
      )}
      <form className="sg-line" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send({ do: 'announce', text }).then((ok) => ok && setText('')); }}>
        <input value={text} maxLength={ANNOUNCEMENT_MAX} placeholder="Women in Tech panel at 2:00 in the Admin Building" aria-label="Announcement" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="sg-pill" data-line="" disabled={!text.trim()}>Put up</button>
      </form>
    </Card>
  );
}

/* ---- between talks ----------------------------------------------------------------- */

/** The wall's loop: its scenes, the one up now dark; a tap jumps to one and the loop carries on from there. */
export function LoopCard({ stage, row, send }: { stage: Stage; row: DayRow | undefined; send: Send }) {
  const loop = stage.loop ?? [];
  const scene = wallSceneAt(stage, Date.now());
  const k = loop.indexOf(scene);
  return (
    <Card title={`The ${(row?.title ?? 'wall').toLowerCase()} loop`} aside={`scene ${k + 1} of ${loop.length}`}>
      <div className="sg-chips" data-big="">
        {loop.map((s: WallScene, i) => (
          <button key={`${s}-${i}`} type="button" aria-pressed={i === k} onClick={() => void send({ do: 'loop-to', index: i })}>{LOOP_LABEL[s]}</button>
        ))}
      </div>
      <p className="sg-help">Turns every two minutes by itself. Tap one to jump; the loop carries on from there.</p>
    </Card>
  );
}

const EVERY: { scene: EverywhereScene; label: string }[] = [
  { scene: 'logo', label: 'Logo' }, { scene: 'ambient', label: 'Ambient' }, { scene: 'walkin', label: 'Walk-in' },
  { scene: 'sponsors', label: 'Partners' }, { scene: 'close', label: 'Close' },
];

/** One press for every screen: the wall, and the 360° and the TVs with it. */
export function EverywhereCard({ stage, send }: { stage: Stage; send: Send }) {
  // A countdown by hand, in minutes from now (the organiser, 23 Oct); null while its box is shut.
  const [mins, setMins] = useState<string | null>(null);
  const target = mins === null ? '' : inMinutes(Number(mins));
  const now = Date.now();
  const held = holdModeAt(stage.ring, now) !== 'auto' || holdModeAt(stage.tv, now) !== 'auto';
  const on = (s: EverywhereScene) => stage.scene === s && !stage.cue && holdModeAt(stage.ring, now) === EVERYWHERE[s];
  return (
    <Card title="Every screen at once">
      <div className="sg-chips">
        {EVERY.map(({ scene, label }) => (
          <button key={scene} type="button" aria-pressed={on(scene)} onClick={() => void send({ do: 'everywhere', scene, target: null })}>{label}</button>
        ))}
        <button type="button" aria-pressed={isBlankCapture(stage)} onClick={() => void goBlankCapture(send)}>Blank slide</button>
        <button type="button" aria-pressed={mins !== null} onClick={() => setMins(mins === null ? '10' : null)}>Countdown…</button>
      </div>
      {mins !== null && (
        <form className="sg-line" onSubmit={(e) => { e.preventDefault(); if (target) void send({ do: 'everywhere', scene: 'countdown', target: inMinutes(Number(mins)) }).then((ok) => ok && setMins(null)); }}>
          <span className="sg-chips">
            {[5, 10, 15, 20].map((m) => <button key={m} type="button" aria-pressed={mins === String(m)} onClick={() => setMins(String(m))}>{m} min</button>)}
          </span>
          <label className="sg-mins"><input value={mins} inputMode="numeric" maxLength={3} aria-label="Minutes to count down" onChange={(e) => setMins(e.target.value.replace(/\D/g, ''))} /> min</label>
          <button type="submit" className="sg-pill" data-line="" disabled={!target}>Count down</button>
        </form>
      )}
      {held && <button type="button" className="sg-link" onClick={() => void send({ do: 'follow' })}>Let the TVs follow the wall again</button>}
    </Card>
  );
}

/** Full stage controller counter override: edit by minutes or exact time, or clear back to default schedule timing. */
export function CounterCard({ stage, cues, agenda, send }: { stage: Stage; cues: Cue[]; agenda: AgendaRow[]; send: Send }) {
  const [mins, setMins] = useState('10');
  const [timeStr, setTimeStr] = useState('');

  const talkRow = stage.scene === 'talk' && stage.slug ? agenda.find((a) => a.slug === stage.slug) : undefined;
  const cueRow = stage.cue ? cues.find((c) => c.key === stage.cue) : undefined;
  const defaultTarget = stage.scene === 'talk' ? (talkRow?.end_at ?? null) : (cueRow?.target ?? null);
  const activeTarget = stage.target ?? defaultTarget;
  const isCustom = stage.scene === 'talk' ? !!stage.target : (!!stage.target && stage.target !== defaultTarget);

  const aside = isCustom ? `Custom · ${clock(stage.target!)}` : defaultTarget ? `Default · ${clock(defaultTarget)}` : 'Off';

  return (
    <Card title="Stage counter" aside={aside}>
      <p className="sg-help">
        {activeTarget
          ? isCustom && defaultTarget
            ? `Counting to ${clock(activeTarget)} (default schedule: ${clock(defaultTarget)}).`
            : `Counting to ${clock(activeTarget)} by ${isCustom ? 'manual override' : 'schedule time logic'}.`
          : 'No active counter. Set minutes or a target time below.'}
      </p>
      <div className="sg-chips">
        {[5, 10, 15, 30].map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mins === String(m)}
            onClick={() => {
              setMins(String(m));
              void send({ do: 'counter', target: inMinutes(m) });
            }}
          >
            +{m} min
          </button>
        ))}
      </div>
      <form
        className="sg-line"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(mins);
          if (n >= 1) void send({ do: 'counter', target: inMinutes(n) });
        }}
      >
        <label className="sg-mins">
          <input
            value={mins}
            inputMode="numeric"
            maxLength={3}
            aria-label="Counter minutes from now"
            onChange={(e) => setMins(e.target.value.replace(/\D/g, ''))}
          />{' '}
          min
        </label>
        <button type="submit" className="sg-pill" data-line="" disabled={!mins || Number(mins) < 1}>
          Set minutes
        </button>
      </form>
      <form
        className="sg-line"
        onSubmit={(e) => {
          e.preventDefault();
          if (timeStr) void send({ do: 'counter', target: todayAt(timeStr) });
        }}
      >
        <input
          type="time"
          value={timeStr}
          aria-label="Counter target time"
          onChange={(e) => setTimeStr(e.target.value)}
        />
        <button type="submit" className="sg-pill" data-line="" disabled={!timeStr}>
          Set time
        </button>
      </form>
      {(isCustom || stage.target) && (
        <button type="button" className="sg-link" onClick={() => void send({ do: 'counter', target: null })}>
          Clear override · use default timing{defaultTarget ? ` (${clock(defaultTarget)})` : ''}
        </button>
      )}
    </Card>
  );
}

/**
 * The networking game (22 Oct): its state, the leaderboard and the numbers on
 * the wall, and the close that ends it -- asked twice, because it stops every
 * scan counting -- with a reopen for a press made by mistake.
 */
export function NetworkingCard({ stage, send }: { stage: Stage; send: Send }) {
  const now = Date.now();
  const opens = Date.parse(GAME_OPENS);
  const closed = gameState(stage.gameClosed ?? null, now, opens) === 'closed';
  const scene = (s: WallScene) => send({ do: 'scene', scene: s, slug: null, target: null, title: '', speaker: '' });
  const close = () => {
    if (window.confirm('Close the networking game? Scans stop counting and the board shows the winners. You can reopen it.')) void send({ do: 'game', open: false });
  };
  return (
    <Card title="Networking">
      <p className="sg-help">{gameLine(stage, now, opens)}</p>
      <div className="sg-chips">
        <button type="button" aria-pressed={stage.scene === 'networking'} onClick={() => void scene('networking')}>Show leaderboard</button>
        <button type="button" aria-pressed={stage.scene === 'numbers'} onClick={() => void scene('numbers')}>Show the numbers</button>
      </div>
      {closed
        ? <button type="button" className="sg-link" onClick={() => void send({ do: 'game', open: true })}>Reopen the game</button>
        : <button type="button" className="sg-pill" data-line="" onClick={close}>Close the game</button>}
    </Card>
  );
}

/** Something the day's list does not have: a talk, or one of the wall's own scenes. */
export function OffListCard({ stage, send }: { stage: Stage; send: Send }) {
  const [title, setTitle] = useState('');
  const [speaker, setSpeaker] = useState('');
  // How long it runs, so the speaker's screen counts down what is left (23 Oct): ten minutes unless changed.
  const [minutes, setMinutes] = useState('10');
  const mins = /^\d{1,3}$/.test(minutes) && +minutes >= 1 && +minutes <= 180 ? +minutes : null;
  const scene = (s: WallScene) => send({ do: 'scene', scene: s, slug: null, target: null, title: '', speaker: '' });
  return (
    <Card title="Off the list">
      <form className="sg-hand" onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && mins) void send({ do: 'scene', scene: 'talk', slug: null, target: null, title, speaker, minutes: mins }).then((ok) => { if (ok) { setTitle(''); setSpeaker(''); setMinutes('10'); } });
      }}>
        <input value={title} maxLength={MANUAL_MAX} placeholder="Talk title" aria-label="Talk title" onChange={(e) => setTitle(e.target.value)} />
        <input value={speaker} maxLength={MANUAL_MAX} placeholder="Speaker" aria-label="Speaker" onChange={(e) => setSpeaker(e.target.value)} />
        <label className="sg-mins"><input value={minutes} inputMode="numeric" maxLength={3} aria-label="Minutes it runs" onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} /> min</label>
        <button type="submit" className="sg-pill" data-line="" disabled={!title.trim() || !mins}>Put up a talk by hand</button>
      </form>
      <p className="sg-help">The wall alone:{' '}
        <button type="button" className="sg-link" onClick={() => void goBlankCapture(send)}>Blank slide (capture only)</button>
        {(['opener', 'community', 'welcome', 'test'] as WallScene[]).map((s) => (
          <span key={s}>{' · '}<button type="button" className="sg-link" onClick={() => void scene(s)}>{s === 'test' ? 'Test card' : LOOP_LABEL[s]}</button></span>
        ))}
      </p>
    </Card>
  );
}
