import { useCallback, useEffect, useState } from 'react';
import { api, type HuntView, type HuntStop } from '@/api';
import { Button, Empty, ErrorNote, Panel, Skeleton, Stamp } from '@/components/ui/primitives';

/** Where the stickers point. The site, not the console. */
const SITE = 'https://devfest.gdggandhinagar.dev';

const OPENS: Record<string, string> = { gates: 'the gates', break: 'the first break', lunch: 'lunch', flag: 'the flag' };

/** A timestamptz as the input wants it, in the organiser's own zone. */
function forInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
const hhmm = (iso: string | null) => iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
/** A website finish can be any day before the event, so it carries its date, and seconds: two can land in one minute. */
const dayTime = (iso: string) => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
}).format(new Date(iso));

/**
 * Hidden Stops, for the organiser: the switches, the codes to print, the
 * Green Flag, and the list the host reads from at the closing.
 */
export function Hunt() {
  const [v, setV] = useState<HuntView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [times, setTimes] = useState<Record<string, string>>({});
  const [flag, setFlag] = useState<{ code: string; shown_at: string } | null>(null);

  const load = useCallback(() => {
    api.hunt().then((r) => {
      setV(r); setError('');
      setTimes({ gates: forInput(r.state.opens.gates), break: forInput(r.state.opens.break), lunch: forInput(r.state.opens.lunch), closing: forInput(r.state.closing) });
    }).catch(() => setError('Could not load the hunt.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (what: string, fn: () => Promise<unknown>) => {
    setBusy(what);
    try { await fn(); load(); setError(''); } catch { setError('That did not take. Try again.'); } finally { setBusy(''); }
  };

  if (error && !v) return <ErrorNote title="The hunt did not load">{error}</ErrorNote>;
  if (!v) return <Skeleton rows={6} />;

  const line = v.stops.filter((s) => s.where === 'line');
  const hall = v.stops.filter((s) => s.where === 'hall');
  const waves = [...new Set(line.map((s) => s.wave))].sort();
  const flagStop = hall.find((s) => s.id === 'green-flag');
  const flagUp = !!v.state.opens.flag;
  const address = (s: HuntStop) => (s.code ? `${SITE}/h/#${s.code}` : '');

  const saveTimes = () => act('times', () => api.huntState({
    opens: { gates: new Date(times.gates).toISOString(), break: new Date(times.break).toISOString(), lunch: new Date(times.lunch).toISOString() },
    closing: new Date(times.closing).toISOString(),
  }));

  const closeHunt = () => {
    if (!confirm('Close the hunt now? Stickers stop counting from this moment. What was found stays found, and the winners list stays as it is.')) return;
    void act('close', () => api.huntState({ closing: new Date().toISOString() }));
  };
  const hallByOpen = [...hall].filter((x) => x.id !== 'green-flag').sort((x, y) => {
    const order = ['gates', 'break', 'lunch', 'flag'];
    return order.indexOf(x.opens ?? '') - order.indexOf(y.opens ?? '') || x.n - y.n;
  });
  const opensAt = (k: string) => { const t = Date.parse(v.state.opens[k as 'gates'] ?? ''); return Number.isFinite(t) ? hhmm(new Date(t).toISOString()) : ''; };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="t-title">Hidden stops</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            {v.players.toLocaleString()} {v.players === 1 ? 'person has' : 'people have'} at least one sticker. {v.finishers.length} {v.finishers.length === 1 ? 'has' : 'have'} all {v.total}.
            {' '}{v.state.closed ? 'The hunt is closed.' : `Closes ${hhmm(v.state.closing)}.`}
            {(v.secrets ?? []).filter((x) => x.found_by > 0).map((x) => (
              <span key={x.id}>{' '}{x.found_by.toLocaleString()} moved the clock for the night mail and hold {x.name}.</span>
            ))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hall.some((s) => s.how === 'code' && !s.code)
            ? <Button disabled={busy === 'mint'} onClick={() => act('mint', () => api.huntMint())}>Make the codes</Button>
            : <Button onClick={() => window.open('/api/ams/hunt/print', '_blank', 'noopener')}>Print stickers</Button>}
          {!v.state.closed && <Button variant="danger" disabled={busy === 'close'} onClick={closeHunt}>Close the hunt</Button>}
        </div>
      </div>

      {error && <ErrorNote title="Something went wrong">{error}</ErrorNote>}

      <AtAGlance v={v} />

      <Panel title="Website finishers · in order" count={`${v.line_finishers.length} finished`}
        help={`Everybody who holds all ${v.line} stops on the website, in the order the server wrote their last one. The first ${v.prizes} get their ticket refunded, by hand: before refunding, check the ticket was paid for and the person is not crew, and go down the list past anybody who does not qualify. Nothing here is stored or marked; the order is worked out from the finds each time the page loads.`}>
        {v.line_finishers.length === 0 ? (
          <Empty title="Nobody has finished the website yet">The list fills the moment somebody holds every website stop.{v.state.waves.includes(2) ? '' : ' Nobody can until the second wave is out.'}</Empty>
        ) : v.line_finishers.map((f) => (
          <div key={f.booking_id} className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
            <span className="fig w-8 text-[18px] font-bold">{String(f.place).padStart(2, '0')}</span>
            <span className="min-w-[12rem]">
              <a className="block text-[15px] font-medium text-[var(--ink)] underline-offset-2 hover:underline" href={`/attendees/${encodeURIComponent(f.booking_id)}`}>{f.name}</a>
              <span className="block fig text-[12px] text-[var(--ink-3)]">{[f.organisation, f.ticket_name, dayTime(f.finished_at)].filter(Boolean).join(' · ')}</span>
            </span>
            {f.place <= v.prizes && <span className="ml-auto"><Stamp state="held">First {v.prizes}</Stamp></span>}
          </div>
        ))}
      </Panel>

      <Panel title="Finishers · in order" count={`${v.finishers.length} finished`}
        help="Everybody who holds all twenty-two, in the order the server wrote their last sticker. Finishing all twenty-two has prizes, given on the day. This is not the refund list: the website refunds (the first ten to find all twelve on the website) are done by hand. Mark each one seen at the stage steps, then given. Somebody who turns out to be crew is passed over."
        action={<Button onClick={() => window.print()}>Print for the host</Button>}>
        {v.finishers.length === 0 ? (
          <Empty title="Nobody has finished yet">The list fills the moment somebody holds every sticker.</Empty>
        ) : v.finishers.map((f) => (
          <div key={f.booking_id} className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0" style={{ opacity: f.passed_at ? 0.5 : 1 }}>
            <span className="fig w-8 text-[18px] font-bold">{f.passed_at ? '—' : String(f.place).padStart(2, '0')}</span>
            <span className="min-w-[12rem]">
              <span className="block text-[15px] font-medium text-[var(--ink)]">{f.name}</span>
              <span className="block fig text-[12px] text-[var(--ink-3)]">{[f.organisation, hhmm(f.finished_at)].filter(Boolean).join(' · ')}</span>
            </span>
            <Stamp state={f.passed_at ? 'moving' : f.given_at ? 'through' : f.at_steps_at ? 'held' : 'moving'}>
              {f.passed_at ? 'Pass over' : f.given_at ? 'Given' : f.at_steps_at ? 'Seen' : 'Finished'}
            </Stamp>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {!f.passed_at && !f.at_steps_at && <Button disabled={!!busy} onClick={() => act('f', () => api.huntFinisher(f.booking_id, 'at-steps'))}>Seen</Button>}
              {!f.passed_at && f.at_steps_at && !f.given_at && <Button disabled={!!busy} onClick={() => act('f', () => api.huntFinisher(f.booking_id, 'given'))}>Given</Button>}
              {!f.passed_at && !f.given_at && (
                <Button variant="quiet" disabled={!!busy} onClick={() => { if (confirm(`Pass over ${f.name}? They keep their place and get no prize.`)) void act('f', () => api.huntFinisher(f.booking_id, 'passed')); }}>Pass over</Button>
              )}
            </span>
          </div>
        ))}
      </Panel>

      <Panel title={`${flagStop?.n ?? 22} · Green Flag · हरी झंडी`}
        help="Press when the host is on stage. A new code is made, shown full-screen for the stage, and opens for everybody in the hall. Its code does not exist until you press, so nobody can hold it early.">
        <div className="grid gap-3 p-4">
          {flagUp ? (
            <>
              <div className="grid justify-items-center gap-2 rounded-2xl bg-[var(--ink)] px-6 py-8 text-center text-[var(--paper)]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7fd39a]">हरी झंडी · Green Flag · stop {flagStop?.n} of {v.total}</span>
                <span className="fig rounded-2xl border-4 border-[#7fd39a] px-8 py-4 text-[64px] font-bold tracking-[0.24em] text-[#7fd39a]">{flag?.code ?? flagStop?.code ?? '······'}</span>
                <span className="text-[14px] text-[#cfcabe]">Open your DevFest page, tap Scan, and type it in.</span>
                <span className="text-[11px] text-[#9c978c]">Up since {hhmm(v.state.opens.flag)} · {flagStop?.found_by ?? 0} found it</span>
              </div>
              <div><Button variant="danger" disabled={busy === 'flag'} onClick={() => { if (confirm('Take the flag down? Its code stops working. What was found stays found.')) void act('flag', () => api.huntFlag(false)); }}>Take it down</Button></div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" disabled={busy === 'flag' || v.state.closed}
                onClick={() => { if (confirm('Show the Green Flag now? This is the last stop, and the first finishers come within minutes of it.')) void act('flag', async () => { setFlag(await api.huntFlag(true) as any); }); }}>
                Show the Green Flag
              </Button>
              <span className="text-[13px] text-[var(--ink-2)]">Not shown yet.</span>
            </div>
          )}
        </div>
      </Panel>

      <Panel title="The hall · by when they open" count={hallByOpen.length}
        help="Each sticker's QR carries the whole address shown here (the # is part of it) with its six characters under it. A lost or copied sticker gets a new code; a stop that cannot be placed is voided and nobody needs it to finish.">
        {hallByOpen.map((s) => <StopRow key={s.id} s={s} v={v} busy={busy} act={act} address={address(s)} when={opensAt(s.opens ?? '')} />)}
        <div className="flex flex-wrap items-end gap-3 border-t p-4">
          {(['gates', 'break', 'lunch', 'closing'] as const).map((k) => (
            <label key={k} className="grid gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">
              {k === 'closing' ? 'Closing' : `Opens: ${OPENS[k]}`}
              <input type="datetime-local" value={times[k] ?? ''} onChange={(e) => setTimes({ ...times, [k]: e.target.value })}
                className="rounded-lg border px-2 py-1 text-[13px] font-normal normal-case tracking-normal text-[var(--ink)]" />
            </label>
          ))}
          <Button onClick={saveTimes} disabled={busy === 'times' || Object.values(times).some((t) => !t)}>Save times</Button>
        </div>
      </Panel>

      {/* Open: before the day the line is where everything happens (the organiser, 6 October). */}
      <details className="panel" open>
        <summary className="cursor-pointer px-4 py-3 text-[13px] font-semibold">The line · {line.length} · {line.every((s) => v.state.waves.includes(s.wave)) ? 'all released' : `${line.filter((s) => v.state.waves.includes(s.wave)).length} released`}</summary>
        <div className="flex flex-wrap items-center gap-2 border-t border-b px-4 py-3">
          {waves.map((w) => {
            const out = v.state.waves.includes(w);
            return (
              <Button key={w} disabled={busy === 'waves'} variant={out ? 'outline' : 'primary'}
                onClick={() => act('waves', () => api.huntState({ waves: out ? v.state.waves.filter((x) => x !== w) : [...v.state.waves, w] }))}>
                {out ? `Wave ${w} is out · take back` : `Release wave ${w}`}
              </Button>
            );
          })}
        </div>
        {line.map((s) => <StopRow key={s.id} s={s} v={v} busy={busy} act={act} />)}
      </details>
    </div>
  );
}

function StopRow({ s, v, busy, act, address, when }: {
  s: HuntStop; v: HuntView; busy: string; act: (what: string, fn: () => Promise<unknown>) => Promise<void>; address?: string; when?: string;
}) {
  const state = s.void ? 'Voided' : s.state === 'soon' ? `Wave ${s.wave}, not out` : s.state === 'locked' ? `At ${when || OPENS[s.opens ?? '']}` : s.state === 'closed' ? 'Closed' : `Open${when ? ` · ${when}` : ''}`;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0" style={{ opacity: s.void ? 0.5 : 1 }}>
      <span className="fig w-7 text-[12px] font-semibold text-[var(--ink-3)]">{String(s.n).padStart(2, '0')}</span>
      <span className="min-w-[11rem] text-[15px] font-medium text-[var(--ink)]">{s.name}</span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: s.state === 'open' ? 'var(--go,#1f7a3a)' : s.state === 'locked' ? '#a84a00' : 'var(--ink-3)' }}>{state}</span>
      {address && (
        <button type="button" className="fig text-[12px] text-[var(--ink-3)] underline" title="Copy the address to encode in this sticker's QR"
          onClick={() => { void navigator.clipboard?.writeText(address); }}>{address}</button>
      )}
      <span className="ml-auto flex flex-wrap items-center gap-3">
        <span className="fig text-[15px] font-semibold">{s.found_by.toLocaleString()}</span>
        <span className="text-[12px] text-[var(--ink-3)]">found it</span>
        {s.how === 'code' && s.code && (
          <Button disabled={!!busy} onClick={() => { if (confirm(`Replace the code on ${s.name}? The printed sticker stops working; print the new one.`)) void act('code', () => api.huntReplace(s.id)); }}>Replace code</Button>
        )}
        {s.where === 'hall' && (
          <Button variant="quiet" disabled={!!busy}
            onClick={() => act('void', () => api.huntState({ void: s.void ? v.state.void.filter((x) => x !== s.id) : [...v.state.void, s.id] }))}>
            {s.void ? 'Bring back' : 'Void'}
          </Button>
        )}
      </span>
    </div>
  );
}

