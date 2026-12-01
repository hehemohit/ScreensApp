import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type Person, type PersonEntry, type PersonMail } from '@/api';
import { Button, ErrorNote, Panel, Pill, Skeleton, Stamp } from '@/components/ui/primitives';
import { AccountAndLink, Desk, Details, Game, Kit, Line, MailActions, Mistakes, type Said } from '@/AttendeeActions';
import { entryText, mailName } from '@/lib/people';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/** A label and its value, for the facts at the top. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] items-baseline gap-3 border-b px-4 py-2.5 last:border-b-0">
      <span className="lbl">{label}</span>
      <span className="min-w-0 break-words text-[13.5px] text-[var(--ink)]">{children}</span>
    </div>
  );
}

/** How a Google account came to hold a booking, as attendee_accounts records it. */
const BOUND: Record<string, string> = {
  token: 'linked from their login link',
  'email-match': 'linked by signing in with the booking’s address',
  choice: 'chosen at sign-in from several bookings',
};

/**
 * One person: who they are, where their booking stands, and what can be done.
 *
 * The service cuts the answer to the account asking, so this only draws what
 * arrived: a door volunteer gets the facts and the desk's three actions, the
 * call list gets a number and the size and lunch, an organiser also gets the
 * fixes, the mail and the record.
 */
export function AttendeeDetail({ id, gates, onBack, onChange }: {
  id: string; gates: string[]; onBack: () => void; onChange: () => void;
}) {
  const [p, setP] = useState<Person | null>(null);
  const [failed, setFailed] = useState<'' | 'refused' | 'gone' | 'lost'>('');
  // What the last action that removed its own panel did: a check-in, an undo.
  const [flash, setFlash] = useState<Said>(null);
  const [linkIssued, setLinkIssued] = useState(0);
  const heading = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLDivElement>(null);
  const asked = useRef(0);
  const has = (g: string) => gates.includes(g);
  const organiser = has('campaigns');

  const load = useCallback(() => {
    // Only the newest answer is drawn. On slow wifi the answer for the person
    // clicked first can arrive after the one clicked second, and would
    // otherwise sit under the other person's highlighted row.
    const mine = ++asked.current;
    api.person(id).then((d) => {
      if (mine !== asked.current) return;
      setP(d); setFailed('');
    }).catch((e) => {
      if (mine !== asked.current) return;
      setFailed(e instanceof ApiError && e.status === 403 ? 'refused' : e instanceof ApiError && e.status === 404 ? 'gone' : 'lost');
    });
  }, [id]);
  useEffect(() => { setP(null); setFlash(null); setLinkIssued(0); load(); }, [load]);
  // Opening a person puts the keyboard on them, not back at the top of the list.
  const shown = p?.booking_id;
  useEffect(() => { if (shown) heading.current?.focus({ preventScroll: true }); }, [shown]);
  // Anything done here changes the row in the list and the counts in the header.
  const done = () => { load(); onChange(); };
  const result = (s: Said) => { setFlash(s); requestAnimationFrame(() => said.current?.focus({ preventScroll: true })); };

  if (failed === 'refused') {
    return <ErrorNote title="Your account may not open attendees" action={<Button size="sm" onClick={onBack}>Back to the list</Button>}>
      It needs Door or Mail. Someone who manages access can tick one for you under Who has access.
    </ErrorNote>;
  }
  if (failed) {
    return <ErrorNote title={failed === 'gone' ? 'There is no booking by that id' : 'That booking did not open'}
      action={<div className="flex gap-2">
        {failed === 'lost' && <Button size="sm" onClick={load}>Try again</Button>}
        <Button size="sm" onClick={onBack}>Back to the list</Button>
      </div>}>
      {failed === 'gone' ? 'It may have been mistyped, or removed.' : 'The service did not answer. Check the connection.'}
    </ErrorNote>;
  }
  if (!p) return <Skeleton rows={7} />;

  const cancelled = p.reg_status === 'cancelled';
  const inside = p.reg_status === 'checked_in';
  const o = p.organiser;

  return (
    <div className="grid gap-4">
      <div ref={heading} tabIndex={-1} aria-label={`${p.name || 'Unnamed'}, booking ${p.booking_id}`} className="outline-none">
        <Panel title={p.name || 'Unnamed'}
          right={<div className="flex items-center gap-3">
            {inside ? <Stamp state="through">Checked in</Stamp> : cancelled ? <Stamp state="broken">Cancelled</Stamp> : <Stamp state="held">Booked</Stamp>}
            <Button size="sm" className="lg:hidden" onClick={onBack}>Back to the list</Button>
          </div>}>
          <Fact label="From">{[p.designation, p.organisation].filter(Boolean).join(', ') || 'Not given'}</Fact>
          <Fact label="Ticket">{p.ticket_name || 'Not given'}</Fact>
          <Fact label="Address">
            {p.email ?? 'None on this booking'}
            {o?.blocked && <Pill state="broken" className="ml-2">Blocked</Pill>}
          </Fact>
          <Fact label="Booking"><span className="fig text-[12.5px]">{p.booking_id}</span></Fact>
          <Fact label="Booked">{when(p.registered_at) || 'Not known'}</Fact>
          {inside && <Fact label="Checked in">{when(p.checked_in_at)}{o?.checked_in_by ? `, by ${o.checked_in_by}` : ''}</Fact>}
          <Fact label="Kit">
            {p.tshirt_size || p.food
              ? `${p.tshirt_size ?? 'No size'} · ${p.food === 'jain' ? 'Jain' : p.food === 'regular' ? 'Regular' : 'No'} lunch${p.kit_answered ? '' : ' · not confirmed by them'}`
              : 'Not chosen yet'}
            {p.swag?.at && (
              <span className="block text-[12.5px] text-[var(--ink-2)]">
                Handed over {when(p.swag.at)}{p.swag.size ? `, size ${p.swag.size}` : ''}{o?.swag_by ? `, by ${o.swag_by}` : ''}
              </span>
            )}
          </Fact>
          {o && (
            <Fact label="Account">
              {o.account
                ? <>Signed in as {o.account.email}<span className="block text-[12.5px] text-[var(--ink-2)]">since {when(o.account.bound_at)}{BOUND[o.account.bound_by] ? `, ${BOUND[o.account.bound_by]}` : ''}</span></>
                : 'No account linked yet'}
            </Fact>
          )}
        </Panel>
      </div>

      {/* Said here because the panel that did it has gone: a check-in, an undo. */}
      <div ref={said} tabIndex={-1} className={flash ? 'panel px-4 py-3 outline-none' : 'sr-only'}>
        <Line said={flash} />
      </div>

      {cancelled ? (
        <p className="panel px-4 py-3 text-[13px] text-[var(--ink-2)]">
          This booking is cancelled. Nothing is sent to it and nothing can be changed on it here.
          {organiser && ' Its name and address can still be corrected below.'}
        </p>
      ) : (
        <>
          <MailActions p={p} canWelcome={organiser} canLink={has('checkin')} linkIssued={linkIssued} onDone={done} />
          <Desk p={p} canCheckIn={has('checkin')} onResult={result} onDone={done} />
        </>
      )}

      {/* The call list sets a size on the phone (14 Oct); an organiser corrects one. */}
      {(organiser || has('calls')) && !cancelled && <Kit p={p} onDone={done} />}
      {organiser && !cancelled && <Mistakes p={p} onResult={result} onDone={done} />}
      {organiser && <Details p={p} onDone={done} />}
      {organiser && p.game && !cancelled && <Game p={p} onDone={done} />}
      {organiser && !cancelled && <AccountAndLink p={p} onNewLink={() => setLinkIssued((n) => n + 1)} onDone={done} />}
      {o && <TheirMail mails={o.mails} />}
      {o && <TheirRecord entries={o.record} />}
    </div>
  );
}

