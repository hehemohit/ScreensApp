import { useCallback, useEffect, useState } from 'react';
import { api, type Job, type JobStatus } from '@/api';
import { Empty, ErrorNote, ListRow, Panel, Skeleton } from '@/components/ui/primitives';
import { JobDetail } from '@/JobDetail';
import { useLive } from '@/live';
import { Arrow } from '@/stage/Arrow';

const TABS: [JobStatus, string, string][] = [
  ['pending', 'Waiting', 'Waiting for a decision'],
  ['changes', 'Asked', 'Waiting on the company'],
  ['approved', 'Live', 'Live on the board'],
  ['rejected', 'Rejected', 'Not published'],
  ['removed', 'Taken down', 'Taken down'],
];

const ago = (iso: string) => {
  const h = Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
};

/**
 * The job board review: the queue and the decision on one screen, so a
 * reviewer moves down the list without losing their place. The listing opens
 * beside the list; its address is /jobs/<id>, so it can be linked and reloaded.
 */
export function Jobs({ selected, onSelect, onChange }: {
  selected: number | null; onSelect: (id: number) => void; onChange: () => void;
}) {
  const [tab, setTab] = useState<JobStatus>('pending');
  const [rows, setRows] = useState<Job[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState('');

  // Two reviewers working the queue together: approving one listing moves the
  // tab counts on both screens.
  useLive('jobs', (d: Record<string, number>) => setCounts(d));

  const load = useCallback(() => {
    Promise.all([api.jobs(tab), api.jobCounts()])
      .then(([r, c]) => { setRows(r); setCounts(c); setError(''); })
      .catch(() => setError('The job listings did not load.'));
  }, [tab]);
  useEffect(() => { setRows(null); load(); }, [load]);

  // Open the first listing when none is chosen, so the right side is never blank on a wide screen.
  useEffect(() => {
    if (rows?.length && (selected === null || !rows.some((r) => r.id === selected)) && window.innerWidth >= 1024) {
      onSelect(rows[0].id);
    }
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const heading = TABS.find(([id]) => id === tab)!;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="t-title">Job board</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">Nothing is public until you approve it. Every listing comes off the board after 1 November.</p>
        </div>
        <a className="text-[13px] font-semibold" href="https://devfest.gdggandhinagar.dev/jobs/" target="_blank" rel="noopener noreferrer">
          Open the public board <Arrow kind="out" size={12} />
        </a>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Listings by state">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className="h-9 rounded-full border px-4 text-[13.5px] font-semibold"
            style={tab === id
              ? { background: 'var(--sel)', borderColor: 'var(--sel)', color: 'var(--on-sel)' }
              : { background: 'var(--panel)', borderColor: 'var(--line-strong)', color: 'var(--ink)' }}>
            {name}{counts ? <span className="fig"> · {counts[id] ?? 0}</span> : ''}
          </button>
        ))}
      </div>

      {error && <ErrorNote title={error}>Check the connection; the page tries again when you switch tabs.</ErrorNote>}

      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Panel title={heading[2]} count={rows?.length}>
          {rows === null ? <Skeleton rows={4} className="border-0" /> : rows.length === 0 ? (
            <Empty title={tab === 'pending' ? 'Nothing is waiting for a decision' : 'None here'}>
              {tab === 'pending'
                ? `New submissions from the DevFest site land here.${counts?.approved ? ` ${counts.approved} listing${counts.approved === 1 ? ' is' : 's are'} already live.` : ''}`
                : 'Listings move here as they are decided.'}
            </Empty>
          ) : rows.map((j) => (
            <ListRow key={j.id} onClick={() => onSelect(j.id)} current={j.id === selected}
              title={j.title}
              detail={<>{j.company} · {j.location}<span className="fig mt-1 block text-[11.5px] text-[var(--ink-3)]">#{j.id} · {ago(j.created_at)}</span></>} />
          ))}
        </Panel>

        {selected !== null && rows?.some((r) => r.id === selected)
          ? <JobDetail id={selected} onChange={() => { load(); onChange(); }} />
          : rows && rows.length > 0 && <Empty title="Choose a listing">Everything about it, and the decision, opens here.</Empty>}
      </div>
    </div>
  );
}
