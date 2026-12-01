import { useEffect, useId, useRef, useState } from 'react';
import { api, ApiError, type GameCard, type Person } from '@/api';
import { Button, button, Field, Input, Panel } from '@/components/ui/primitives';
import { delivered } from '@/lib/mail';
import { correctedText, listOf, newLinkText, undoneText, why } from '@/lib/people';

// What can be done for one person. The facts about them, their mail and the
// record are in AttendeeDetail; each panel here is one kind of action.

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const FOODS: [string, string][] = [['regular', 'Regular'], ['jain', 'Jain']];
const lunch = (food: string | null | undefined) => (food === 'jain' ? 'Jain' : food === 'regular' ? 'Regular' : 'no');

export type Said = { text: string; bad?: boolean; wait?: boolean } | null;

/**
 * What to say when a request fell over instead of answering.
 *
 * A refusal says so. Anything else is not "nothing happened": every action
 * here is done by the time the service answers, so a lost answer leaves it
 * unknown, and the honest instruction is to look before pressing again.
 */
const fellOver = (e: unknown): Said => ({
  bad: true,
  text: e instanceof ApiError && e.status === 403
    ? 'Your account is not allowed to do this. Someone who manages access can change that under Who has access.'
    : e instanceof ApiError && e.status === 401
      ? 'You have been signed out. Sign in again, then repeat this.'
      : 'The service did not answer, so it is not known whether this was done. Reload and look before trying again.',
});

/**
 * The line under a control that says what just happened.
 *
 * Always in the page, empty until there is something to say: a status that
 * arrives together with its text is one a screen reader may never announce.
 */
export function Line({ said }: { said: Said }) {
  return (
    <p role="status" className={said ? 'text-[12.5px] leading-[1.5]' : 'sr-only'}
      style={said ? { color: said.bad ? 'var(--broken)' : said.wait ? 'var(--ink-2)' : 'var(--through)' } : undefined}>
      {said?.text ?? ''}
    </p>
  );
}

/**
 * A button that asks once more, in place, before it does anything.
 *
 * Every action here either sends mail, which cannot be recalled, or undoes
 * something a person did. The question says what will happen in a sentence,
 * and the answer is a second, different button.
 *
 * The keyboard follows it: opening moves focus to the answer, which is
 * described by the question; Escape or Cancel closes it; and closing puts
 * focus back on the button that asked, so nobody is dropped at the top of
 * the page with fifty rows to tab through.
 */
export function Ask({ label, question, yes, danger, disabled, busy, onYes }: {
  label: string; question: React.ReactNode; yes: string; danger?: boolean;
  disabled?: boolean; busy?: boolean; onYes: () => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const asked = useRef<HTMLButtonElement>(null);
  const answer = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const id = useId();
  useEffect(() => {
    if (open) answer.current?.focus();
    else if (wasOpen.current) asked.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return <div><Button ref={asked} variant={danger ? 'danger' : 'default'} disabled={disabled || busy} onClick={() => setOpen(true)}>{label}</Button></div>;
  }
  return (
    <div role="group" aria-labelledby={id}
      className="flex flex-wrap items-center gap-2 rounded-[var(--r)] bg-[var(--panel-2)] px-3 py-2.5"
      onKeyDown={(e) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); setOpen(false); } }}>
      <span id={id} className="min-w-[200px] flex-1 text-[13px] leading-[1.5]">{question}</span>
      <Button ref={answer} aria-describedby={id} variant={danger ? 'danger' : 'primary'} disabled={busy}
        onClick={async () => { await onYes(); setOpen(false); }}>{busy ? 'Working…' : yes}</Button>
      <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  );
}

const chip = (on: boolean) => ({
  className: 'h-9 min-w-[52px] rounded-full border px-3.5 text-[13px] font-semibold',
  style: on
    ? { background: 'var(--sel)', borderColor: 'var(--sel)', color: 'var(--on-sel)' }
    : { background: 'var(--panel)', borderColor: 'var(--line-strong)', color: 'var(--ink)' },
});

/* ---- mail ----------------------------------------------------------------- */

