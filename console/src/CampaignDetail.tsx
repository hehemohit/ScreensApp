import { useCallback, useEffect, useState } from 'react';
import { api, type Campaign, type Connection, type MailRow, type Progress } from '@/api';
import { Button, Empty, ErrorNote, Figure, Input, Pager, Panel, Pill, Skeleton, type State } from '@/components/ui/primitives';
import { statusOf } from '@/Campaigns';

const PAGE = 50;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "21 Sep 15:22": fixed three-letter months, since some browsers write "Sept". */
const when = (iso: string | null) => {
  if (!iso) return 'Not yet';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/* ---- how far along -------------------------------------------------------

  One bar and the four counts under it. The proportions are the point: what is
  still waiting on a person, what is moving, what is done.                    */

function Progression({ p }: { p: Progress }) {
  const total = Math.max(1, p.held + p.approved + p.sent + p.failed);
  const seg = [
    { n: p.sent, colour: 'var(--through)' }, { n: p.approved, colour: 'var(--moving)' },
    { n: p.failed, colour: 'var(--broken)' }, { n: p.held, colour: 'var(--held)' },
  ].filter((s) => s.n > 0);
  return (
    <>
      <div className="px-4 pt-4">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--line)]" aria-hidden>
          {seg.map((s, i) => <div key={i} style={{ width: `${(s.n / total) * 100}%`, background: s.colour }} />)}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4">
        <Figure n={p.sent.toLocaleString()} label="Sent" state="through" />
        <Figure n={p.held.toLocaleString()} label="Held" state="moving" />
        <Figure n={p.approved.toLocaleString()} label="Queued" state="moving" />
        <Figure n={p.failed.toLocaleString()} label="Failed" state="broken" />
      </div>
      {p.hours_left !== null && p.hours_left > 0 && (
        <p className="t-help px-4 pb-3">
          At <span className="fig">{p.per_hour.toLocaleString()}</span> an hour that is about{' '}
          <span className="fig">{p.hours_left}</span> hours of sending, if nothing else is added.
        </p>
      )}
    </>
  );
}

/* ---- adding people -------------------------------------------------------- */

function WhoItGoesTo({ tag, connections, onFilled }: { tag: string; connections: Connection[]; onFilled: () => void }) {
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(body: Parameters<typeof api.fill>[0]) {
    setBusy(true); setSaid('');
    const out = await api.fill(body);
    setBusy(false);
    setSaid(out.ok
      ? `Added ${out.added ?? 0}. Saw ${out.seen ?? 0}${out.skipped ? `, skipped ${out.skipped} with no address` : ''}${
        out.shared ? `, left out ${out.shared} that share an address with another booking (write to those one at a time)` : ''}${
        out.added === 0 && out.seen ? ' — everyone was already on it.' : '.'}`
      : out.error ?? 'That did not work.');
    if (out.ok) onFilled();
  }

  const sources: [string, Parameters<typeof api.fill>[0]][] = [
    ['Ticket-holders who opted in', { tag, from: 'attendees' }],
    ['Every ticket-holder, with their “me” link', { tag, from: 'prefs' }],
    ['Ticket-holders who have not answered preferences', { tag, from: 'prefs-missing' }],
    ...connections.filter((c) => !c.disconnected_at).map((c) =>
      [`New rows from ${c.label}`, { tag, connection_id: c.id }] as [string, Parameters<typeof api.fill>[0]]),
  ];

  return (
    <Panel title="Who it goes to" help="Blocked addresses are refused when mail is queued, so they never appear here.">
      <div className="grid gap-2 p-4">
        {sources.map(([label, body]) => (
          <button key={label} type="button" disabled={busy} onClick={() => run(body)}
            className="flex items-center justify-between gap-2 rounded-[var(--r)] border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2.5 text-left text-[13.5px] hover:border-[var(--line-strong)] disabled:opacity-60">
            {label} <span aria-hidden className="text-[var(--ink-3)]">+</span>
          </button>
        ))}
        <label className="lbl mt-2" htmlFor="c-paste">Add people by hand</label>
        <textarea id="c-paste" value={text} onChange={(e) => setText(e.target.value)} rows={3}
          placeholder="email, Name — one per line"
          className="ams-input fig w-full rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] p-2.5 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)]" />
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy || !text.trim()} onClick={() => run({ tag, text })}>Add to campaign</Button>
          {said && <span role="status" className="text-[12px] text-[var(--ink-2)]">{said}</span>}
        </div>
      </div>
    </Panel>
  );
}