/* ---- what they were sent, and what was done -------------------------------- */

function TheirMail({ mails }: { mails: PersonMail[] }) {
  return (
    <Panel title="Mail to them" count={mails.length}>
      {mails.length === 0 ? (
        <p className="px-4 py-3 text-[13px] text-[var(--ink-2)]">Nothing has been queued to this address.</p>
      ) : mails.map((m) => (
        <div key={m.id} className="flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold text-[var(--ink)]">{mailName(m)}</span>
            <span className="block break-words text-[12px] text-[var(--ink-2)]">
              {m.email} · {when(m.sent_at ?? m.created_at)}{m.approved_by ? ` · released by ${m.approved_by}` : ''}
              {m.error ? ` · ${m.error}` : ''}
            </span>
          </span>
          <Pill state={m.state} />
        </div>
      ))}
    </Panel>
  );
}

const doneBy = (by: string | null) => (!by || by.startsWith('self:') || by.startsWith('account:') ? '' : `by ${by}`);

function TheirRecord({ entries }: { entries: PersonEntry[] }) {
  return (
    <Panel title="What has been done" count={entries.length}>
      {entries.length === 0 ? (
        <p className="px-4 py-3 text-[13px] text-[var(--ink-2)]">Nothing yet. Each action on this page is written here with who did it.</p>
      ) : entries.map((e, i) => (
        <div key={`${e.at}-${i}`} className="border-b px-4 py-2.5 last:border-b-0">
          <span className="block text-[13.5px] text-[var(--ink)]">{entryText(e)}</span>
          <span className="block text-[12px] text-[var(--ink-2)]">{when(e.at)} {doneBy(e.by)}</span>
        </div>
      ))}
    </Panel>
  );
}
