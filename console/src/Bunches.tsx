import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/api';
import { Button, ErrorNote, Input } from '@/components/ui/primitives';
import { useScanner } from '@/lib/useScanner';
import { BUNCH_SIZE, COUNTERS, countersFor, isCounter, leftToBunch, type Counter } from '../../counter-rules.ts';
import type { BunchResult, BunchRow } from '../../bunches.ts';

type List = { bunches: BunchRow[]; unbunched: { ticket_name: string; n: number }[] };
type Read = { r: BunchResult; code: string; key: number };

/** The next bunch number at a counter: one past the highest there so far. */
const nextNo = (list: List | null, counter: Counter | null) =>
  1 + Math.max(0, ...(list?.bunches ?? []).filter((b) => b.counter === counter).map((b) => b.no));

/** What a read means, in one line for the person holding the cards. */
function said(x: BunchResult): string {
  if (x.ok) return `${x.name} · ${x.ticket_name} · ${x.count} of ${BUNCH_SIZE}${x.already ? ' (already in this bunch)' : ''}`;
  const who = x.name ? `${x.name}: ` : '';
  switch (x.reason) {
    case 'wrong-counter': {
      const cs = countersFor(x.ticket_name ?? '');
      return `${who}${x.ticket_name} cards go to ${cs.join(', ') || 'no counter'}, not this one.`;
    }
    case 'wrong-type': return `${who}this bunch holds ${x.holds}. Start another bunch for ${x.ticket_name}.`;
    case 'full': return `This bunch has ${BUNCH_SIZE}. Start the next one.`;
    case 'in-another-bunch': return `${who}already in ${x.bunch?.counter}, bunch ${x.bunch?.no}.`;
    case 'cancelled': return `${who}this booking was cancelled. Set the card aside.`;
    case 'not-found': return 'Not a DevFest card we know.';
    case 'unreadable': return 'That is not a card code. Scan the QR on the card.';
    default: return 'Choose a counter and a bunch number.';
  }
}

/** The counter the bunching table is filling, kept on the phone. */
const BUNCH_KEY = 'df26-bunch-counter';
const readBunchCounter = (): Counter | null => {
  try { const v = localStorage.getItem(BUNCH_KEY); return isCounter(v) ? v : null; } catch { return null; }
};

/**
 * ID cards into bunches, after printing and before the day (Claude Design,
 * 21 Oct: "Bunches").
 *
 * A sit-down job for a team the week before: pick the counter and the bunch,
 * then show the camera one card after another. A dark card at the top says
 * which bunch is filling and draws its twenty slots; each add confirms by name
 * and ticket. A card already in another bunch is not moved unless asked; one
 * that belongs to another counter or another ticket type is refused with what
 * to do instead. At twenty the screen says so, with the label to write on the
 * band, big enough to copy.
 */
