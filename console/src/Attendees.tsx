import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type Attendee, type RosterFilters } from '@/api';
import { Button, Empty, Input, ListRow, Pager, Panel, Skeleton, Stamp } from '@/components/ui/primitives';
import { AttendeeDetail } from '@/AttendeeDetail';
import { useLive } from '@/live';

const PAGE = 50;
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const NO_FILTERS: RosterFilters = { status: '', ticket: '', account: '', kit: '', size: '' };
/*
 * The search and the filters are kept in this browser (the organiser, 6
 * October: "persistent search"), so opening a person, going back, or a reload
 * finds the list as it was left. Only on this device: nothing about it is sent.
 */
const KEPT = 'ams-attendees-search';
function kept(): { q: string; f: RosterFilters } {
  try {
    const v = JSON.parse(localStorage.getItem(KEPT) ?? 'null');
    if (v && typeof v.q === 'string' && v.f && typeof v.f === 'object') return { q: v.q, f: { ...NO_FILTERS, ...v.f } };
  } catch { /* nothing kept, or storage is off */ }
  return { q: '', f: NO_FILTERS };
}
const keep = (q: string, f: RosterFilters) => { try { localStorage.setItem(KEPT, JSON.stringify({ q, f })); } catch { /* fine */ } };
/** Where the list and the person sit side by side (Tailwind's `lg`). */
const wide = () => typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;

/**
 * Everybody, and one person at a time.
 *
 * The list is the roster the Overview and the Door already read; what is new
 * is that a row opens. The person appears beside the list on a wide screen
 * and in its place on a phone, at /attendees/<booking id>, so somebody can be
 * linked to, reloaded, and come back to with the back button.
 *
 * What can be done to them is on their own page, and depends on who is
 * looking: the door sees the desk's actions, an organiser sees the fixes.
 */
