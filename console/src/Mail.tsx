import { useEffect, useState } from 'react';
import { api, type MailRow, type Total } from '@/api';
import { Button, Empty, Input, Pager, Panel, Pill, Skeleton, type State } from '@/components/ui/primitives';
import { isOneOff, isWelcomeResend } from '@/lib/mail';

const PAGE = 50;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string | null, none = 'Never') => {
  if (!iso) return none;
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};
const isTest = (tag: string) => /(^|-)test\d*$/.test(tag) || tag.includes('-test-');

/* ---- what has gone out, by campaign ----------------------------------------

  The campaign is the category: it is already what the queue groups by, so a
  second taxonomy beside it would only be two things to keep in step. The
  subject leads, because that is what people received.                      */

type Folded = { title: string; n: number; held: number; approved: number; sent: number; failed: number; last_sent: string | null };

function ByCampaign({ totals, active, onPick }: { totals: Total[]; active: string; onPick: (tag: string) => void }) {
  const [showTests, setShowTests] = useState(false);
  const grand = totals.reduce((a, t) => a + t.sent, 0);
  const tests = totals.filter((t) => isTest(t.tag)).length;
  /*
   * Mail sent one at a time is not a campaign. Each desk resend and each
   * welcome sent by hand has a tag of its own, and listed here they were a
   * row apiece: on the day, a few hundred rows of one mail each above the
   * campaigns somebody made. They are summed into one line per kind. The one
   * being looked at (a link from somebody's page) still shows on its own.
   */
  const one = (t: Total) => isOneOff(t.tag) && t.tag !== active;
  const fold = (title: string, rows: Total[]): Folded | null => (rows.length === 0 ? null : {
    title, n: rows.length,
    held: rows.reduce((a, t) => a + t.held, 0), approved: rows.reduce((a, t) => a + t.approved, 0),
    sent: rows.reduce((a, t) => a + t.sent, 0), failed: rows.reduce((a, t) => a + t.failed, 0),
    last_sent: rows.map((t) => t.last_sent).filter(Boolean).sort().pop() ?? null,
  });
  const folded = [
    fold('Login links sent by hand', totals.filter((t) => one(t) && !isWelcomeResend(t.tag))),
    fold('Welcomes sent by hand', totals.filter((t) => one(t) && isWelcomeResend(t.tag))),
  ].filter((f): f is Folded => f !== null);
  const shown = totals.filter((t) => !one(t) && (showTests || !isTest(t.tag) || t.tag === active));
  const num = (n: number, tone: string) => (
    <td className="fig px-4 py-2.5 text-right" style={{ color: n ? `var(--${tone})` : 'var(--ink-3)' }}>{n.toLocaleString()}</td>
  );

  return (
    <Panel title="By campaign" count={`${grand.toLocaleString()} sent`}
      action={tests > 0 ? (
        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--ink-2)]">
          <input type="checkbox" checked={showTests} onChange={(e) => setShowTests(e.target.checked)} />
          Show test sends <span className="fig">({tests})</span>
        </label>
      ) : undefined}>
      {totals.length === 0 ? <Empty title="Nothing has been queued yet" /> : (
        <div className="scroll-x">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b">
                <th className="lbl px-4 py-2 text-left">Campaign</th>
                {['Held', 'Queued', 'Sent', 'Failed', 'Last sent'].map((h) => <th key={h} className="lbl px-4 py-2 text-right">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.tag} onClick={() => onPick(active === t.tag ? '' : t.tag)} aria-selected={active === t.tag}
                  className="cursor-pointer border-b last:border-0 hover:bg-[var(--panel-2)]"
                  style={active === t.tag ? { background: 'var(--accent-bg)' } : undefined}>
                  <td className="max-w-[420px] px-4 py-2.5">
                    <div className="truncate">{t.subject || t.tag}</div>
                    <div className="fig truncate text-[12px] text-[var(--ink-2)]">{t.tag}</div>
                  </td>
                  {num(t.held, 'held')}{num(t.approved, 'moving')}{num(t.sent, 'through')}{num(t.failed, 'broken')}
                  <td className="fig whitespace-nowrap px-4 py-2.5 text-right text-[12px] text-[var(--ink-2)]">{when(t.last_sent)}</td>
                </tr>
              ))}
              {folded.map((f) => (
                <tr key={f.title} className="border-b last:border-0">
                  <td className="max-w-[420px] px-4 py-2.5">
                    <div className="truncate">{f.title}</div>
                    <div className="truncate text-[12px] text-[var(--ink-2)]">{f.n.toLocaleString()} sent one at a time, each from a person’s page or the desk</div>
                  </td>
                  {num(f.held, 'held')}{num(f.approved, 'moving')}{num(f.sent, 'through')}{num(f.failed, 'broken')}
                  <td className="fig whitespace-nowrap px-4 py-2.5 text-right text-[12px] text-[var(--ink-2)]">{when(f.last_sent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/* ---- the last fortnight -----------------------------------------------------

  Bars rather than a line: daily totals, and the question is "was anything sent
  that day, and roughly how much", not the trend.                            */

function Fortnight({ byDay }: { byDay: { day: string; tag: string; n: number }[] }) {
  const perDay = new Map<string, number>();
  byDay.forEach((r) => perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.n));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = d.toISOString().slice(0, 10);
    return { key, label: String(d.getDate()), n: perDay.get(key) ?? 0 };
  });
  const peak = Math.max(1, ...days.map((d) => d.n));

  return (
    <Panel title="Last fortnight" help={<>Busiest day: <span className="fig">{peak.toLocaleString()}</span> sent. The domain is warmed for about 1,000 an hour.</>}>
      <div className="flex items-end gap-1 px-4 pb-3 pt-4" style={{ height: 96 }} role="img"
        aria-label={days.map((d) => `${d.key}: ${d.n}`).join(', ')}>
        {days.map((d) => (
          <div key={d.key} className="flex flex-1 flex-col items-center gap-1" title={`${d.key}: ${d.n.toLocaleString()} sent`}>
            <div className="w-full rounded-t-[2px]"
              style={{ height: `${Math.max(d.n > 0 ? 3 : 1, (d.n / peak) * 58)}px`, background: d.n > 0 ? 'var(--through)' : 'var(--line)' }} />
            <span className="fig text-[10px] text-[var(--ink-3)]">{d.label}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ---- every mail -------------------------------------------------------------- */

export function Mail({ embedded = false }: { embedded?: boolean } = {}) {
  const [totals, setTotals] = useState<Total[] | null>(null);
  const [byDay, setByDay] = useState<{ day: string; tag: string; n: number }[]>([]);
  const [rows, setRows] = useState<MailRow[] | null>(null);
  const [matched, setMatched] = useState(0);
  const [tag, setTag] = useState('');
  const [state, setState] = useState('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);

  useEffect(() => { setOffset(0); }, [tag, state, q]);
  useEffect(() => {
    const t = setTimeout(() => {
      api.mail({ tag, state, q, offset, limit: PAGE }).then((m) => {
        setRows(m.rows); setMatched(m.matched); setTotals(m.totals); setByDay(m.by_day);
      }).catch(() => setRows([]));
    }, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [tag, state, q, offset]);

  return (
    <div className="grid gap-4">
      {embedded ? (
        <p className="text-[13px] text-[var(--ink-2)]">Every mail AMS has queued, and what became of it. Pick a campaign to see only its mail.</p>
      ) : (
        <div>
          <h1 className="t-title">Everything sent</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">Every mail AMS has queued, and what became of it. Pick a campaign to see only its mail.</p>
        </div>
      )}

      {totals ? <ByCampaign totals={totals} active={tag} onPick={setTag} /> : <Skeleton rows={4} />}
      <Fortnight byDay={byDay} />

      <Panel title={tag ? `Mail in ${tag}` : 'Every mail'} count={matched.toLocaleString()}
        action={
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
            <Input className="h-8 min-w-[10rem] flex-1 text-[13px] sm:w-[200px] sm:flex-none" placeholder="Address or name" aria-label="Search mail"
              value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={state} onChange={(e) => setState(e.target.value)} aria-label="Filter by state"
              className="h-8 rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-2 text-[13px] text-[var(--ink)]">
              <option value="">Any state</option>
              <option value="held">Held</option>
              <option value="approved">Queued</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </select>
            {tag && <Button size="sm" variant="quiet" onClick={() => setTag('')}>Show every campaign</Button>}
          </div>
        }>
        {!rows ? <Skeleton rows={5} className="border-0" /> : rows.length === 0 ? (
          <Empty title={q || state || tag ? 'Nothing matches those filters' : 'No mail yet'}>
            {q || state || tag ? 'Clear the search, the state or the campaign to see more.' : 'Mail appears here the moment a campaign queues it.'}
          </Empty>
        ) : (
          <>
            <div className="scroll-x">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b">
                    <th className="lbl px-4 py-2 text-left">Address</th>
                    <th className="lbl px-4 py-2 text-left">Mail</th>
                    <th className="lbl px-4 py-2 text-left">State</th>
                    <th className="lbl px-4 py-2 text-right">When</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="px-4 py-2.5">
                        <div className="fig">{r.email}</div>
                        {r.name && <div className="text-[12px] text-[var(--ink-2)]">{r.name}</div>}
                      </td>
                      <td className="max-w-[360px] px-4 py-2.5">
                        <div className="truncate">{r.subject || r.tag}</div>
                        <div className="fig truncate text-[12px] text-[var(--ink-2)]">{r.tag}</div>
                        {r.error && <div className="mt-0.5 text-[12px] text-[var(--broken)]">{r.error}{r.attempts > 1 ? ` (${r.attempts} tries)` : ''}</div>}
                      </td>
                      <td className="px-4 py-2.5"><Pill state={r.state as State} /></td>
                      <td className="fig whitespace-nowrap px-4 py-2.5 text-right text-[var(--ink-2)]">{when(r.sent_at ?? r.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager shown={Math.min(offset + rows.length, matched)} total={matched}
              onPrev={offset > 0 ? () => setOffset(Math.max(0, offset - PAGE)) : undefined}
              onNext={offset + PAGE < matched ? () => setOffset(offset + PAGE) : undefined} />
          </>
        )}
      </Panel>
    </div>
  );
}
