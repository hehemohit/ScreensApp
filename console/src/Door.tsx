import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Attendee, type CheckinResult } from '@/api';
import { useScanner } from '@/lib/useScanner';
import { COUNTERS, cardFacts, isCounter, type Counter } from '../../counter-rules.ts';
import { SIZES } from '../../prefs-rules.ts';
import { Button, Empty, ErrorNote, Input, ListRow, Panel, Pill } from '@/components/ui/primitives';
import { useLive } from '@/live';
import { hhmm, verdict } from '@/lib/verdict';

/** What a scan came back with, and when and from what it was read. */
type Shown = CheckinResult & { key: number; when: number; read: string; size?: string | null };

const MEAL: Record<string, string> = { regular: 'regular lunch', jain: 'Jain lunch' };

/** Which counter this phone is at, kept on the phone: one of C1–C6, or null until chosen. */
const COUNTER_KEY = 'df26-counter';
const readCounter = (): Counter | null => {
  try { const v = localStorage.getItem(COUNTER_KEY); return isCounter(v) ? v : null; } catch { return null; }
};

/**
 * The door, at a counter (Claude Design, 21 Oct: "Read across a table,
 * upside down").
 *
 * Built for one thumb at arm's length: a dark bar with the counter and the
 * day's count, the camera well, the box to type a code, and one large next
 * step after every scan. The counter is asked once, on a screen of its own,
 * and the phone remembers it. Once the camera has been allowed it starts by
 * itself. One QR does everything: the badge, the mailed QR, their page, and
 * KonfHub's ticket QR. While a result is on screen the camera keeps running
 * but reads nothing, so a badge still in frame is not checked in twice.
 */
