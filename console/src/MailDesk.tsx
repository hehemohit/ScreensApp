import { useEffect, useState } from 'react';
import { api, type Campaign, type TagRow } from '@/api';
import { Button, ListRow, Panel, Pill, Skeleton } from '@/components/ui/primitives';
import { Campaigns, statusOf } from '@/Campaigns';
import { Mail } from '@/Mail';
import { Suppressed } from '@/Suppressed';
import { isSystemTag, isOneOff, isWelcomeResend, type MailTab } from '@/lib/mail';
import type { Page } from '@/lib/nav';

/**
 * Mail, on one screen.
 *
 * It was five: Campaigns, Welcome, Invite to buy, Everything sent and Blocked
 * addresses, each a link in the menu, with the same held mail reachable three
 * ways. The screens themselves were fine and are still here -- this is the
 * frame that says they are one desk.
 *
 * Campaigns a person made are kept apart from mail the system sent on its own
 * account. Both follow the same held, approved, sent rules; the difference is
 * that somebody has to decide about the first kind, and on the day the second
 * kind arrives as a campaign of one for every resend from the desk.
 */
const TABS: { id: MailTab; page: Page; label: string }[] = [
  { id: 'campaigns', page: 'campaigns', label: 'Campaigns' },
  { id: 'system', page: 'system', label: 'Sent by the system' },
  { id: 'log', page: 'mail', label: 'Log' },
  { id: 'blocked', page: 'blocked', label: 'Blocked' },
];

export function MailDesk({ tab, tags, onChange, go }: {
  tab: MailTab; tags: TagRow[]; onChange: () => void;
  go: (page: Page, tag?: string) => void;
}) {
  const [rows, setRows] = useState<Campaign[] | null>(null);
  useEffect(() => { api.campaigns().then((c) => setRows(c.campaigns)).catch(() => setRows([])); }, [tab]);

  const made = (rows ?? []).filter((c) => !isSystemTag(c.tag));
  const system = (rows ?? []).filter((c) => isSystemTag(c.tag));
  // The tab lists the standing mails; the one-at-a-time sends are summed on
  // three lines under them, and counting each as a mail made the number grow
  // by one for every link sent from a desk.
  const counts: Partial<Record<MailTab, number>> = rows
    ? { campaigns: made.length, system: system.filter((c) => !isOneOff(c.tag) && !/^job-\d+-/.test(c.tag)).length } : {};

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="t-title">Mail</h1>
        <p className="mt-1 text-[13px] text-[var(--ink-2)]">
          Every mail waits as held until somebody reviews it and releases it.
        </p>
      </div>

      <div className="mail-tabs" role="tablist" aria-label="Mail">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            data-current={tab === t.id ? '' : undefined} onClick={() => go(t.page)}>
            {t.label}{counts[t.id] !== undefined && <span className="fig"> · {counts[t.id]}</span>}
          </button>
        ))}
      </div>

      {tab === 'campaigns' && (
        <Campaigns embedded tags={tags} onChange={onChange} onOpen={(t) => go('campaigns', t)}
          only={(c) => !isSystemTag(c.tag)}
          extra={<Button onClick={() => go('invite')}>Invite to buy</Button>} />
      )}

      {tab === 'system' && <SystemMail rows={system} tags={tags} loading={!rows} go={go} />}
      {tab === 'log' && <Mail embedded />}
      {tab === 'blocked' && <Suppressed embedded />}
    </div>
  );
}

/**
 * What the system sent without being asked.
 *
 * The standing ones -- the welcome on booking, the page link on arrival -- get
 * a row each. The one-off resends from the desk do not: forty of those on the
 * day would be forty rows, so they are counted on one line that opens the log.
 */
function SystemMail({ rows, tags, loading, go }: {
  rows: Campaign[]; tags: TagRow[]; loading: boolean; go: (page: Page, tag?: string) => void;
}) {
  const n = Object.fromEntries(tags.map((t) => [t.tag, t]));
  const standing = rows.filter((c) => !isOneOff(c.tag) && !/^job-\d+-/.test(c.tag));
  const resends = rows.filter((c) => c.tag.startsWith('me-link:'));
  const welcomes = rows.filter((c) => isWelcomeResend(c.tag));
  const jobs = rows.filter((c) => /^job-\d+-/.test(c.tag));
  const sum = (list: Campaign[], k: 'sent' | 'held' | 'failed') => list.reduce((a, c) => a + (n[c.tag]?.[k] ?? 0), 0);

  return (
    <div className="grid gap-4">
      <Panel title="Standing mail" count={standing.length}
        action={<Button size="sm" onClick={() => go('welcome')}>Welcome settings</Button>}>
        {loading ? <Skeleton rows={3} className="border-0" /> : standing.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-[var(--ink-2)]">
            Nothing yet. The welcome appears here with the first booking, and the page link with the first check-in.
          </p>
        ) : standing.map((c) => {
          const t = n[c.tag]; const st = statusOf(c.status);
          return (
            <ListRow key={c.tag} onClick={() => go('campaigns', c.tag)} title={c.subject || c.tag}
              detail={<span className="fig">{c.tag}{t ? ` · ${t.sent.toLocaleString()} sent` : ''}{t?.held ? ` · ${t.held.toLocaleString()} held` : ''}</span>}
              end={<Pill state={st.tone}>{st.word}</Pill>} />
          );
        })}
      </Panel>

      <Panel title="One at a time">
        <ListRow onClick={() => go('mail')} title="Resent from the desk"
          detail={<span className="fig">{resends.length.toLocaleString()} resend{resends.length === 1 ? '' : 's'} · {sum(resends, 'sent').toLocaleString()} sent{sum(resends, 'failed') ? ` · ${sum(resends, 'failed')} failed` : ''}</span>}
          end={<span className="text-[13px] text-[var(--accent)]">Open the log</span>} />
        <ListRow onClick={() => go('mail')} title="Welcomes sent by hand"
          detail={<span className="fig">{welcomes.length.toLocaleString()} from somebody’s page · {sum(welcomes, 'sent').toLocaleString()} sent{sum(welcomes, 'failed') ? ` · ${sum(welcomes, 'failed')} failed` : ''}</span>}
          end={<span className="text-[13px] text-[var(--accent)]">Open the log</span>} />
        <ListRow onClick={() => go('mail')} title="Job board replies"
          detail={<span className="fig">{jobs.length.toLocaleString()} mail{jobs.length === 1 ? '' : 's'} · {sum(jobs, 'sent').toLocaleString()} sent{sum(jobs, 'held') ? ` · ${sum(jobs, 'held')} held` : ''}</span>}
          end={<span className="text-[13px] text-[var(--accent)]">Open the log</span>} />
      </Panel>

      <p className="text-[12.5px] text-[var(--ink-2)]">
        These follow the same held, approved, sent rules as a campaign. They are kept here so the campaign list holds
        only what somebody made on purpose.
      </p>
    </div>
  );
}
