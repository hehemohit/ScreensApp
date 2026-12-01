import { useCallback, useEffect, useState } from 'react';
import { api, type Suppression } from '@/api';
import { Button, Empty, Figure, Input, Pager, Panel, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';

const PAGE = 50;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/**
 * Addresses that must never be mailed again.
 *
 * On screen rather than only in the database because the number is a health
 * signal: complaints climbing is the earliest warning that a campaign is
 * landing badly, and the one number worth looking at before the next release.
 */
export function Suppressed({ embedded = false }: { embedded?: boolean } = {}) {
  const [rows, setRows] = useState<Suppression[] | null>(null);
  const [counts, setCounts] = useState<{ hardbounce: number; complaint: number; soft_bounced: number; total: number } | null>(null);
  const [q, setQ] = useState('');

  // A bounce rush after a large send is exactly when somebody is watching
  // this. The list below is paged and reloads when it is opened; the three
  // figures at the top move on their own.
  useLive('blocked', (d: { hardbounce: number; complaint: number; soft_bounced: number; total: number }) => setCounts(d));
  const [offset, setOffset] = useState(0);
  const [confirming, setConfirming] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    api.suppressions().then((s) => { setRows(s.rows); setCounts(s.counts); }).catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setOffset(0); }, [q]);

  const matched = (rows ?? []).filter((r) => !q.trim() || r.email.includes(q.trim().toLowerCase()));
  const page = matched.slice(offset, offset + PAGE);

  async function release(email: string) {
    setBusy(email);
    try { await api.unsuppress(email); setConfirming(''); load(); } finally { setBusy(''); }
  }

  return (
    <div className="grid gap-4">
      <div>
        {!embedded && <h1 className="t-title">Blocked addresses</h1>}
        <p className={embedded ? 'text-[13px] text-[var(--ink-2)]' : 'mt-1 text-[13px] text-[var(--ink-2)]'}>
          Refused when mail is queued, not when it is sent, so a blocked address never appears on any campaign.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Figure className="panel" n={counts ? counts.hardbounce.toLocaleString() : '0'} label="Hard bounced"
          state={counts?.hardbounce ? 'broken' : undefined} hint="The address does not exist" />
        {/* The one to watch: a rising complaint count is the earliest sign a
            campaign is landing badly, and it costs more than a bounce. */}
        <Figure className="panel" n={counts ? counts.complaint.toLocaleString() : '0'} label="Complaints"
          state={counts?.complaint ? 'broken' : undefined} hint="Marked us as spam" />
        <Figure className="panel" n={counts ? counts.soft_bounced.toLocaleString() : '0'} label="Soft bounced"
          hint="Temporary; still mailable" />
      </div>

      <Panel title="Never mailed again" count={counts?.total.toLocaleString()}
        action={<Input className="h-8 w-full text-[13px] sm:w-[220px]" placeholder="Search an address" aria-label="Search blocked addresses"
          value={q} onChange={(e) => setQ(e.target.value)} />}
        help="Allow one back only if you know the bounce was wrong.">
        {!rows ? <Skeleton rows={4} className="border-0" /> : matched.length === 0 ? (
          <Empty title={q ? `No blocked address matches “${q}”` : 'Nothing is blocked'}>
            {q ? 'Check the spelling, or search part of the address.' : 'ZeptoMail adds to this when a message hard-bounces or somebody reports spam.'}
          </Empty>
        ) : (
          <>
            {page.map((r) => (
              <div key={r.email} className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
                <div className="min-w-[min(100%,15rem)] flex-1">
                  <p className="fig break-all text-[13px]">{r.email}</p>
                  <p className="text-[12px] text-[var(--ink-2)]">
                    {r.reason === 'complaint' ? 'Reported as spam' : r.reason === 'asked' ? 'Asked to be removed' : 'Address does not exist'}{r.detail ? ` · ${r.detail}` : ''} · {day(r.created_at)}
                  </p>
                </div>
                {confirming === r.email ? (
                  <span className="flex items-center gap-1.5">
                    <span className="text-[12px] text-[var(--ink-2)]">Mail it again?</span>
                    <Button size="sm" variant="primary" disabled={busy === r.email} onClick={() => release(r.email)}>Yes, allow</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming('')}>Cancel</Button>
                  </span>
                ) : <Button size="sm" onClick={() => setConfirming(r.email)}>Allow again…</Button>}
              </div>
            ))}
            <Pager shown={Math.min(offset + page.length, matched.length)} total={matched.length}
              onPrev={offset > 0 ? () => setOffset(Math.max(0, offset - PAGE)) : undefined}
              onNext={offset + PAGE < matched.length ? () => setOffset(offset + PAGE) : undefined} />
          </>
        )}
      </Panel>
    </div>
  );
}