export function Door({ role = 'Volunteer' }: { role?: string }) {
  const last = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const busy = useRef(false);
  const paused = useRef(false);

  const [view, setView] = useState<'scan' | 'find' | 'invitee' | 'counter'>('scan');
  const [here, setHere] = useState<Counter | null>(readCounter);
  const pick = (c: Counter) => { setHere(c); try { localStorage.setItem(COUNTER_KEY, c); } catch { /* still this session */ } };
  const [shown, setShown] = useState<Shown | null>(null);
  const [recent, setRecent] = useState<Shown[]>([]);
  const [inSoFar, setInSoFar] = useState<number | null>(null);
  const [typed, setTyped] = useState('');

  const count = useCallback(() => {
    api.stats().then((s) => setInSoFar(s.checked_in)).catch(() => {});
  }, []);
  useEffect(() => { count(); }, [count]);
  /*
   * Every phone at the desk shows the same figure.
   *
   * Two volunteers on two doors used to drift apart until one of them scanned
   * somebody, because the count was only refetched by whoever did the
   * scanning. The event carries the total, so nothing here asks again.
   */
  useLive('checkin', (d: { checked_in: number }) => setInSoFar(d.checked_in));

  const record = useCallback((r: CheckinResult, read: string) => {
    const s: Shown = { ...r, key: Date.now(), when: Date.now(), read };
    paused.current = true;
    setShown(s);
    if (r.ok && !r.already) { setRecent((xs) => [s, ...xs].slice(0, 3)); count(); }
    // A buzz a volunteer can feel with the phone at arm's length: one for in,
    // three for look again.
    navigator.vibrate?.(r.ok && !r.already ? 60 : [80, 60, 80, 60, 80]);
  }, [count]);

  const submit = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t || busy.current) return;
    const now = Date.now();
    if (t === last.current.text && now - last.current.at < 3000) return;
    last.current = { text: t, at: now };
    busy.current = true;
    try {
      record(await api.checkinScan(t, here), t);
    } catch {
      record({ ok: false, reason: 'network' }, t);
    } finally {
      busy.current = false;
    }
  }, [record, here]);

  const { video, canvas, scanning, cameraError, start, stop } = useScanner(submit, paused, shown);

  function next() {
    setShown(null);
    // The same badge may go straight back in front of the camera: forget it.
    last.current = { text: '', at: 0 };
    paused.current = false;
  }

  function typeIn(e: React.FormEvent) {
    e.preventDefault();
    last.current = { text: '', at: 0 };
    submit(typed);
    setTyped('');
  }

  const bar = (
    <div className="door-bar">
      <span className="door-bar-title">Door</span>
      {here && view !== 'counter' && <span className="door-chip" aria-label={`Counter ${here}`}>{here}</span>}
      <span className="door-bar-count" title={role}>{inSoFar === null ? '' : `${inSoFar.toLocaleString()} in so far`}</span>
    </div>
  );

  if (shown) {
    return (
      <div className="door">
        {bar}
        <Result
          r={shown}
          here={here}
          onNext={next}
          onType={(t) => { next(); submit(t); }}
          onSize={(size) => setRecent((xs) => xs.map((x) => (x.key === shown.key ? { ...x, size } : x)))}
        />
      </div>
    );
  }

  // Asked once: the scan already knows the ticket and where the card is; this only says where the phone is.
  if (!here || view === 'counter') {
    return (
      <div className="door">
        {bar}
        <Pick current={here} onPick={(c) => { pick(c); setView('scan'); }} onBack={here ? () => setView('scan') : undefined} />
      </div>
    );
  }

  if (view === 'invitee') {
    return (
      <div className="door">
        {bar}
        <Invitee onBack={() => setView('scan')}
          onDone={(name, organisation) => { setView('scan'); record({ ok: true, already: false, name, organisation, ticket_name: 'Invitee' }, ''); }} />
      </div>
    );
  }

  if (view === 'find') {
    return (
      <div className="door">
        {bar}
        <div className="door-body">
          <Find counter={here} onBack={() => setView('scan')} onResult={(r) => record(r, '')} />
        </div>
      </div>
    );
  }

  /*
   * One screen, the same whether the camera is running or not: the well, the
   * box to type a code, and the ways to find somebody by name or change the
   * counter. The fallback never disappears at the moment a badge will not read.
   */
  return (
    <div className="door">
      {bar}
      <div className="door-body">
        <div className="door-well">
          {scanning ? (
            <>
              <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
              <span aria-hidden className="door-frame" />
              <p className="door-cap">Hold any QR in the square: ticket, mail or their page</p>
            </>
          ) : cameraError ? (
            <div className="grid gap-3 p-5">
              <ErrorNote title="The camera did not start"
                action={<Button size="sm" onClick={start}>Try again</Button>}>
                The browser blocked it. Allow camera access in the address bar, or type the badge code below —
                that always works.
              </ErrorNote>
            </div>
          ) : (
            <>
              <span aria-hidden className="door-frame" data-idle />
              <p className="door-cap">Starting the camera…</p>
            </>
          )}
        </div>
        <canvas ref={canvas} hidden />

        <form className="door-type" onSubmit={typeIn}>
          <Input id="door-code" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off"
            autoCapitalize="characters" placeholder="Or type the badge code" aria-label="Badge code"
            className="door-input fig" />
          <button type="submit" className="door-pill" data-ink="">Check</button>
        </form>

        <div className="door-links">
          <button type="button" onClick={() => setView('find')}>Find someone by name</button>
          <button type="button" data-quiet="" onClick={() => setView('counter')}>Change counter</button>
        </div>
        {/* Invitees are checked in by hand at C6 (the organiser, 18 Oct). */}
        {here === 'C6' && (
          <button type="button" className="door-pill" data-line="" onClick={() => setView('invitee')}>Check in an invitee by hand</button>
        )}
        {scanning && <button type="button" className="door-stop" onClick={stop}>Stop camera</button>}

        {recent.length > 0 && (
          <div className="door-last">
            <p className="door-label">Last three</p>
            <ul>
              {recent.map((r) => (
                <li key={r.key}>
                  <span className="truncate">{r.name}</span>
                  {/* The line the handover person needs after the result has moved on (the final review, 18 Oct). */}
                  <span className="fig">{r.booking_id
                    ? cardFacts({ bunch: r.bunch ?? null, size: r.size ?? r.kit?.size ?? r.tshirt_size ?? null, ticket_name: r.ticket_name ?? '' }, here).short
                    : hhmm(r.when)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---- which table ------------------------------------------------------------ */

function Pick({ current, onPick, onBack }: { current: Counter | null; onPick: (c: Counter) => void; onBack?: () => void }) {
  const [c, setC] = useState<Counter | null>(current);
  return (
    <div className="door-body door-pick">
      <h1 className="door-h1">Which table are you at?</h1>
      <p className="door-sub">The scan already knows their ticket and where their card is. This only tells it where you are. Asked once; this phone remembers.</p>
      <div className="door-pick-grid" role="radiogroup" aria-label="Your counter">
        {COUNTERS.map((x) => (
          <button key={x} type="button" role="radio" aria-checked={c === x} data-on={c === x ? '' : undefined} onClick={() => setC(x)}>{x}</button>
        ))}
      </div>
      <p className="door-help">It’s the number on the sign above your table.</p>
      <button type="button" className="door-pill" data-ink="" data-wide="" disabled={!c} onClick={() => c && onPick(c)}>
        {c ? `I’m at ${c}` : 'Pick your table'}
      </button>
      {onBack && <button type="button" className="door-stop" onClick={onBack}>Keep {current}</button>}
    </div>
  );
}

/* ---- a scan's outcome ------------------------------------------------------

  One fact filling the screen under the bar. Green is somebody new through
  the door, orange is somebody already in, red is no, and everything else is
  paper -- lib/verdict.ts decides which, and is tested, because a lost
  connection that came up green would wave somebody in who was never
  checked in. One large action ends it.                                      */

function Result({ r, here, onNext, onType, onSize }: {
  r: Shown; here: Counter | null; onNext: () => void; onType: (text: string) => void; onSize: (size: string) => void;
}) {
  // A size chosen here, for somebody with none on file; until then the screen waits.
  const [chosen, setChosen] = useState<string | null>(null);
  const [kitFailed, setKitFailed] = useState(false);
  const [code, setCode] = useState('');
  const fresh = r.ok && !r.already;
  const size = chosen ?? r.kit?.size ?? r.tshirt_size ?? null;
  const v = verdict({ ...r, size });
  const waitingForSize = !!(fresh && r.kit?.needs_size && !chosen);
  const facts = r.ok && r.booking_id ? cardFacts({ bunch: r.bunch ?? null, size, ticket_name: r.ticket_name ?? '' }, here) : null;
  async function giveSize(s: string) {
    if (!r.booking_id) return;
    setKitFailed(false);
    try {
      const k = await api.collectKit(r.booking_id, s);
      if (k.ok) { setChosen(k.size ?? s); onSize(k.size ?? s); } else setKitFailed(true);
    } catch { setKitFailed(true); }
  }
  /*
   * A fresh check-in advances to the camera by itself after four seconds;
   * the button is for when the queue is faster than that. A refusal needs a
   * person, and waits.
   */
  useEffect(() => {
    if (!fresh || waitingForSize) return;
    const t = setTimeout(onNext, 4000);
    return () => clearTimeout(t);
  }, [fresh, waitingForSize, onNext]);

  const sub = [r.organisation, r.ticket_name, fresh && r.food ? MEAL[r.food] ?? r.food : ''].filter(Boolean).join(' · ');
  const signal = v.surface !== 'paper';

  return (
    <div role="status" aria-live="assertive" className="verdict door-verdict" data-surface={v.surface} data-tone={v.tone}>
      {/* Upside down: the volunteer holds the phone facing the attendee, and the one handing over reads it across the table. */}
      {fresh && facts && (
        <div className="door-slab" aria-hidden>
          <span className="door-label">For the person handing over</span>
          <span className="door-slab-facts">{facts.slab.map((f) => <span key={f}>{f}</span>)}</span>
          <span className="door-slab-name">{r.name}</span>
        </div>
      )}

      <div className="door-say">
        <p className="verdict-eyebrow">{v.eyebrow}</p>
        <h1 className="verdict-head">{v.head}</h1>
      </div>

      {fresh && facts ? (
        <div className="door-facts">
          <div className="door-cells">
            <span><span className="door-label">Counter</span><b className="fig">{facts.cells.counter}</b></span>
            <span><span className="door-label">Bunch</span><b className="fig">{facts.cells.bunch}</b></span>
            <span><span className="door-label">Size</span><b className="fig">{facts.cells.size}</b></span>
          </div>
          <div className="door-who">
            <span className="door-who-name">{r.name}</span>
            {sub && <span className="door-who-sub">{sub}</span>}
          </div>
          {/* A wrong counter keeps the green: it is information, never a refusal. */}
          {facts.elsewhere && (
            <p className="door-note">Their card is at <b>{facts.elsewhere.counter} · Bunch {facts.elsewhere.no}</b>. Send them across, or fetch it.</p>
          )}
          {facts.noBunch && <p className="door-note">{facts.noBunch}</p>}
          {r.kit?.already && !chosen && <p className="door-note">Kit already given{r.kit.at ? ` at ${hhmm(r.kit.at)}` : ''}.</p>}
        </div>
      ) : fresh && r.name ? (
        // An invitee, checked in by hand: no ticket, no bunch.
        <div className="door-facts"><div className="door-who"><span className="door-who-name">{r.name}</span>{sub && <span className="door-who-sub">{sub}</span>}</div></div>
      ) : null}

      {waitingForSize && (
        <div className="door-sizes">
          <p className="door-label">No size on file. Tap the one you hand over.</p>
          <div>
            {SIZES.map((s) => <button key={s} type="button" onClick={() => giveSize(s)}>{s}</button>)}
          </div>
          {kitFailed && <p className="door-sizes-fail">That size was not saved. Check the connection and tap it again.</p>}
        </div>
      )}

      {v.body && <p className="door-body-text">{v.body}</p>}
      {!signal && r.name && <p className="verdict-name">{r.name}</p>}
      {v.typeIn && r.read && <p className="fig break-all text-[13px] text-[var(--ink-2)]">Read: {r.read}</p>}

      {v.typeIn && (
        <form className="door-type" onSubmit={(e) => { e.preventDefault(); if (code.trim()) onType(code); }}>
          <Input id="door-retry" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off"
            autoCapitalize="characters" placeholder="Badge code" aria-label="Badge code" className="door-input fig" />
          <button type="submit" className="door-pill" data-ink="">Check in</button>
        </form>
      )}

      {/*
        * Their page, on the spot. The mail goes out on its own when they are
        * checked in, but it has not arrived yet and may never -- a wrong
        * address at booking, a spam folder. They are standing here now. Only
        * on a fresh arrival: a repeat scan is somebody else's turn.
        */}
      {fresh && r.booking_id && <TheirPage bookingId={r.booking_id} />}

      <button type="button" className="door-pill door-next" data-ink={signal ? undefined : ''} data-white={signal ? '' : undefined} onClick={onNext} autoFocus>{v.again}</button>
    </div>
  );
}

/**
 * The QR for one person's page, fetched only when asked for.
 *
 * Not loaded with the check-in: the door's job is to let people in, and most
 * of them will never need this. One tap, one request, and it costs nothing
 * for everybody who walks straight past.
 */
function TheirPage({ bookingId }: { bookingId: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function show() {
    setBusy(true);
    setFailed(false);
    try {
      const r = await api.meLink(bookingId);
      const found = r.people.find((p) => p.booking_id === bookingId) ?? r.people[0];
      if (found) setQr(found.qr); else setFailed(true);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  if (qr) {
    return (
      <div className="panel grid gap-2 p-3">
        <p className="lbl">Their page</p>
        <div className="mx-auto w-[min(220px,60vw)] rounded bg-white p-3"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="text-center text-[12px] text-[var(--ink-3)]">
          Ask them to scan it. This link is theirs alone.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-1">
      <button type="button" className="door-stop" onClick={show} disabled={busy}>
        {busy ? 'Getting it\u2026' : 'Show their page'}
      </button>
      {failed && <p className="text-[12px] text-[var(--ink-3)]">Could not get it. They will have the email.</p>}
    </div>
  );
}

/* ---- by name ---------------------------------------------------------------- */

function Find({ counter, onBack, onResult }: { counter: Counter | null; onBack: () => void; onResult: (r: CheckinResult) => void }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Attendee[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (!term) { setFound(null); return; }
    try {
      setFailed(false);
      setFound((await api.attendees(term)).rows.slice(0, 12));
    } catch {
      setFailed(true);
    }
  }

  async function admit(a: Attendee) {
    try {
      onResult(await api.checkinBooking(a.booking_id, counter));
    } catch {
      onResult({ ok: false, reason: 'network' });
    }
  }

  return (
    <div className="grid gap-3">
      <form className="panel grid gap-2 p-4" onSubmit={search}>
        <label htmlFor="door-find" className="lbl">Name, organisation or booking reference</label>
        <div className="flex gap-2">
          <Input id="door-find" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" className="h-12 text-[16px]" />
          <Button type="submit" className="h-12 flex-none px-4">Search</Button>
        </div>
      </form>
      {failed && <ErrorNote title="Could not search">The phone could not reach AMS. Check the connection and search again.</ErrorNote>}
      {found && (
        <Panel title="Matches" count={found.length}>
          {found.length === 0
            ? <Empty title={`Nobody matches “${q}”`}>Try part of the name, or the organisation.</Empty>
            : found.map((a) => (
              <ListRow key={a.booking_id} title={a.name || 'Unnamed'}
                detail={[a.organisation, a.ticket_name].filter(Boolean).join(' · ') || 'No organisation given'}
                end={a.reg_status === 'checked_in'
                  ? <Pill state="held">In at {hhmm(a.checked_in_at)}</Pill>
                  : a.reg_status === 'cancelled'
                    ? <Pill state="broken">Cancelled</Pill>
                    : <Button className="h-11 flex-none px-4" variant="primary" onClick={() => admit(a)}>Check in</Button>} />
            ))}
        </Panel>
      )}
      <button type="button" className="door-stop" onClick={onBack}>Back to scanning</button>
    </div>
  );
}

/**
 * An invitee, checked in by name (the organiser, 18 Oct). They have no ticket
 * and AMS has never heard of them; their ID card is handed over by hand at C6.
 * Under the form, the invitees checked in so far (Claude Design, 21 Oct).
 */
function Invitee({ onBack, onDone }: { onBack: () => void; onDone: (name: string, organisation: string) => void }) {
  const [name, setName] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState<{ n: number; rows: { name: string; organisation: string }[] } | null>(null);
  useEffect(() => { api.invitees().then(setToday).catch(() => {}); }, []);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.invitee(name, organisation);
      if (r.ok) onDone(r.name, organisation.trim());
      else setError('Type their name.');
    } catch {
      setError('Not checked in: the phone could not reach AMS. Check the connection and try again.');
    }
    setBusy(false);
  }
  return (
    <form className="door-body door-invitee" onSubmit={send}>
      <h1 className="door-h1">Check in an invitee by hand</h1>
      <p className="door-sub">No ticket, no bunch, no welcome mail. Counted as an invitee.</p>
      <label className="door-field">
        <span>Name</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="door-input" />
      </label>
      <label className="door-field">
        <span>Organisation</span>
        <Input value={organisation} onChange={(e) => setOrganisation(e.target.value)} autoComplete="off" className="door-input" />
      </label>
      {error && <p className="text-[14px] text-[var(--broken)]">{error}</p>}
      <button type="submit" className="door-pill" data-ink="" data-wide="" disabled={busy}>Check them in</button>
      <button type="button" className="door-stop" onClick={onBack}>Back to scanning</button>
      {today && today.n > 0 && (
        <div className="door-last">
          <p className="door-label">Invitees today · {today.n}</p>
          <ul>
            {today.rows.slice(0, 12).map((x, i) => <li key={i}><span className="truncate">{[x.name, x.organisation].filter(Boolean).join(' · ')}</span></li>)}
          </ul>
        </div>
      )}
    </form>
  );
}