export function Attendees({ gates, selected, onSelect, onChange }: {
  gates: string[]; selected: string; onSelect: (bookingId: string) => void; onChange: () => void;
}) {
  const [q, setQ] = useState(() => kept().q);
  const [f, setF] = useState<RosterFilters>(() => kept().f);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ total: number; matched: number; rows: Attendee[]; tickets?: string[] } | null>(null);
  const filtering = Object.values(f).some(Boolean);
  const [failed, setFailed] = useState<'' | 'refused' | 'lost'>('');
  const asked = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const person = useRef<HTMLDivElement>(null);
  const turned = useRef(false);
  // Where the list was when a row was opened from it, to come back to.
  const place = useRef<number | null>(null);

  const load = useCallback(() => {
    // Only the newest answer is drawn: the result for "Asha" must not land
    // after, and over, the result for "Asha M".
    const mine = ++asked.current;
    api.attendees(q, offset, PAGE, f).then((d) => {
      if (mine !== asked.current) return;
      setData(d); setFailed('');
      // A new page starts at its first row, not wherever the last one was left.
      if (turned.current) { turned.current = false; top.current?.scrollIntoView({ block: 'start' }); }
    }).catch((e) => {
      if (mine !== asked.current) return;
      setFailed(e instanceof ApiError && e.status === 403 ? 'refused' : 'lost');
    });
  }, [q, f, offset]);

  useEffect(() => { setOffset(0); keep(q, f); }, [q, f]);
  useEffect(() => {
    // Debounced, because this searches a real table on every keystroke.
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  // Somebody booking or walking in changes a row; the list should not need a reload to say so.
  useLive('booking', load);
  useLive('checkin', load);

  const turn = (to: number) => { turned.current = true; setOffset(to); };
  const open = (id: string) => { place.current = window.scrollY; onSelect(id); };
  // Opened from the list: the browser's Back is the way back, so the phone's
  // button uses it and does not leave a second copy of the person behind it.
  const back = () => { if (place.current !== null) history.back(); else onSelect(''); };

  useEffect(() => {
    if (selected) { if (person.current) person.current.scrollTop = 0; return; }
    // Back on the list, on a phone, where the person had taken its place.
    const y = place.current;
    place.current = null;
    if (y !== null && !wide()) requestAnimationFrame(() => window.scrollTo(0, y));
  }, [selected]);

  const list = (
    <Panel title="Everybody" count={data ? (q || filtering ? `${data.matched.toLocaleString()} of ${data.total.toLocaleString()}` : data.total.toLocaleString()) : undefined}>
      {/* The search and the filters stay in view down a long list. */}
      <div className="sticky top-0 z-10 grid gap-2 border-b bg-[var(--panel)] px-4 py-3">
        <Input className="h-9 w-full rounded-full bg-[var(--bg)] px-3.5" placeholder="Name, address or booking id"
          aria-label="Search attendees" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap items-center gap-1.5">
          <Pick label="Status" value={f.status} onChange={(v) => setF({ ...f, status: v as RosterFilters['status'] })}
            options={[['registered', 'Booked'], ['checked_in', 'Checked in'], ['cancelled', 'Cancelled']]} />
          <Pick label="Ticket" value={f.ticket} onChange={(v) => setF({ ...f, ticket: v })}
            options={(data?.tickets ?? (f.ticket ? [f.ticket] : [])).map((t) => [t, t])} />
          <Pick label="Account" value={f.account} onChange={(v) => setF({ ...f, account: v as RosterFilters['account'] })}
            options={[['yes', 'Connected'], ['no', 'Not connected']]} />
          <Pick label="Kit" value={f.kit} onChange={(v) => setF({ ...f, kit: v as RosterFilters['kit'] })}
            options={[['saved', 'Saved'], ['not', 'Not saved']]} />
          {/* "not given" first: the call list works through it (14 Oct). */}
          <Pick label="Size" value={f.size} onChange={(v) => setF({ ...f, size: v })}
            options={[['none', 'not given'], ...SIZES.map((x): [string, string] => [x, x])]} />
          {(q || filtering) && (
            <button type="button" className="ml-auto text-[12px] text-[var(--ink-2)] underline"
              onClick={() => { setQ(''); setF(NO_FILTERS); }}>Clear</button>
          )}
        </div>
      </div>
      {failed === 'refused' ? (
        <Empty title="Your account may not see the attendee list">
          It needs Door or Mail. Someone who manages access can tick one for you under Who has access.
        </Empty>
      ) : failed ? (
        <Empty title="The list did not load" action={<Button size="sm" onClick={load}>Try again</Button>}>
          The service did not answer. Check the connection.
        </Empty>
      ) : !data ? <Skeleton rows={5} className="border-0" /> : data.rows.length === 0 ? (
        <Empty title={q ? `Nobody matches “${q}”` : filtering ? 'Nobody matches these filters' : 'No bookings yet'}>
          {q ? 'Try part of the name, the organisation, the address or the booking id.'
            : filtering ? 'Loosen a filter, or Clear them all.' : 'Bookings appear here the moment KonfHub sends them.'}
        </Empty>
      ) : (
        <>
          {data.rows.map((a) => (
            <ListRow key={a.booking_id} onClick={() => open(a.booking_id)} current={a.booking_id === selected}
              title={a.name || 'Unnamed'}
              detail={<>
                {/* The id first, so a long organisation cannot push it out, and so a search by id shows why a row matched. */}
                <span className="block truncate"><span className="fig">{a.booking_id}</span>{a.ticket_name ? ` · ${a.ticket_name}` : ''}{a.organisation ? ` · ${a.organisation}` : ''}</span>
                {/* Wrapped, never cut: two people at one company differ only here. */}
                <span className="block whitespace-normal break-all">{a.email ?? 'No address'}</span>
              </>}
              end={a.reg_status === 'checked_in' ? <Stamp state="through">Checked in</Stamp>
                : a.reg_status === 'cancelled' ? <Stamp state="broken">Cancelled</Stamp>
                : <Stamp state="held">Booked</Stamp>} />
          ))}
          <Pager shown={Math.min(offset + data.rows.length, data.matched)} total={data.matched}
            onPrev={offset > 0 ? () => turn(Math.max(0, offset - PAGE)) : undefined}
            onNext={offset + PAGE < data.matched ? () => turn(offset + PAGE) : undefined} />
        </>
      )}
    </Panel>
  );

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="t-title">Attendees</h1>
        <p className="mt-1 text-[13px] text-[var(--ink-2)]">
          Find a person, then act on their booking. What you change here is recorded against your account.
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        {/* On a phone the person takes the list's place; on a desk they sit side by side. */}
        <div ref={top} className={`scroll-mt-4 ${selected ? 'hidden lg:block' : ''}`}>{list}</div>
        {/*
          * Beside the list the person stays in view and scrolls on its own.
          * The list is fifty rows tall, and a person opened from row forty
          * used to appear beside row one, two screens above the click.
          */}
        {/*
          The person stays in view beside a long list, and scrolls within the
          window's height when their details run past it. No bar of its own:
          a second scrollbar beside the page's read as a fault (the organiser,
          3 Oct), and the wheel carries on to the page at either end.
        */}
        <div ref={person} className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
          {selected ? (
            <AttendeeDetail id={selected} gates={gates} onBack={back}
              onChange={() => { load(); onChange(); }} />
          ) : (
            <div className="hidden lg:block">
              <Empty title="Choose a person">Their booking, their mail and what can be done about it open here.</Empty>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** One filter: a small select whose first choice is "any". */
function Pick({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className={`h-8 max-w-[14rem] rounded-full border bg-[var(--bg)] px-2.5 text-[12px] ${value ? 'border-[var(--ink-2)] font-semibold text-[var(--ink)]' : 'text-[var(--ink-2)]'}`}>
      <option value="">{label}: any</option>
      {/* The label stays in the chosen value too: "Kit: saved", not a bare "Saved". */}
      {options.map(([v, l]) => <option key={v} value={v}>{`${label}: ${l}`}</option>)}
    </select>
  );
}
