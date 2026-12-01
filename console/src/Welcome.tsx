import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type WelcomeOverview, type ImportResult } from '@/api';
import { Button, Empty, ErrorNote, Figure, Panel, Pill, Skeleton, type State } from '@/components/ui/primitives';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string | null) => {
  if (!iso) return 'Not sent yet';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/**
 * The welcome, and nothing else.
 *
 * Every other screen answers "did this campaign send". This one answers the
 * question that runs until the day: has everybody who booked been told where
 * their boarding pass is. It never finishes, and it is easy to lose inside a
 * list of campaigns.
 */
export function Welcome({ onRelease, onBack }: {
  /** Opens the release review for the held welcomes. Nothing is released from here. */
  onRelease: () => void; onBack: () => void;
}) {
  const [d, setD] = useState<WelcomeOverview | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [imported, setImported] = useState<ImportResult | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api.welcome().then(setD).catch(() => setError('The welcome did not load.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(what: string, fn: () => Promise<string>) {
    setBusy(what); setError(''); setNote('');
    try { setNote(await fn()); } catch (e) { setError((e as Error).message); }
    setBusy(''); load();
  }

  async function upload(f: File) {
    setImported(null);
    await run('import', async () => {
      const out = await api.welcomeImport(f);
      setImported(out.imported);
      return `${out.imported.written} of ${out.imported.seen} rows taken; ${out.queued.queued} welcome${out.queued.queued === 1 ? '' : 's'} queued.`;
    });
    if (file.current) file.current.value = '';
  }

  if (!d && !error) return <Skeleton rows={6} />;
  const a = d?.attendees;
  const mail = d?.mail ?? {};
  const held = mail.held ?? 0;

  return (
    <div className="grid gap-4">
      <nav className="flex items-center gap-2 text-[13px]" aria-label="Breadcrumb">
        <button type="button" className="text-[var(--accent)] hover:underline" onClick={onBack}>Mail</button>
        <span aria-hidden className="text-[var(--ink-3)]">/</span>
        <span className="text-[var(--ink)]">Welcome</span>
      </nav>
      <div>
        <h1 className="t-title">Welcome</h1>
        <p className="mt-1 text-[13px] text-[var(--ink-2)]">Every booking gets its own boarding pass link by mail. This is who is still owed one.</p>
      </div>

      {error && <ErrorNote title={error}>Nothing was changed. Reload the page to try again.</ErrorNote>}
      {note && <p role="status" className="panel px-4 py-2.5 text-[13px]" style={{ borderColor: 'var(--through)', background: 'var(--through-bg)' }}>{note}</p>}

      {/* The one number worth watching: everything else describes what has
          happened; this describes who is still owed something. */}
      <Panel title="Waiting for a welcome"
        help={<>A welcome is queued the moment a booking arrives, carrying that person's own link, and waits until it is released.
          {d?.campaign && <> The campaign is <strong>{d.campaign.status}</strong>, at <span className="fig">{d.campaign.per_hour.toLocaleString()}</span> an hour.</>}</>}
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" disabled={!!busy} onClick={() => run('backfill', async () => {
              const o = await api.welcomeBackfill();
              return `${o.queued} queued, out of ${o.considered} considered.`;
            })}>{busy === 'backfill' ? 'Queueing…' : 'Queue the missing'}</Button>
            {held > 0 && <Button size="sm" onClick={onRelease}>Review {held.toLocaleString()} held</Button>}
          </div>
        }>
        <div className="grid grid-cols-2 border-b sm:grid-cols-4">
          <Figure n={(d?.waiting ?? 0).toLocaleString()} label="Owed a welcome" state={d && d.waiting > 0 ? 'broken' : undefined}
            hint="Booked, said yes, not queued" />
          <Figure n={(mail.sent ?? 0).toLocaleString()} label="Sent" state={mail.sent ? 'through' : undefined} />
          <Figure n={held.toLocaleString()} label="Held" state={held ? 'moving' : undefined} hint={held ? 'Waiting on you' : undefined} />
          <Figure n={(mail.failed ?? 0).toLocaleString()} label="Failed" state={(mail.failed ?? 0) > 0 ? 'broken' : undefined} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4">
          <Figure n={(a?.attendees ?? 0).toLocaleString()} label="Booked" hint="Not cancelled" />
          <Figure n={(a?.consented ?? 0).toLocaleString()} label="Said yes" />
          {/* Never asked and answered no are different facts, and only one of
              them can be changed by asking again. */}
          <Figure n={(a?.no_consent ?? 0).toLocaleString()} label="Said no" />
          <Figure n={(a?.unasked ?? 0).toLocaleString()} label="Not asked" />
        </div>
      </Panel>

      <Panel title="Attendees the webhook never saw"
        help="Upload KonfHub's attendee export for the time before AMS was reachable. Uploading the same export twice is safe.">
        <div className="grid gap-3 p-4">
          <details className="text-[13px] text-[var(--ink-2)]">
            <summary className="cursor-pointer font-semibold text-[var(--ink)]">How this works</summary>
            <p className="mt-2 max-w-[62ch]">
              Every row is read the same way a webhook would have been, so the consent answer and the coupon code,
              which exist nowhere else, are kept. Rows are matched on booking id and updated rather than duplicated,
              and welcomes are queued for anyone new.
            </p>
          </details>
          <div className="flex flex-wrap items-center gap-3">
            <input ref={file} type="file" accept=".xlsx" className="text-[13px]" disabled={!!busy}
              aria-label="KonfHub attendee export"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
            {busy === 'import' && <span className="text-[13px] text-[var(--ink-3)]">Reading…</span>}
          </div>
          {imported && (
            <div className="text-[13px]">
              <span className="fig">{imported.seen}</span> rows read, <span className="fig">{imported.written}</span> written,{' '}
              <span className="fig">{imported.skipped}</span> already current
              {imported.noBookingId > 0 && <>, <span className="fig text-[var(--broken)]">{imported.noBookingId}</span> without a booking id</>}
              {imported.reasons.length > 0 && (
                <ul className="t-help mt-1.5 grid gap-0.5">{imported.reasons.map((r) => <li key={r}>· {r}</li>)}</ul>
              )}
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Recently" count={d?.recent?.length}>
        {!d?.recent?.length ? <Empty title="No welcomes yet">They appear here as bookings arrive and are released.</Empty> : (
          <div className="scroll-x">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b">
                  <th className="lbl px-4 py-2 text-left">Address</th>
                  <th className="lbl px-4 py-2 text-left">State</th>
                  <th className="lbl px-4 py-2 text-right">When</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((r) => (
                  <tr key={r.email + r.state} className="border-b last:border-0">
                    <td className="fig px-4 py-2.5">{r.email}</td>
                    <td className="px-4 py-2.5">
                      <Pill state={r.state as State} />
                      {r.error && <div className="mt-0.5 text-[12px] text-[var(--broken)]">{r.error}</div>}
                    </td>
                    <td className="fig whitespace-nowrap px-4 py-2.5 text-right text-[var(--ink-2)]">{when(r.sent_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