export function Bunches() {
  const [list, setList] = useState<List | null>(null);
  const [failed, setFailed] = useState(false);
  const [counter, setCounter] = useState<Counter | null>(readBunchCounter);
  const [no, setNo] = useState(1);
  const [setting, setSetting] = useState(() => !readBunchCounter());
  const [read, setRead] = useState<Read | null>(null);
  const [typed, setTyped] = useState('');
  const paused = useRef(false);
  const last = useRef({ text: '', at: 0 });
  const busy = useRef(false);

  const load = useCallback(async () => {
    try { setList(await api.bunches()); setFailed(false); } catch { setFailed(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // Once the list is in, start at the next free number for the counter.
  const started = useRef(false);
  useEffect(() => {
    if (list && counter && !started.current) { started.current = true; setNo(nextNo(list, counter)); }
  }, [list, counter]);

  const choose = (c: Counter) => {
    setCounter(c); setNo(nextNo(list, c)); setRead(null);
    try { localStorage.setItem(BUNCH_KEY, c); } catch { /* this session only */ }
  };

  const send = useCallback(async (text: string, move = false) => {
    const t = text.trim();
    if (!t || busy.current || !counter) return;
    const now = Date.now();
    if (!move && t === last.current.text && now - last.current.at < 3000) return;
    last.current = { text: t, at: now };
    busy.current = true;
    try {
      const r = await api.bunch(counter, no, t, move);
      setRead({ r, code: t, key: now });
      navigator.vibrate?.(r.ok ? 60 : [80, 60, 80]);
      if (r.ok && !r.already) void load();
    } catch {
      setRead({ r: { ok: false, reason: 'bad-bunch' }, code: t, key: now });
    } finally {
      busy.current = false;
    }
  }, [counter, no, load]);

  const { video, canvas, scanning, cameraError, start } = useScanner(send, paused, null);
  const startNext = () => { setNo(no + 1); setRead(null); last.current = { text: '', at: 0 }; };

  const row = counter ? list?.bunches.find((b) => b.counter === counter && b.no === no) : undefined;
  const filled = read?.r.ok ? read.r.count : row?.count ?? 0;
  const holds = (read?.r.ok ? read.r.ticket_name : undefined) ?? row?.ticket_name ?? '';
  const full = !!(read?.r.ok && read.r.full);

  const bar = (
    <div className="door-bar">
      <span className="door-bar-title">Bunches</span>
      <span className="door-bar-count">The week before</span>
    </div>
  );

  // Twenty in: tie it, label it, start the next.
  if (full && counter) {
    const left = list?.unbunched.find((u) => u.ticket_name === holds)?.n ?? 0;
    return (
      <div className="door">
        {bar}
        <div role="status" aria-live="assertive" className="bunch-full">
          <p className="door-label">{BUNCH_SIZE} of {BUNCH_SIZE}</p>
          <h1>Bunch {no} is full. Tie it and label it:</h1>
          <div className="bunch-label">
            <span className="fig">{counter} · B{no}</span>
            <span>{holds} · {BUNCH_SIZE} cards</span>
          </div>
          {holds && <p className="bunch-left">{leftToBunch(holds, left)}</p>}
          <button type="button" className="door-pill door-next" data-call="" onClick={startNext} autoFocus>Start bunch {no + 1}</button>
        </div>
      </div>
    );
  }

  if (setting || !counter) {
    return (
      <div className="door">
        {bar}
        <div className="door-body door-pick">
          <h1 className="door-h1">Which counter is this bunch for?</h1>
          <p className="door-sub">Twenty cards a bunch, one ticket type each, at a counter that serves it.</p>
          <div className="door-pick-grid" role="radiogroup" aria-label="Counter">
            {COUNTERS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={counter === c} data-on={counter === c ? '' : undefined} onClick={() => choose(c)}>{c}</button>
            ))}
          </div>
          <label className="door-field">
            <span>Bunch number</span>
            <Input type="number" min={1} max={999} value={no} onChange={(e) => { setNo(Math.max(1, Number(e.target.value) || 1)); setRead(null); }}
              className="door-input fig" aria-label="Bunch number" />
          </label>
          <p className="door-help">It starts at the next number nobody has used at that counter.</p>
          <button type="button" className="door-pill" data-ink="" data-wide="" disabled={!counter} onClick={() => setSetting(false)}>
            {counter ? `Fill ${counter} · bunch ${no}` : 'Pick a counter'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="door">
      {bar}
      <div className="door-body">
        <div className="bunch-now">
          <div className="bunch-now-say">
            <span className="door-label">{[counter, `Bunch ${no}`, holds].filter(Boolean).join(' · ')}</span>
            <span className="bunch-count fig">{filled}<span> / {BUNCH_SIZE}</span></span>
          </div>
          <span className="bunch-slots" aria-label={`${filled} of ${BUNCH_SIZE} cards in`}>
            {Array.from({ length: BUNCH_SIZE }, (_, i) => <span key={i} data-in={i < filled ? '' : undefined} />)}
          </span>
        </div>

        <div className="door-well bunch-well">
          {scanning ? (
            <>
              <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
              <span aria-hidden className="door-frame" />
            </>
          ) : cameraError ? (
            <div className="grid gap-3 p-5">
              <ErrorNote title="The camera did not start" action={<Button size="sm" onClick={start}>Try again</Button>}>
                Allow camera access in the address bar, or type the card code below.
              </ErrorNote>
            </div>
          ) : (
            <span aria-hidden className="door-frame" data-idle />
          )}
        </div>
        <canvas ref={canvas} hidden />

        <form className="door-type" onSubmit={(e) => { e.preventDefault(); last.current = { text: '', at: 0 }; void send(typed); setTyped(''); }}>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type the card code" aria-label="Card code"
            autoCapitalize="characters" autoComplete="off" className="door-input fig" />
          <button type="submit" className="door-pill" data-ink="">Add</button>
        </form>

        {read && (
          <div role="status" aria-live="polite" className="bunch-read" data-ok={read.r.ok ? '' : undefined}>
            <p>
              <span>{read.r.ok ? `${read.r.already ? 'Already in' : 'Added'}: ${read.r.name}, ${read.r.ticket_name}` : said(read.r)}</span>
              {read.r.ok && <span className="fig">{read.r.count}</span>}
            </p>
            {!read.r.ok && read.r.reason === 'in-another-bunch' && (
              <button type="button" className="door-pill" data-line="" onClick={() => void send(read.code, true)}>Move it to {counter}, bunch {no}</button>
            )}
            {!read.r.ok && read.r.reason === 'full' && (
              <button type="button" className="door-pill" data-ink="" onClick={startNext}>Start bunch {no + 1}</button>
            )}
          </div>
        )}

        <div className="door-links">
          <span />
          <button type="button" data-quiet="" onClick={() => setSetting(true)}>Change counter or bunch</button>
        </div>

        {failed && <ErrorNote title="The bunches did not load" action={<Button size="sm" onClick={() => void load()}>Try again</Button>}>Check the connection.</ErrorNote>}
        {list && (
          <div className="door-last">
            <p className="door-label">Left to bunch</p>
            {list.unbunched.length === 0 ? <p className="text-[15px]">Every card is in a bunch.</p> : (
              <ul>
                {list.unbunched.map((u) => <li key={u.ticket_name}><span>{u.ticket_name}</span><span className="fig">{u.n}</span></li>)}
              </ul>
            )}
          </div>
        )}
        {list && list.bunches.length > 0 && (
          <details className="bunch-so-far">
            <summary className="door-label">Every bunch so far · {list.bunches.length}</summary>
            <ul>
              {list.bunches.map((b) => (
                <li key={`${b.counter}-${b.no}`}><span>{b.counter} · bunch {b.no} · {b.ticket_name}</span><span className="fig">{b.count} of {BUNCH_SIZE}</span></li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