export function MailActions({ p, canWelcome, canLink, linkIssued, onDone }: {
  p: Person; canWelcome: boolean; canLink: boolean;
  /** Counts the new login links issued on this page, so a code on screen is never the old one. */
  linkIssued: number; onDone: () => void;
}) {
  const [busy, setBusy] = useState('');
  const [welcomed, setWelcomed] = useState<Said>(null);
  const [linked, setLinked] = useState<Said>(null);
  const [to, setTo] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const [qrSaid, setQrSaid] = useState<Said>(null);
  // The code is the link. A new link makes the one on screen a dead one, in
  // the very panel the "send it to them" message points at.
  useEffect(() => { setQr(null); }, [linkIssued]);
  if (!canWelcome && !canLink) return null;

  async function welcome() {
    setBusy('welcome'); setWelcomed(null);
    try {
      const r = await api.resendWelcome(p.booking_id);
      setWelcomed(r.ok ? delivered(r.email, r.delivery) : { text: why(r.reason), bad: true });
      if (r.ok) onDone();
    } catch (e) { setWelcomed(fellOver(e)); }
    setBusy('');
  }
  async function link() {
    setBusy('link'); setLinked(null);
    try {
      const r = await api.resendMeLink(p.booking_id, to.trim() || undefined);
      setLinked(r.ok ? delivered(r.email ?? 'them', r.delivery) : { text: why(r.reason, 'It could not be queued. Try again.'), bad: true });
      if (r.ok) { setTo(''); onDone(); }
    } catch (e) { setLinked(fellOver(e)); }
    setBusy('');
  }
  async function showQr() {
    if (qr) { setQr(null); return; }
    setQrSaid(null);
    try {
      const r = await api.meLink(p.booking_id);
      const mine = r.people.find((x) => x.booking_id === p.booking_id);
      if (mine) setQr(mine.qr); else setQrSaid({ text: 'Their page could not be found.', bad: true });
    } catch (e) { setQrSaid(fellOver(e)); }
  }
  const target = to.trim() || p.email || '';

  return (
    <Panel title="Mail" help={p.sending
      ? 'Sent as soon as you confirm, and recorded against your account.'
      : 'Sending is switched off on this server: what you send here is queued and waits. Each send is recorded against your account.'}>
      <div className="grid gap-4 px-4 py-4">
        {canWelcome && (
          <div className="grid gap-2">
            <p className="text-[13px] text-[var(--ink-2)]">
              <strong className="text-[var(--ink)]">The welcome mail.</strong> “You’re in”, with their ticket and a button that opens their own page. It goes even if they have had one.
            </p>
            <Ask label="Send the welcome mail…" yes="Yes, send it" busy={busy === 'welcome'} disabled={!p.email}
              question={<>Send the welcome to <strong>{p.email}</strong>? A mail that has left cannot be recalled.</>}
              onYes={welcome} />
            {!p.email && <p className="t-help">There is no address on this booking. Add one under Their details.</p>}
            <Line said={welcomed} />
          </div>
        )}
        {canLink && (
          <div className={`grid gap-2 ${canWelcome ? 'border-t border-[var(--line)] pt-4' : ''}`}>
            <p className="text-[13px] text-[var(--ink-2)]">
              <strong className="text-[var(--ink)]">Their login link.</strong> The link to their own page, by mail or as a code to scan. It is theirs alone.
            </p>
            <Field label="Send it somewhere else" help={p.email ? 'Leave blank to use the address on their booking.' : 'There is no address on their booking, so type one.'}>
              <Input value={to} type="email" placeholder={p.email ?? 'their@address.com'} onChange={(e) => setTo(e.target.value)} />
            </Field>
            <div className="flex flex-wrap items-start gap-2">
              <Ask label="Send their login link…" yes="Yes, send it" busy={busy === 'link'} disabled={!target}
                question={<>Send the login link to <strong>{target}</strong>? Whoever holds it can open their page.</>}
                onYes={link} />
              <Button onClick={showQr} aria-expanded={!!qr}>{qr ? 'Hide the code' : 'Show it as a code to scan'}</Button>
            </div>
            <Line said={linked} />
            <Line said={qrSaid} />
            {qr && (
              <div className="grid gap-2">
                <div className="w-[min(240px,70vw)] rounded bg-white p-3"
                  // The service renders the code, as it does for Their page: one implementation of what it says.
                  // eslint-disable-next-line react/no-danger
                  dangerouslySetInnerHTML={{ __html: qr }} />
                <p className="t-help">For them to scan with their own phone. Do not photograph it or pass it on.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---- the desk's own, gathered here ----------------------------------------- */

/**
 * Check somebody in.
 *
 * It disappears once it is done, and the panel with it, so the result is
 * handed up to the page (`onResult`) instead of being said in a panel that is
 * about to go. A refusal stays here, beside the button. (Handing over a kit
 * was the second thing here until the swag desk left the console, 5 Oct.)
 */
export function Desk({ p, canCheckIn, onResult, onDone }: {
  p: Person; canCheckIn: boolean; onResult: (said: Said) => void; onDone: () => void;
}) {
  const [busy, setBusy] = useState('');
  const [refused, setRefused] = useState<Said>(null);
  const inside = p.reg_status === 'checked_in';
  if (!canCheckIn || inside) return null;

  async function checkIn() {
    setBusy('in'); setRefused(null);
    try {
      const r = await api.checkinBooking(p.booking_id);
      if (r.ok) { onResult({ text: r.already ? 'They were already checked in.' : 'Checked in.' }); onDone(); }
      else setRefused({ text: why(r.reason), bad: true });
    } catch (e) { setRefused(fellOver(e)); }
    setBusy('');
  }

  return (
    <Panel title="At the desk">
      <div className="grid gap-3 px-4 py-4">
        <Ask label="Check them in…" yes="Yes, check in" busy={busy === 'in'}
          question={<>Check <strong>{p.name || 'this person'}</strong> in now? It counts them as arrived.</>}
          onYes={checkIn} />
        <Line said={refused} />
      </div>
    </Panel>
  );
}

/* ---- their size and lunch, and a number to call ------------------------------ */

/** A number as wa.me wants it: digits only, the country code in front. */
const waNumber = (n: string) => n.replace(/\D/g, '');

/**
 * Their kit, with the phone above it (the organiser, 14 October: the people
 * with no size get a call). Who may see the number, the service decides:
 * `phone` is absent for the door, null when the booking has none.
 */
export function Kit({ p, onDone }: { p: Person; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const [size, setSize] = useState(p.tshirt_size ?? '');
  const [food, setFood] = useState(p.food ?? '');
  useEffect(() => { setSize(p.tshirt_size ?? ''); setFood(p.food ?? ''); }, [p.tshirt_size, p.food]);
  const changed = size !== (p.tshirt_size ?? '') || food !== (p.food ?? '');
  const wa = p.whatsapp || p.phone;

  async function save() {
    setBusy(true); setSaid(null);
    try {
      const r = await api.setKit(p.booking_id, { tshirt_size: size || undefined, food: food || undefined });
      setSaid(r.ok ? { text: `Saved: ${r.tshirt_size ?? 'no size'}, ${lunch(r.food)} lunch.` } : { text: why(r.reason), bad: true });
      if (r.ok) onDone();
    } catch (e) { setSaid(fellOver(e)); }
    setBusy(false);
  }

  return (
    <Panel title="Size and lunch" help="They can save it once and not change it; you can.">
      <div className="grid gap-3 px-4 py-4">
        {p.phone !== undefined && (
          <div className="grid gap-2">
            <p className="text-[13px] text-[var(--ink-2)]">
              <strong className="text-[var(--ink)]">Phone.</strong>{' '}
              {p.phone ? <span className="fig text-[var(--ink)]">{p.phone}</span> : 'There is no number on this booking.'}
              {p.whatsapp && p.whatsapp !== p.phone && <> · WhatsApp <span className="fig text-[var(--ink)]">{p.whatsapp}</span></>}
            </p>
            {(p.phone || wa) && (
              <div className="flex flex-wrap gap-2">
                {p.phone && <a className={button({ variant: 'solid' })} href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>Call</a>}
                {wa && <a className={button()} href={`https://wa.me/${waNumber(wa)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              </div>
            )}
          </div>
        )}
        <div className={`grid gap-2 ${p.phone !== undefined ? 'border-t border-[var(--line)] pt-3' : ''}`}>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="T-shirt size">
            {SIZES.map((z) => <button key={z} type="button" aria-pressed={size === z} onClick={() => setSize(z)} {...chip(size === z)}>{z}</button>)}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lunch">
            {FOODS.map(([k, label]) => <button key={k} type="button" aria-pressed={food === k} onClick={() => setFood(k)} {...chip(food === k)}>{label}</button>)}
          </div>
          <Ask label="Save their size and lunch…" yes="Yes, save it" busy={busy} disabled={!changed}
            question={<>Change their kit to <strong>{size || 'no size'}</strong>, <strong>{lunch(food)}</strong> lunch? Their page will show it as saved.</>}
            onYes={save} />
          <Line said={said} />
        </div>
      </div>
    </Panel>
  );
}

/**
 * Their card in the networking game, and whether they play (the organiser,
 * 22 Oct). What a card is worth, and who plays, is the game's own rule; this
 * only says which card somebody wears, or turns the game off for them. Each
 * press saves at once and reads the person again.
 */
const GAME_CARDS: [GameCard, string][] = [
  ['attendee', 'Attendee'], ['speaker', 'Speaker'], ['organiser', 'Organiser'], ['partner', 'Partner'], ['guest', 'Guest'],
  ['advisor', 'Advisor'], ['media', 'Media'], ['creator', 'Creator'], ['crew', 'Crew'],
];
export function Game({ p, onDone }: { p: Person; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const g = p.game ?? { card: 'attendee' as GameCard, plays: true };
  async function change(c: { card?: GameCard; plays?: boolean }) {
    setBusy(true); setSaid(null);
    try {
      await api.setGame(p.booking_id, c);
      setSaid({ text: c.card ? `Their card is ${GAME_CARDS.find(([k]) => k === c.card)?.[1] ?? c.card}.` : c.plays ? 'They play again.' : 'The game is off for them.' });
      onDone();
    } catch (e) { setSaid(fellOver(e)); }
    setBusy(false);
  }
  return (
    <Panel title="Networking game" help="Speakers, organisers, partners, advisors and crew are worth meeting but do not score.">
      <div className="grid gap-3 px-4 py-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Their card">
          {GAME_CARDS.map(([k, label]) => (
            <button key={k} type="button" disabled={busy} aria-pressed={g.card === k} onClick={() => g.card !== k && void change({ card: k })} {...chip(g.card === k)}>{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--line)] pt-3" role="group" aria-label="Plays">
          <button type="button" disabled={busy} aria-pressed={g.plays} onClick={() => !g.plays && void change({ plays: true })} {...chip(g.plays)}>Plays</button>
          <button type="button" disabled={busy} aria-pressed={!g.plays} onClick={() => g.plays && void change({ plays: false })} {...chip(!g.plays)}>Turned off</button>
        </div>
        <Line said={said} />
      </div>
    </Panel>
  );
}

/* ---- fixing a mistake ------------------------------------------------------ */

/** Undo a check-in tapped on the wrong name. Only there for somebody checked in. */
export function Mistakes({ p, onResult, onDone }: { p: Person; onResult: (said: Said) => void; onDone: () => void }) {
  const [busy, setBusy] = useState('');
  const [refused, setRefused] = useState<Said>(null);
  const inside = p.reg_status === 'checked_in';
  const kitGone = !!p.swag?.at;
  if (!inside) return null;

  async function undo() {
    setBusy('undo'); setRefused(null);
    try {
      const r = await api.undoCheckin(p.booking_id);
      // The undo's own block goes with the check-in, so its result is the page's to say.
      if (r.ok) { onResult({ text: undoneText(r.mail) }); onDone(); }
      else setRefused({ text: why(r.reason), bad: true });
    } catch (e) { setRefused(fellOver(e)); }
    setBusy('');
  }

  return (
    <Panel title="Fix a mistake">
      <div className="grid gap-2 px-4 py-4">
        <p className="text-[13px] text-[var(--ink-2)]">
          <strong className="text-[var(--ink)]">Undo the check-in.</strong> {kitGone
            ? 'Not possible now: a kit has been handed to them, so the check-in stays. Attendance and the kit count have to agree.'
            : 'For a tap on the wrong name. It clears who checked them in and when, and takes back the Hidden Stops door stop.'}
        </p>
        {!kitGone && (
          <Ask label="Undo the check-in…" yes="Yes, undo it" danger busy={busy === 'undo'}
            question={<>Mark <strong>{p.name || 'this person'}</strong> as not arrived? The door count goes down by one.</>}
            onYes={undo} />
        )}
        <Line said={refused} />
      </div>
    </Panel>
  );
}

/* ---- correcting their details ---------------------------------------------- */

export function Details({ p, onDone }: { p: Person; onDone: () => void }) {
  const [name, setName] = useState(p.name);
  const [org, setOrg] = useState(p.organisation);
  const [email, setEmail] = useState(p.email ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Said>(null);
  // A new address gets the welcome there, in the same step (the organiser, 14 October).
  const [welcomeToo, setWelcomeToo] = useState(true);
  // Another booking already has the address: asked once more, with who.
  const [shared, setShared] = useState<{ others: number; names: string[] } | null>(null);
  const sharing = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (shared) sharing.current?.focus(); }, [shared]);
  const cancelled = p.reg_status === 'cancelled';
  const corrected = p.organiser?.corrected ?? [];

  const fields: { name?: string; organisation?: string; email?: string } = {};
  if (name.trim() !== p.name) fields.name = name;
  if (org.trim() !== p.organisation) fields.organisation = org;
  if (email.trim().toLowerCase() !== (p.email ?? '')) fields.email = email;
  const what = Object.keys(fields).map((k) => (k === 'email' ? 'address' : k));
  const newAddress = fields.email !== undefined && !cancelled;
  const welcoming = newAddress && welcomeToo;

  async function save(allowShared = false) {
    setBusy(true); setResult(null);
    try {
      const r = await api.correctDetails(p.booking_id, fields, allowShared);
      if (r.ok) {
        const said = correctedText(r);
        setShared(null);
        // The address is saved first, so the welcome goes to the new one.
        let sent: Said = null;
        if (welcoming) {
          try {
            const w = await api.resendWelcome(p.booking_id);
            sent = w.ok ? delivered(w.email, w.delivery) : { text: why(w.reason), bad: true };
          } catch { sent = { text: 'The service did not answer, so it is not known whether it went. Look under Mail to them before sending again.', bad: true }; }
        }
        setResult(sent
          ? { text: `${said.text} The welcome mail: ${sent.text}`, bad: sent.bad, wait: said.warn || sent.wait }
          : { text: said.text, wait: said.warn });
        onDone();
      } else if (r.reason === 'shared-address') {
        setShared({ others: r.others ?? 1, names: r.names ?? [] });
      } else {
        setShared(null);
        setResult({ text: why(r.reason), bad: true });
      }
    } catch (e) { setResult(fellOver(e)); }
    setBusy(false);
  }

  return (
    <Panel title="Their details" help="For a name or an address that was booked wrong. New bookings still come from KonfHub.">
      <div className="grid gap-3 px-4 py-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Organisation"><Input value={org} maxLength={160} onChange={(e) => setOrg(e.target.value)} /></Field>
        </div>
        <Field label="Email address" help={cancelled
          ? 'Kept for the record. Nothing is sent to a cancelled booking.'
          : 'Every mail after this goes here, and mail still waiting that carries their login link is moved to it.'}>
          <Input value={email} type="email" maxLength={254} onChange={(e) => { setEmail(e.target.value); setShared(null); }} />
        </Field>
        {newAddress && (
          <label className="flex cursor-pointer items-start gap-2 text-[13px]">
            <input type="checkbox" className="mt-0.5" checked={welcomeToo} onChange={(e) => setWelcomeToo(e.target.checked)} />
            <span>Send the welcome mail to the new address <span className="text-[var(--ink-2)]">— their ticket and the button to their own page.</span></span>
          </label>
        )}
        {corrected.length > 0 && (
          <p className="t-help">Corrected here before: {listOf(corrected.map((f) => (f === 'email' ? 'address' : f)))}. KonfHub no longer overwrites {corrected.length === 1 ? 'it' : 'them'}.</p>
        )}
        {shared ? (
          <div role="group" aria-label="Another booking uses this address"
            className="flex flex-wrap items-center gap-2 rounded-[var(--r)] bg-[var(--panel-2)] px-3 py-2.5"
            onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setShared(null); }}>
            <span className="min-w-[200px] flex-1 text-[13px] leading-[1.5]">
              <strong>{shared.names.length ? listOf(shared.names) : `${shared.others} other booking${shared.others === 1 ? '' : 's'}`}</strong>
              {shared.others > shared.names.length && shared.names.length > 0 ? ` and ${shared.others - shared.names.length} more` : ''} already
              {shared.others === 1 ? ' uses' : ' use'} <strong>{email.trim().toLowerCase()}</strong>. Whoever signs in with that address
              will be able to open this booking too, and the two share one welcome mail. Right for one buyer with two tickets; wrong for a paste.
            </span>
            <Button ref={sharing} variant="primary" disabled={busy} onClick={() => save(true)}>{busy ? 'Working…' : 'Yes, use it for both'}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setShared(null)}>Cancel</Button>
          </div>
        ) : (
          <Ask label="Save their details…" yes="Yes, save" busy={busy} disabled={what.length === 0}
            question={<>Change their <strong>{listOf(what)}</strong>? {newAddress && <>Mail will go to <strong>{email.trim().toLowerCase()}</strong> from now on{welcoming ? ', starting with the welcome, now. A mail that has left cannot be recalled.' : '.'}</>}</>}
            onYes={() => save(false)} />
        )}
        <Line said={result} />
      </div>
    </Panel>
  );
}

/* ---- their account and their link ------------------------------------------ */

export function AccountAndLink({ p, onNewLink, onDone }: { p: Person; onNewLink: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState('');
  const [unlinked, setUnlinked] = useState<Said>(null);
  const [relinked, setRelinked] = useState<Said>(null);
  const account = p.organiser?.account ?? null;

  async function unlink() {
    setBusy('unlink'); setUnlinked(null);
    try {
      const r = await api.unlinkAccount(p.booking_id);
      setUnlinked(r.ok ? { text: `${r.email} no longer holds this booking.` } : { text: why(r.reason), bad: true });
      if (r.ok) onDone();
    } catch (e) { setUnlinked(fellOver(e)); }
    setBusy('');
  }
  async function fresh() {
    setBusy('link'); setRelinked(null);
    try {
      const r = await api.newLoginLink(p.booking_id);
      setRelinked(r.ok ? { text: newLinkText(r) } : { text: why(r.reason), bad: true });
      if (r.ok) { onNewLink(); onDone(); }
    } catch (e) { setRelinked(fellOver(e)); }
    setBusy('');
  }

  return (
    <Panel title="Account and link">
      <div className="grid gap-4 px-4 py-4">
        <div className="grid gap-2">
          <p className="text-[13px] text-[var(--ink-2)]">
            <strong className="text-[var(--ink)]">Unlink the account.</strong> {account
              ? <>For when the wrong person signed in to this booking. If they got in with a forwarded link, issue a new link as well, or they can sign straight back in.</>
              : <>No Google account is linked to this booking, so there is nothing to unlink.</>}
          </p>
          {account && (
            <Ask label="Unlink the account…" yes="Yes, unlink" danger busy={busy === 'unlink'}
              question={<>Stop <strong>{account.email}</strong> opening this booking? If that address is the booking’s own, signing in links it again.</>}
              onYes={unlink} />
          )}
          <Line said={unlinked} />
        </div>
        <div className="grid gap-2 border-t border-[var(--line)] pt-4">
          <p className="text-[13px] text-[var(--ink-2)]">
            <strong className="text-[var(--ink)]">Issue a new login link.</strong> For a link that was forwarded, shared, or mailed to a wrong address.
            The old link stops opening at once, in every mail already delivered. Mail still waiting for the address on file gets the new link; waiting mail to any other address is removed.
          </p>
          <Ask label="Issue a new login link…" yes="Yes, replace it" danger busy={busy === 'link'}
            question={<>Replace the login link for <strong>{p.name || 'this person'}</strong>? Their old link stops working now; a linked account keeps working.</>}
            onYes={fresh} />
          <Line said={relinked} />
        </div>
      </div>
    </Panel>
  );
}
