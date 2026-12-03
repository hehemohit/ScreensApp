// The stage manager's screen (Claude Design, 21 Oct: "Designed around the
// running order of the day"). Fourteen panels over four tabs became one list
// and one context column: the five screens live on the left, the day top to
// bottom in the middle, and on the right only what the moment needs. The bar
// always says what is on the screens and what Go will do before it is
// pressed. Setup is a mode of its own behind a lock.
//
// Everything it changes goes through one route, POST /stage/press, and what
// it shows is the `view` message the screens themselves hear, so this screen
// and the wall cannot disagree for longer than one message takes.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, type ConnectionsSnapshot, type StageRead, type ScreenView } from '@/api';
import { buildCues, type Board, type PollView, type Press, type Stage as StageState } from '../../stage-rules.ts';
import { ErrorNote, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';
import { clock, dayRows, fresher, goPlan, mayGo, pressForKey, screensLine, type Asks, type DayInfo, type DayRow } from '@/lib/stage';
import { DayList, AsksBox } from '@/stage/Day';
import { AnnounceCard, CounterCard, EverywhereCard, LoopCard, NetworkingCard, NoteCard, OffListCard, PollCard, SlidesCard } from '@/stage/Context';
import { ConnectionPrompt, ConnectionsModal } from '@/stage/ConnectionsPanel';
import { HoldDrawer, ScreensNow, type Holdable } from '@/stage/ScreensNow';
import { Setup } from '@/stage/Setup';
import { SoundCard, useSoundKeys, useSuggestions } from '@/stage/SoundCard';
import { Arrow } from '@/stage/Arrow';

/** Wide enough for three columns; narrower, the one-hand layout. */
const WIDE = '(min-width: 1180px)';

function useWide(): boolean {
  const [wide, setWide] = useState(() => typeof matchMedia === 'undefined' || matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

/** A clock that ticks: every second for the top bar, slower for the rest. */
function useNow(ms: number): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

const hms = (t: number, seconds = false) => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hour12: false,
}).format(new Date(t));

/**
 * `only` (22 Oct): AMS keeps the setup, before the day; the screens app holds the day itself. Neither offers the other.
 */
export function Stage({ gates, only, signOut, onSound }: { gates: string[]; only: 'day' | 'setup'; signOut?: { who: string; out: () => void }; onSound?: () => void }) {
  const [read, setRead] = useState<StageRead | null>(null);
  const [stage, setStage] = useState<StageState | null>(null);
  const [said, setSaid] = useState('');
  const [failed, setFailed] = useState(false);
  const [livePoll, setLivePoll] = useState<PollView | null>(null);
  const mode = only;
  const [asks, setAsks] = useState<Asks | null>(null);
  const [holding, setHolding] = useState<Holdable | null>(null);
  const [sheet, setSheet] = useState<'poll' | 'announce' | 'loop' | 'every' | 'sound' | null>(null);
  const [connections, setConnections] = useState<ConnectionsSnapshot | null>(null);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  // The sound desk's keys and the pads the stage suggests, here so they hold at any width and with any sheet shut (the final review, 23 Oct).
  useSoundKeys(only === 'day');
  useSuggestions(only === 'day' ? stage ?? null : null);
  const [blackSince, setBlackSince] = useState<number | null>(null);
  const wide = useWide();
  useNow(15_000);

  /** The stage's version on screen: a late reply or message carrying an older one is dropped. */
  const held = useRef<number | null>(null);
  const take = useCallback((st: StageState, version: number) => {
    if (!fresher(held.current, version)) return false;
    held.current = version;
    setStage(st);
    return true;
  }, []);

  const load = useCallback(() => {
    api.stage().then((r) => { held.current = null; take(r.stage, r.version); setRead(r); setFailed(false); }).catch(() => setFailed(true));
    api.stageConnections().then(setConnections).catch(() => {});
  }, [take]);
  useEffect(() => {
    load();
    const poll = setInterval(() => {
      api.stageConnections().then(setConnections).catch(() => {});
    }, 3000);
    return () => clearInterval(poll);
  }, [load]);
  // Back from a dropped connection: the stage may have moved without this screen.
  useLive('connect', () => load());
  useLive<ConnectionsSnapshot>('connections', (snap) => {
    console.log('[stage-conn] socket connections update:', snap);
    setConnections(snap);
  });
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__stageDebug = {
      connections: () => connections,
      refresh: () => api.stageConnections().then((s) => { setConnections(s); console.log('[stage-conn] refreshed:', s); return s; }),
      testPending: () => api.testConnection().then((s) => { setConnections(s); console.log('[stage-conn] test pending:', s); return s; }),
      approveAll: async () => {
        const snap = await api.stageConnections();
        for (const c of snap.connections.filter((x) => x.status === 'pending')) {
          await api.approveConnection(c.id);
        }
        const next = await api.stageConnections();
        setConnections(next);
        return next;
      },
    };
  }, [connections]);
  // The day from the agenda the screens are drawing: an edit in the CMS reaches this list as it reaches the wall.
  useLive<Board>('board', (b) => setRead((r) => (r ? {
    ...r, cues: buildCues(b.agenda), decks: b.decks ?? r.decks, agenda: b.agenda,
    lineup: Object.fromEntries(Object.entries(b.lineup).map(([slug, l]) => [slug, { speakers: l.speakers.map((s) => ({ name: s.name })) }])),
  } : r)));
  // When each screen last spoke, every few seconds.
  useLive<Record<string, string | null>>('seen', (seen) => setRead((r) => {
    if (!r) return r;
    const next = { ...r.screens };
    for (const [id, ts] of Object.entries(seen)) {
      if (id in next) next[id as keyof typeof next] = { ...next[id as keyof typeof next], last_seen: ts };
    }
    return { ...r, screens: next };
  }));
  useLive<ScreenView>('view', (v) => {
    if (!take(v.stage, v.version)) return;
    setLivePoll(v.poll);
    setRead((r) => (r ? { ...r, screens: v.screens } : r));
  });

  // When the blackout began, as this screen saw it.
  const blackout = stage?.blackout ?? false;
  useEffect(() => { setBlackSince((b) => (blackout ? b ?? Date.now() : null)); }, [blackout]);

  /** One press. True when it went; a refusal says why, in the bar. */
  const send = useCallback(async (p: Press): Promise<boolean> => {
    setSaid('');
    try {
      const r = await api.press(p);
      take(r.stage, r.version);
      return true;
    } catch (e) {
      setSaid(e instanceof ApiError && e.status === 409 ? e.message : 'That did not reach AMS. Check the connection and press again.');
      return false;
    }
  }, [take]);

  const info: DayInfo = useMemo(() => ({ agenda: read?.agenda, lineup: read?.lineup, decks: read?.decks }), [read?.agenda, read?.lineup, read?.decks]);
  const rows: DayRow[] = useMemo(() => (read && stage ? dayRows(read.cues, stage, info) : []), [read, stage, info]);
  const plan = stage ? goPlan(rows, stage, info) : null;

  /** Go: what the bar says it does. A row that asks first stops it; in a blackout it brings the screens back. */
  // One Go at a time: a second press waits for the first's answer, which brings the plan the next one goes by.
  const going = useRef({ busy: false, last: 0 });
  const go = useCallback(() => {
    if (!plan) return;
    if (plan.kind === 'lights') { void send({ do: 'blackout', on: false }); return; }
    if (plan.kind === 'stops') { setSaid(`Go stops here: ${plan.row?.title} opens its own box. Click the row.`); return; }
    if (plan.kind !== 'go' || !mayGo(going.current)) return;
    going.current = { busy: true, last: Date.now() };
    void send({ do: 'go' }).finally(() => { going.current = { busy: false, last: Date.now() }; });
  }, [plan, send]);

  // On a talk with a deck, the clicker's keys move the slide; a bounced button is one slide a quarter of a second at most.
  const deck = stage?.scene === 'talk' && !!stage.slug && !!read && 'pages' in (read.decks[stage.slug] ?? {});
  const lastSlide = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A box or a drawer open: Esc closes it, and no key reaches the stage.
      if (asks || holding || sheet || connectionsOpen) {
        if (e.key === 'Escape') { e.preventDefault(); setAsks(null); setHolding(null); setSheet(null); setConnectionsOpen(false); }
        return;
      }
      if (mode === 'setup') return;
      const p = pressForKey({
        key: e.key, code: e.code, repeat: e.repeat, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
        target: e.target as HTMLElement | null,
      }, blackout, deck);
      if (!p) return;
      e.preventDefault();
      if (p.do === 'go') { go(); return; }
      if (p.do === 'slide') {
        if (Date.now() - lastSlide.current < 250) return;
        lastSlide.current = Date.now();
      }
      void send(p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send, go, blackout, deck, asks, holding, sheet, mode]);

  if (failed && !read) return <ErrorNote title="The stage did not load">This screen tries again by itself when the connection is back.</ErrorNote>;
  if (!read || !stage || !plan) return <Skeleton rows={6} />;

  const onRow = (r: DayRow) => {
    if (r.asks) { setAsks(r.asks); return; }
    if (r.cue && r.state !== 'now') void send({ do: 'cue', key: r.cue });
  };
  const line = screensLine(read.cues, stage, info);
  const nowRow = rows.find((r) => r.state === 'now');
  const onTalk = stage.scene === 'talk';
  const lead = stage.blackout ? 'Everything is where you left it. B or the button brings it back.'
    : onTalk ? 'Tap a row to jump to it. Rows marked Asks first never fire from Go.'
    : stage.loop?.length ? `${nowRow?.title ?? 'The loop'}${stage.target ? ` until ${clock(stage.target)}` : ''}. The loop turns by itself; the day waits for Go.`
    : plan.kind === 'stops' ? 'Go has reached a row that asks first.'
    : 'Tap a row to jump to it. Rows marked Asks first never fire from Go.';

  const context = onTalk ? (
    <>
      <SlidesCard stage={stage} decks={read.decks} send={send} />
      <PollCard stage={stage} cues={read.cues} live={livePoll} send={send} />
      <NoteCard stage={stage} send={send} />
      <CounterCard stage={stage} cues={read.cues} agenda={read.agenda ?? []} send={send} />
      <AnnounceCard stage={stage} send={send} />
      <EverywhereCard stage={stage} send={send} />
      <OffListCard stage={stage} send={send} />
      <SoundCard stage={stage} send={send} onOpen={onSound} />
    </>
  ) : (
    <>
      {!!stage.loop?.length && <LoopCard stage={stage} row={nowRow} send={send} />}
      <CounterCard stage={stage} cues={read.cues} agenda={read.agenda ?? []} send={send} />
      <AnnounceCard stage={stage} send={send} />
      <EverywhereCard stage={stage} send={send} />
      <NetworkingCard stage={stage} send={send} />
      <OffListCard stage={stage} send={send} />
      <SoundCard stage={stage} send={send} onOpen={onSound} />
    </>
  );

  const pendingConns = (connections?.connections ?? []).filter((c) => c.status === 'pending');
  const onlineScreenCount = (connections?.connections ?? []).filter((c) => c.status === 'approved' && c.kind === 'screen' && !c.preview).length;

  const top = (
    <div className="sg-top">
      <a href="/" className="sg-brand" title="Back to the console">CCD Pune ’26</a>
      <span className="sg-where">Sun 6 Dec · Stage</span>
      {stage.blackout ? (
        <span className="sg-conn" data-tone="black"><i aria-hidden />Blackout since {blackSince ? hms(blackSince, true) : 'just now'}</span>
      ) : (
        <button
          type="button"
          className="sg-conn cursor-pointer"
          data-tone={pendingConns.length > 0 || onlineScreenCount === 0 ? 'wait' : 'ok'}
          onClick={() => setConnectionsOpen(true)}
          title="View Head and connected screens"
        >
          <i aria-hidden />
          {pendingConns.length > 0
            ? `${pendingConns.length} connection request${pendingConns.length > 1 ? 's' : ''}`
            : `Head${connections?.head.pin ? ` · PIN ${connections.head.pin}` : ''} · ${onlineScreenCount} screen${onlineScreenCount === 1 ? '' : 's'} online`}
        </button>
      )}
      <Clock />
      {signOut && <button type="button" className="sg-lock" title={`Signed in as ${signOut.who}`} onClick={signOut.out}>Sign out</button>}
    </div>
  );

  if (mode === 'setup') {
    return (
      <div className="sg" data-mode="setup">
        {top}
        <Setup read={read} agenda={read.agenda ?? []} lineup={read.lineup ?? {}} mayPin={gates.includes('settings')} 
          onSaved={(screens) => setRead({ ...read, screens })} onDecks={(decks) => setRead((r) => (r ? { ...r, decks } : r))} />
      </div>
    );
  }

  const goLabel = plan.kind === 'stops' ? 'Go stops here' : 'Go does this';
  const bar = (
    <div className="sg-bar" data-black={stage.blackout ? '' : undefined}>
      {said && <p role="alert" className="sg-said">{said}</p>}
      <button type="button" className="sg-pill sg-back" data-line="" onClick={() => void send({ do: 'back' })}>Back</button>
      <div className="sg-says">
        <span><small>On the screens</small><b>{line}</b></span>
        <span data-stop={plan.kind === 'stops' ? '' : undefined}><small>{goLabel}</small><b>{plan.label}</b></span>
      </div>
      <button type="button" className="sg-black" data-on={stage.blackout ? '' : undefined} onClick={() => void send({ do: 'blackout', on: !stage.blackout })}>
        {stage.blackout ? 'Bring it back' : 'Blackout'} <kbd>B</kbd>
      </button>
      <button type="button" className="sg-go" disabled={plan.kind === 'stops' || plan.kind === 'end'} onClick={go}>
        <span>Go <Arrow size={22} /></span><small>Space · PgDn</small>
      </button>
    </div>
  );

  const boxes = (
    <>
      {asks && <AsksBox asks={asks} stage={stage} send={send} onClose={() => setAsks(null)} />}
      {holding && <HoldDrawer screen={holding} stage={stage} send={send} onClose={() => setHolding(null)} />}
      <ConnectionPrompt pending={pendingConns} onUpdated={setConnections} onOpenAll={() => setConnectionsOpen(true)} />
      {connectionsOpen && <ConnectionsModal snapshot={connections} onUpdated={setConnections} onClose={() => setConnectionsOpen(false)} />}
    </>
  );

  if (!wide) {
    // One hand, on a tablet: the screens in a strip, what is on now, the next three, and the tools as sheets.
    const i = rows.findIndex((r) => r.state === 'now');
    const after = rows.filter((r) => r.state === 'next' || r.state === 'later').slice(0, 3);
    const tools = onTalk
      ? [{ id: 'poll' as const, label: 'Poll' }, { id: 'every' as const, label: 'Every screen' }, { id: 'announce' as const, label: 'Announce' }, { id: 'sound' as const, label: 'Sound' }]
      : [...(stage.loop?.length ? [{ id: 'loop' as const, label: 'The loop' }] : []), { id: 'every' as const, label: 'Every screen' }, { id: 'announce' as const, label: 'Announce' }, { id: 'sound' as const, label: 'Sound' }];
    return (
      <div className="sg" data-narrow="" data-black={stage.blackout ? '' : undefined}>
        {top}
        <div className="sg-narrow">
          <ScreensNow read={read} stage={stage} rows={rows} info={info} onHold={setHolding} />
          {i >= 0 && nowRow && (
            <div className="sg-nowcard">
              <DayList rows={[nowRow]} onRow={onRow} />
              {onTalk && <SlidesCard stage={stage} decks={read.decks} send={send} />}
            </div>
          )}
          <DayList rows={after} onRow={onRow} />
          <div className="sg-tools">
            {tools.map((t) => <button key={t.id} type="button" onClick={() => setSheet(t.id)}>{t.label}</button>)}
          </div>
        </div>
        <div className="sg-bar" data-narrow="" data-black={stage.blackout ? '' : undefined}>
          {said && <p role="alert" className="sg-said">{said}</p>}
          <div className="sg-stack">
            <button type="button" className="sg-pill" data-line="" onClick={() => void send({ do: 'back' })}>Back</button>
            <button type="button" className="sg-black" data-on={stage.blackout ? '' : undefined} onClick={() => void send({ do: 'blackout', on: !stage.blackout })}>{stage.blackout ? 'Bring it back' : 'Blackout'}</button>
          </div>
          <div className="sg-says"><span data-stop={plan.kind === 'stops' ? '' : undefined}><small>{goLabel}</small><b>{plan.label}</b></span></div>
          <button type="button" className="sg-go" data-big="" disabled={plan.kind === 'stops' || plan.kind === 'end'} onClick={go}><span>Go <Arrow size={26} /></span></button>
        </div>
        {sheet && (
          <div className="sg-veil" onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
            <div className="sg-sheet" role="dialog" aria-modal="true">
              <button type="button" className="sg-link" onClick={() => setSheet(null)}>Close · Esc</button>
              {sheet === 'poll' && <PollCard stage={stage} cues={read.cues} live={livePoll} send={send} />}
              {sheet === 'announce' && <><AnnounceCard stage={stage} send={send} />{onTalk && <NoteCard stage={stage} send={send} />}</>}
              {sheet === 'loop' && <LoopCard stage={stage} row={nowRow} send={send} />}
              {sheet === 'every' && <><CounterCard stage={stage} cues={read.cues} agenda={read.agenda ?? []} send={send} /><EverywhereCard stage={stage} send={send} /><OffListCard stage={stage} send={send} /></>}
              {/* The sound desk on a narrow console too (the final review, 23 Oct). */}
              {sheet === 'sound' && <SoundCard send={send} onOpen={onSound} />}
            </div>
          </div>
        )}
        {boxes}
      </div>
    );
  }

  return (
    <div className="sg" data-black={stage.blackout ? '' : undefined}>
      {top}
      <div className="sg-cols">
        <aside className="sg-left"><ScreensNow read={read} stage={stage} rows={rows} info={info} onHold={setHolding} /></aside>
        <main className="sg-mid">
          <header className="sg-mid-head">
            <div><h1>The day</h1><p>{lead}</p></div>
          </header>
          <DayList rows={rows} onRow={onRow} />
        </main>
        <aside className="sg-right">
          <h2 className="sg-label">{onTalk ? 'While this talk is on' : 'Between talks'}</h2>
          {context}
        </aside>
      </div>
      {bar}
      {boxes}
    </div>
  );
}

/** The top bar's clock, ticking by itself so the rest of the screen does not redraw every second. */
function Clock() {
  const now = useNow(1000);
  return <span className="sg-clock">{hms(now)}</span>;
}