/* ---- recipients ------------------------------------------------------------ */

function Recipients({ tag, version }: { tag: string; version: number }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ rows: MailRow[]; matched: number } | null>(null);

  useEffect(() => { setOffset(0); }, [q, state]);
  useEffect(() => {
    const t = setTimeout(() => {
      api.mail({ tag, q, state, offset, limit: PAGE }).then((m) => setData({ rows: m.rows, matched: m.matched })).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [tag, q, state, offset, version]);

  return (
    <Panel title="Recipients" count={data?.matched.toLocaleString()}
      action={
        <div className="flex w-full gap-2 sm:w-auto">
          <Input className="h-8 min-w-0 flex-1 text-[13px] sm:w-[180px] sm:flex-none" placeholder="Search an address" aria-label="Search recipients"
            value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={state} onChange={(e) => setState(e.target.value)} aria-label="Filter by state"
            className="h-8 rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-2 text-[13px] text-[var(--ink)]">
            <option value="">Any state</option>
            <option value="held">Held</option>
            <option value="approved">Queued</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      }>
      {!data ? <Skeleton rows={4} className="border-0" /> : data.rows.length === 0 ? (
        <Empty title={q || state ? 'Nobody matches that' : 'Nobody on this campaign yet'}>
          {q || state ? 'Clear the search or the filter to see everyone.' : 'Add people from the panel beside this one.'}
        </Empty>
      ) : (
        <>
          <div className="scroll-x">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-[var(--panel)]">
                <tr className="border-b">
                  <th className="lbl px-4 py-2 text-left">Address</th>
                  <th className="lbl px-4 py-2 text-left">Name</th>
                  <th className="lbl px-4 py-2 text-left">State</th>
                  <th className="lbl px-4 py-2 text-right">Sent</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="fig px-4 py-2.5">
                      {r.email}
                      {r.error && <div className="mt-0.5 font-sans text-[12px] text-[var(--broken)]">{r.error}{r.attempts > 1 ? ` (${r.attempts} tries)` : ''}</div>}
                    </td>
                    <td className="px-4 py-2.5">{r.name || <span className="text-[var(--ink-3)]">No name</span>}</td>
                    <td className="px-4 py-2.5"><Pill state={r.state as State} /></td>
                    <td className="fig whitespace-nowrap px-4 py-2.5 text-right text-[var(--ink-2)]">{when(r.sent_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager shown={Math.min(offset + data.rows.length, data.matched)} total={data.matched}
            onPrev={offset > 0 ? () => setOffset(Math.max(0, offset - PAGE)) : undefined}
            onNext={offset + PAGE < data.matched ? () => setOffset(offset + PAGE) : undefined} />
        </>
      )}
    </Panel>
  );
}

/* ---- the screen ------------------------------------------------------------

  The subject leads, because that is what the recipients read; the slug is
  filing. If anything is held, deciding about it is the first thing on the
  screen, and the release says the number out loud before it goes.          */

export function CampaignDetail({ tag, connections, onBack, onChange, onRelease }: {
  tag: string; connections: Connection[]; onBack: () => void; onChange: () => void;
  /** Opens the release review. Nothing is released from this screen. */
  onRelease: () => void;
}) {
  const [p, setP] = useState<(Progress & Campaign) | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(() => {
    // An unknown tag answers 200 with nothing in it, which is truthy once
    // parsed. Drawing that as a campaign is a blank screen, not an error.
    api.campaign(tag).then((c) => { if (c?.tag) setP(c); setMissing(!c?.tag); }).catch(() => setMissing(true));
    setVersion((v) => v + 1);
  }, [tag]);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    try { await fn(); load(); onChange(); } finally { setBusy(false); }
  }

  if (missing) {
    return (
      <ErrorNote title={`There is no campaign called “${tag}”`} action={<Button size="sm" onClick={onBack}>Back to Mail</Button>}>
        It may have been named differently. The campaign list has every one.
      </ErrorNote>
    );
  }
  if (!p) return <Skeleton rows={5} />;
  const st = statusOf(p.status);

  return (
    <div className="grid gap-4">
      <nav className="flex items-center gap-2 text-[13px]" aria-label="Breadcrumb">
        <button type="button" className="text-[var(--accent)] hover:underline" onClick={onBack}>Mail</button>
        <span aria-hidden className="text-[var(--ink-3)]">/</span>
        <span className="fig text-[var(--ink)]">{p.tag}</span>
      </nav>

      <div>
        <h1 className="t-title">{p.subject || p.tag}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--ink-2)]">
          <Pill state={st.tone}>{st.word}</Pill>
          <span className="fig text-[var(--ink)]">{p.tag}</span>
          <span>sent at <span className="fig">{p.per_hour.toLocaleString()}</span> an hour</span>
        </div>
      </div>

      {(p.held > 0 || p.approved > 0 || p.failed > 0) && (
        <div className="panel flex flex-wrap items-center gap-3 px-4 py-3" style={{ borderColor: 'color-mix(in srgb, var(--moving) 30%, transparent)' }}>
          {(
            <>
              <span className="flex-1 text-[14px]">
                {p.held > 0 ? <><strong className="fig">{p.held.toLocaleString()}</strong> held, waiting for you to release them.</>
                  : p.approved > 0 ? <><strong className="fig">{p.approved.toLocaleString()}</strong> going out now.</>
                  : <><strong className="fig">{p.failed.toLocaleString()}</strong> did not send.</>}
              </span>
              {p.held > 0 && <Button variant="outline" onClick={onRelease}>Review before release</Button>}
              {p.failed > 0 && <Button disabled={busy} onClick={() => act(() => api.retry(p.tag))}>Try {p.failed.toLocaleString()} again</Button>}
              {p.approved > 0 && <Button variant="danger" disabled={busy} onClick={() => act(() => api.hold(p.tag))}>Stop sending</Button>}
            </>
          )}
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Progress" action={<span className="fig text-[12px] text-[var(--ink-2)]">{p.sent.toLocaleString()} of {p.total.toLocaleString()}</span>}>
            <Progression p={p} />
          </Panel>

          {/* Sandboxed, and the response carries a CSP of its own: a mail
              template is a whole document, and rendering it inline would let it
              restyle the console around it. allow-popups so a link can open a
              normal tab (KonfHub's checkout); no script, forms or same-origin. */}
          <Panel title="What arrives" action={
            <a className="text-[12px] font-semibold" href={`/api/ams/campaigns/preview?tag=${encodeURIComponent(p.tag)}`}
              target="_blank" rel="noreferrer">Open in a tab</a>
          }>
            <iframe title={`Preview of ${p.subject || p.tag}`} src={`/api/ams/campaigns/preview?tag=${encodeURIComponent(p.tag)}`}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className="h-[440px] w-full rounded-b-[var(--r)] border-0 bg-white" />
          </Panel>

          <Recipients tag={p.tag} version={version} />
        </div>

        <div className="grid gap-4">
          <WhoItGoesTo tag={p.tag} connections={connections} onFilled={load} />
          <Panel title="Settings">
            <dl className="text-[13px]">
              {[
                ['Rate', <span className="fig">{p.per_hour.toLocaleString()} an hour</span>],
                ['Template', <span className="fig">{p.template}</span>],
                ['State', st.word],
                ['On it', <span className="fig">{p.total.toLocaleString()}</span>],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-3 border-b px-4 py-2.5 last:border-0">
                  <dt className="text-[var(--ink-2)]">{k}</dt><dd className="m-0 text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
