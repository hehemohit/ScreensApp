import { useEffect, useState } from 'react';
import { api, type Campaign, type Connection } from '@/api';
import { Button, Field, Input, Panel, Pill, button } from '@/components/ui/primitives';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/* ---- one attached sheet ---------------------------------------------------- */

function Sheet({ c, campaigns, busy, onPoll, onChange }: {
  c: Connection; campaigns: Campaign[]; busy: boolean; onPoll: () => void; onChange: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="grid gap-2.5 border-b px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="t-identity flex flex-wrap items-center gap-2">
            {c.label}
            {c.disconnected_at && <Pill state="broken">Disconnected</Pill>}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--ink-2)]">
            {c.tab_name || 'First tab'} · read to row <span className="fig">{c.last_row_seen}</span>
            {c.last_polled_at && <> · last checked <span className="fig">{when(c.last_polled_at)}</span></>}
          </p>
          {c.disconnected_at && (
            <p className="mt-1 text-[12px] text-[var(--broken)]">{c.last_error ?? 'Google stopped letting us read it.'} Connect Google again to fix it.</p>
          )}
        </div>
        {confirming ? (
          <span className="flex items-center gap-1.5">
            <span className="text-[12px] text-[var(--ink-2)]">Stop reading this sheet?</span>
            <Button size="sm" variant="danger" onClick={() => api.removeSheet(c.id).then(onChange)}>Yes, remove</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
          </span>
        ) : (
          <span className="flex gap-1.5">
            <Button size="sm" disabled={busy} onClick={onPoll}>Check now</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(true)}>Remove…</Button>
          </span>
        )}
      </div>

      {/* Off by default. A sheet attached to have a look at must not quietly
          become a mailing list, so feeding a campaign is a choice somebody
          makes and can see. */}
      <label className="flex flex-wrap items-center gap-2">
        <span className="lbl">Feeds</span>
        <select value={c.campaign_tag ?? ''} onChange={(e) => api.feedSheet(c.id, e.target.value || null).then(onChange)}
          className="h-8 max-w-full rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-2 text-[13px] text-[var(--ink)]">
          <option value="">No campaign, only when checked by hand</option>
          {campaigns.map((k) => <option key={k.tag} value={k.tag}>{k.subject ? `${k.subject} (${k.tag})` : k.tag}</option>)}
        </select>
        {c.campaign_tag && <span className="t-help">Checked every 10 minutes. New rows land held.</span>}
      </label>
    </div>
  );
}

/**
 * Attached spreadsheets.
 *
 * A disconnected sheet is shown loudly rather than as an empty list, because
 * silence and "nobody signed up" look identical on a screen — and a dead token
 * during a campaign would read as a quiet week rather than as a broken
 * connection.
 */
export function Sheets({ connections, onChange }: { connections: Connection[]; onChange: () => void }) {
  const [google, setGoogle] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.sheets().then((s) => setGoogle(s.google)).catch(() => {});
    api.campaigns().then((c) => setCampaigns(c.campaigns)).catch(() => {});
  }, []);

  // The callback bounces back here with a message in the query string, since
  // the browser arrives from google.com and cannot carry state any other way.
  useEffect(() => {
    const msg = new URLSearchParams(location.search).get('google');
    if (msg) {
      setSaid({ ok: true, text: msg });
      history.replaceState(null, '', location.pathname);
    }
  }, []);

  async function attach(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setSaid(null);
    const out = await api.attachSheet({ url, label });
    setBusy(false);
    setSaid(out.ok ? { ok: true, text: `Attached “${out.title}”.` } : { ok: false, text: out.error ?? 'That did not work.' });
    if (out.ok) { setUrl(''); setLabel(''); onChange(); }
  }

  async function poll(id: number) {
    setBusy(true); setSaid(null);
    const out = await api.pollSheet(id);
    setBusy(false);
    const n = out.rows?.length ?? 0;
    setSaid(out.ok
      ? { ok: true, text: `Read ${n} new row${n === 1 ? '' : 's'}${out.skipped ? `, ${out.skipped} without an address` : ''}.` }
      : { ok: false, text: out.error ?? 'The sheet could not be read.' });
    onChange();
  }

  return (
    <Panel title="Sheets" count={connections.length || undefined}
      help="The sheet stays private. AMS only ever reads it."
      action={google
        ? <Pill state="held">Not set up</Pill>
        : <a href="/api/ams/google/start" className={button({ size: 'sm' })}>Connect Google</a>}>
      {google ? (
        <p className="px-4 py-5 text-[13px] text-[var(--ink-2)]">{google}. Add it to the environment and restart AMS.</p>
      ) : (
        <>
          {connections.length === 0
            ? <p className="px-4 py-5 text-[13px] text-[var(--ink-2)]">No sheet attached yet. Connect Google, then paste the link to a form’s responses below.</p>
            : connections.map((c) => (
              <Sheet key={c.id} c={c} campaigns={campaigns} busy={busy} onPoll={() => poll(c.id)} onChange={onChange} />
            ))}

          <form onSubmit={attach} className="grid gap-3 border-t p-4">
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_200px_auto]">
              <Field label="Google Sheets link">
                <Input placeholder="https://docs.google.com/spreadsheets/…" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <Field label="Name">
                <Input placeholder="Optional" value={label} onChange={(e) => setLabel(e.target.value)} />
              </Field>
              <Button type="submit" className="h-10" disabled={busy || !url.trim()}>{busy ? 'Attaching…' : 'Attach sheet'}</Button>
            </div>
            {said && <p role="status" className="text-[13px]" style={{ color: said.ok ? 'var(--through)' : 'var(--broken)' }}>{said.text}</p>}
          </form>
        </>
      )}
    </Panel>
  );
}
