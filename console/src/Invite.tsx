import { useCallback, useEffect, useState } from 'react';
import { api, type Campaign, type Connection, type Progress } from '@/api';
import { Sheets } from '@/Sheets';
import { CHECKOUT, ALL_TICKETS } from '@/tickets';
import { Button, Empty, ErrorNote, Figure, Panel, Pill } from '@/components/ui/primitives';
import { statusOf } from '@/Campaigns';

/**
 * Inviting people to buy, and nothing else.
 *
 * The mirror of the welcome screen: the welcome answers "has everybody who
 * booked been told about their pass", this answers "has everybody we promised a
 * head start actually had it". An invite's audience comes from a spreadsheet
 * somebody maintains, which is why the sheet connector lives here rather than
 * beside the campaign list.
 */
export function Invite({ connections, onChange, onRelease, onBack }: {
  connections: Connection[]; onChange: () => void;
  /** Opens the release review for one campaign. Nothing is released from here. */
  onRelease: (tag: string) => void; onBack: () => void;
}) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const load = useCallback(async () => {
    try {
      const { campaigns: all } = await api.campaigns();
      setCampaigns(all);
      // Only the ones a sheet feeds; anything else belongs to another screen.
      const fed = new Set(connections.map((c) => c.campaign_tag).filter(Boolean) as string[]);
      const got = await Promise.all([...fed].map(async (t) => [t, await api.progress(t)] as const));
      setProgress(Object.fromEntries(got));
      setError('');
    } catch { setError('The campaigns did not load.'); }
  }, [connections]);
  useEffect(() => { load(); }, [load]);

  const fed = campaigns.filter((c) => connections.some((k) => k.campaign_tag === c.tag));
  const totals = Object.values(progress).reduce(
    (a, p) => ({ held: a.held + p.held, sent: a.sent + p.sent, failed: a.failed + p.failed }), { held: 0, sent: 0, failed: 0 });


  function copy(url: string, id: string) {
    navigator.clipboard?.writeText(url).then(() => { setCopied(id); setTimeout(() => setCopied(''), 1500); }).catch(() => {});
  }

  return (
    <div className="grid gap-4">
      <nav className="flex items-center gap-2 text-[13px]" aria-label="Breadcrumb">
        <button type="button" className="text-[var(--accent)] hover:underline" onClick={onBack}>Mail</button>
        <span aria-hidden className="text-[var(--ink-3)]">/</span>
        <span className="text-[var(--ink)]">Invite to buy</span>
      </nav>
      <div>
        <h1 className="t-title">Invite to buy</h1>
        <p className="mt-1 text-[13px] text-[var(--ink-2)]">People promised a head start, from the sheets attached below. Rows land held.</p>
      </div>

      {error && <ErrorNote title={error}>Reload the page to try again.</ErrorNote>}
      {note && <p role="status" className="panel px-4 py-2.5 text-[13px]" style={{ borderColor: 'var(--through)', background: 'var(--through-bg)' }}>{note}</p>}

      <Panel title="Invitations" help="Releasing starts the campaign and it sends at its own rate; stopping it holds the rest again.">
        <div className="grid grid-cols-3 border-b">
          <Figure n={totals.held.toLocaleString()} label="Waiting to go" state={totals.held ? 'moving' : undefined}
            hint={totals.held ? 'Nothing leaves until you release it' : undefined} />
          <Figure n={totals.sent.toLocaleString()} label="Invited" state={totals.sent ? 'through' : undefined} />
          <Figure n={totals.failed.toLocaleString()} label="Failed" state={totals.failed > 0 ? 'broken' : undefined} />
        </div>
        {fed.length === 0 ? (
          <Empty title="No campaign is fed by a sheet yet">Attach a sheet below, then point it at the campaign that should receive those people.</Empty>
        ) : fed.map((c) => {
          const p = progress[c.tag];
          const st = statusOf(p?.status ?? c.status);
          const held = p?.held ?? 0;
          return (
            <div key={c.tag} className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="t-identity truncate">{c.subject || c.tag}</p>
                <p className="fig truncate text-[12px] text-[var(--ink-2)]">
                  {c.tag} · {(p?.sent ?? 0).toLocaleString()} sent · {held.toLocaleString()} waiting
                </p>
              </div>
              <Pill state={st.tone}>{st.word}</Pill>
              {held > 0 && <Button variant="outline" onClick={() => onRelease(c.tag)}>Review before release</Button>}
            </div>
          );
        })}
      </Panel>

      <Panel title="Where an invite sends people"
        help={<>KonfHub gives a direct link per ticket tier. Put one in a campaign’s <code className="fig">cta_url</code> and everybody on that send lands straight on it.</>}>
        {[...CHECKOUT, { id: 'all', label: 'All tiers', price: '', url: ALL_TICKETS } as (typeof CHECKOUT)[number]].map((t) => (
          <div key={t.id} className="flex items-start gap-3 border-b px-4 py-2.5 last:border-b-0">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px]">
                <span className="font-semibold">{t.label}</span>
                {t.price && <span className="fig ml-2 text-[12px] text-[var(--ink-2)]">{t.price}</span>}
                {/* Said out loud: this tier is not otherwise reachable, so the link is the price. */}
                {t.code && <span className="ml-2"><Pill state="broken">Code {t.code}</Pill></span>}
              </p>
              {t.note && <p className="text-[12px] text-[var(--ink-2)]">{t.note}</p>}
              <p className="fig truncate text-[11.5px] text-[var(--ink-3)]">{t.url}</p>
            </div>
            <Button size="sm" onClick={() => copy(t.url, t.id)}>{copied === t.id ? 'Copied' : 'Copy link'}</Button>
          </div>
        ))}
        <details className="border-t px-4 py-2.5 text-[12.5px] text-[var(--ink-2)]">
          <summary className="cursor-pointer font-semibold text-[var(--ink)]">Knowing whether an invite worked</summary>
          <p className="mt-1.5 max-w-[62ch]">
            Only Super Early Bird is tagged as coming from a mail. Bookings through the other tiers arrive looking like
            ordinary website traffic, so give those links their own <code className="fig">utm_source</code> if that matters.
          </p>
        </details>
      </Panel>

      <Sheets connections={connections} onChange={() => { onChange(); load(); }} />
    </div>
  );
}