/**
 * The hunt in two charts (the organiser, 6 October): how many people hold each
 * sticker, and how many people hold one, two, ... all of them. Bars, not a
 * chart library: twenty-two rows and twenty-two columns of plain divs.
 */
function AtAGlance({ v }: { v: HuntView }) {
  const stops = [...v.stops].sort((a, b) => a.n - b.n);
  const most = Math.max(1, ...stops.map((s) => s.found_by));
  const byHeld = new Map((v.holding ?? []).map((h) => [h.held, h.people]));
  const columns = Array.from({ length: v.total }, (_, i) => ({ held: i + 1, people: byHeld.get(i + 1) ?? 0 }));
  const tallest = Math.max(1, ...columns.map((c) => c.people));
  const pct = (n: number) => (v.players ? Math.round((n / v.players) * 100) : 0);
  return (
    <Panel title="At a glance" count={`${v.players.toLocaleString()} playing`}
      help="Left: how many people hold each sticker, the website's first (orange), then the hall's (blue). Right: how many people hold one sticker, two, and so on up to all of them.">
      <div className="grid gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid gap-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">Each sticker</p>
          {stops.map((s) => (
            <div key={s.id} className="grid grid-cols-[1.8rem_9.5rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-[12px]" style={{ opacity: s.void ? 0.45 : 1 }}>
              <span className="fig text-[var(--ink-3)]">{String(s.n).padStart(2, '0')}</span>
              <span className="truncate text-[var(--ink)]" title={s.name}>{s.name}</span>
              <span className="h-3 rounded-full bg-[var(--line,#3d3b36)]">
                <span className="block h-3 rounded-full" style={{ width: `${(s.found_by / most) * 100}%`, minWidth: s.found_by ? 4 : 0, background: s.where === 'line' ? '#ff8d28' : '#5ea8f0' }} />
              </span>
              <span className="fig text-right text-[var(--ink-2)]">{s.found_by.toLocaleString()}<span className="text-[var(--ink-3)]"> · {pct(s.found_by)}%</span></span>
            </div>
          ))}
        </div>
        <div className="grid content-start gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)]">People, by stickers held</p>
          <div className="flex h-48 items-end gap-[3px] border-b border-[var(--line,#3d3b36)] pb-px" role="img"
            aria-label={columns.filter((c) => c.people).map((c) => `${c.people} hold ${c.held}`).join(', ') || 'Nobody holds a sticker yet'}>
            {columns.map((c) => (
              <span key={c.held} className="relative flex-1 rounded-t-[3px]" title={`${c.people} ${c.people === 1 ? 'person holds' : 'people hold'} ${c.held}`}
                style={{ height: `${(c.people / tallest) * 100}%`, minHeight: c.people ? 3 : 0, background: c.held === v.total ? '#7fd39a' : c.held >= 12 ? '#ff8d28' : '#5ea8f0' }} />
            ))}
          </div>
          <div className="flex gap-[3px] text-[10px] text-[var(--ink-3)]">
            {columns.map((c) => <span key={c.held} className="fig flex-1 text-center">{c.held % 2 === 1 || c.held === v.total ? c.held : ''}</span>)}
          </div>
          <p className="text-[12px] text-[var(--ink-2)]">
            {columns.filter((c) => c.people).map((c) => `${c.people.toLocaleString()} with ${c.held}`).join(' · ') || 'Nobody holds a sticker yet.'}
          </p>
        </div>
      </div>
    </Panel>
  );
}
