import { useEffect, useState } from 'react';
import { api, type Attendee, type Stats, type TagRow } from '@/api';
import { Button, Empty, Input, ListRow, Pager, Panel, Pill, Skeleton, Stamp, type Tone } from '@/components/ui/primitives';
import { bookingsLine } from '@/lib/overview';
import { countdown, daysAway } from '@/lib/nav';
import { useLive } from '@/live';

const PAGE = 50;

const ago = (iso: string) => {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

type Waiting = {
  key: string; tone: Tone; pill: string; title: string; detail: string;
  /** The detail is a slug and a count, set in mono; words stay in the system face. */
  mono?: boolean;
  action: React.ReactNode;
};

/**
 * The organiser's first screen: the bookings in one line (here and nowhere
 * else), what is waiting on a person, and everybody booked.
 *
 * The outbox table that used to live here listed every campaign ever sent, in
 * one weight, with the one row that needed a decision buried among twenty
 * that did not. "Waiting on you" keeps only the rows that need somebody: mail
 * held for release, mail that failed, a send in progress that may need
 * stopping, job listings to review, and addresses that bounced for good.
 */
export function Overview({ stats, tags, gates, onChange, go, updated }: {
  stats: Stats | null; tags: TagRow[]; gates: string[];
  onChange: () => void; go: (page: 'campaigns' | 'jobs' | 'blocked' | 'mail', tag?: string, sub?: string) => void;
  updated: number | null;
}) {
  const has = (g: string) => gates.includes(g);
  const [subjects, setSubjects] = useState<Record<string, string>>({});
  const [blocked, setBlocked] = useState<number | null>(null);
  const [jobs, setJobs] = useState<{ n: number; oldest: string | null } | null>(null);

  // The two numbers on this screen that anything else can change while it is
  // open. The oldest listing's date is not in the event, so it is kept.
  useLive('blocked', (d: { total: number }) => setBlocked(d.total));
  useLive('jobs', (d: { pending: number }) => setJobs((j) => ({ n: d.pending, oldest: j?.oldest ?? null })));

  useEffect(() => {
    if (has('campaigns')) {
      api.campaigns().then((r) => setSubjects(Object.fromEntries(r.campaigns.map((c) => [c.tag, c.subject])))).catch(() => {});
      api.suppressions().then((r) => setBlocked(r.counts.total)).catch(() => {});
    }
    if (has('jobs')) {
      api.jobs('pending').then((rows) => setJobs({ n: rows.length, oldest: rows[0]?.created_at ?? null })).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gates, tags]);

  const days = daysAway();

  return (
    <div className="grid gap-4">
      {/* The date and the countdown are on the strip above every screen now;
          a phone has no strip, so it keeps the one line here. */}
      <div>
        <h1 className="t-title">Overview</h1>
        <p className="mt-1.5 text-[13px] text-[var(--ink-2)] min-[901px]:hidden">
          Sunday 1 November · {countdown(days).replace('T–', '').toLowerCase()}{days > 0 ? ' away' : ''}
          {updated ? ` · updated ${new Date(updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}
        </p>
      </div>

      <Totals stats={stats} days={days} />

      {(has('campaigns') || has('jobs')) && (
        <WaitingOnYou tags={tags} subjects={subjects} blocked={blocked} jobs={jobs}
          campaigns={has('campaigns')} onChange={onChange} go={go} />
      )}

      <Attendees />
    </div>
  );
}

/* ---- bookings, one line ---------------------------------------------------- */

/**
 * It was four number cards -- Booked, Reachable, Checked in, Cancelled -- and
 * "reachable" read larger than "booked", because one counted cancellations and
 * the other did not. Every figure was right and the row still needed a second
 * look. One number leads now, and the sentence beside it does the sum.
 */
function Totals({ stats, days }: { stats: Stats | null; days: number }) {
  if (!stats) return <Skeleton rows={2} className="h-[150px]" />;
  const l = bookingsLine(stats);
  const beforeTheDay = days > 0;
  const rest = Math.max(0, l.booked - stats.checked_in);
  /*
   * On the day the door leads. In September the question is how many are
   * coming; on 1 November it is how many are in, and the same two cards swap
   * places rather than the organiser hunting for the one that matters.
   */
  return (
    <div className={`grid gap-3 ${beforeTheDay ? 'lg:grid-cols-[1.35fr_1fr]' : 'lg:grid-cols-[1fr_1.35fr]'}`}>
      <section className={`panel grid content-start gap-3 px-5 py-4 ${beforeTheDay ? '' : 'order-2'}`} aria-label="Bookings">
        <h2 className="lbl">Bookings</h2>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <div className="grid gap-1.5">
            <span className="fig text-[52px] leading-[0.9]">{l.booked.toLocaleString()}</span>
            <span className="text-[14px] font-semibold">Booked</span>
          </div>
          <p className="max-w-[340px] pb-0.5 text-[13px] leading-[1.5] text-[var(--ink-2)]">
            {l.sum}{l.reach && <> <span style={l.gap ? { color: 'var(--broken)', fontWeight: 600 } : undefined}>{l.reach}</span></>}
          </p>
        </div>
        {l.booked + l.cancelled > 0 && (
          <>
            {/* Drawn to scale, so two cancellations in eight hundred look like it. */}
            <div className="book-bar" aria-hidden>
              <span style={{ flexGrow: l.booked }} />
              {l.cancelled > 0 && <span data-cancelled style={{ flexGrow: l.cancelled }} />}
            </div>
            <div className="fig flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[var(--ink-2)]">
              <span>■ {l.booked.toLocaleString()} booked</span>
              {l.cancelled > 0 && <span style={{ color: 'var(--broken)' }}>■ {l.cancelled.toLocaleString()} cancelled</span>}
            </div>
          </>
        )}
      </section>

      <section className="panel grid content-start gap-2.5 px-5 py-4" aria-label={beforeTheDay ? 'Checked in' : 'Through the door'}>
        <h2 className="lbl">{beforeTheDay ? 'Checked in' : 'Through the door'}</h2>
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="fig text-[52px] leading-[0.9]">{stats.checked_in.toLocaleString()}</span>
          {!beforeTheDay && <span className="fig text-[16px] font-medium text-[var(--ink-2)]">/ {l.booked.toLocaleString()}</span>}
          {beforeTheDay && stats.checked_in > 0 && <Pill state="held">Test scans</Pill>}
        </div>
        {!beforeTheDay && l.booked > 0 && (
          <div className="book-bar" data-door aria-hidden>
            <span data-in style={{ flexGrow: stats.checked_in }} />
            {rest > 0 && <span data-rest style={{ flexGrow: rest }} />}
          </div>
        )}
        <p className="text-[13px] leading-[1.5] text-[var(--ink-2)]">
          {/*
            * No promise of a reset: nothing resets them. A rehearsal scan is a
            * real check-in until somebody undoes it, and saying so is the
            * point of the label.
            */}
          {days === 0 ? (rest > 0 ? `${rest.toLocaleString()} still to arrive.` : 'Everybody booked is in.')
            : days < 0 ? (rest > 0 ? `${rest.toLocaleString()} booked and did not come.` : 'Everybody booked came.')
            : stats.checked_in > 0 ? 'Rehearsal scans before the day. Each one is a real check-in until it is undone.'
            : 'Nobody yet. Doors open on Sunday 1 November.'}
        </p>
      </section>
    </div>
  );
}

/* ---- what needs a person -------------------------------------------------- */

function WaitingOnYou({ tags, subjects, blocked, jobs, campaigns, onChange, go }: {
  tags: TagRow[]; subjects: Record<string, string>; blocked: number | null;
  jobs: { n: number; oldest: string | null } | null; campaigns: boolean;
  onChange: () => void; go: (page: 'campaigns' | 'jobs' | 'blocked' | 'mail', tag?: string, sub?: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  async function act(tag: string, fn: () => Promise<unknown>) {
    setBusy(tag);
    try { await fn(); onChange(); } finally { setBusy(null); }
  }

  const rows: Waiting[] = [];
  for (const t of tags) {
    const subject = subjects[t.tag] || t.tag;
    if (t.held > 0) {
      rows.push({
        key: `${t.tag}-held`, tone: 'moving', pill: `${t.held.toLocaleString()} held`, title: subject,
        detail: `${t.tag} · ${t.sent > 0 ? `${t.sent.toLocaleString()} sent already` : 'not sent to anyone yet'}`, mono: true,
        // Releasing is the moment mail actually leaves, and it no longer
        // happens from here: the first screen anybody sees is the wrong place
        // for the one button that cannot be undone. This opens the review.
        action: <Button variant="outline" onClick={() => go('campaigns', t.tag, 'release')}>Review before release</Button>,
      });
    }
    if (t.approved > 0) {
      rows.push({
        key: `${t.tag}-moving`, tone: 'moving', pill: `${t.approved.toLocaleString()} sending`, title: subject,
        detail: `${t.tag} · going out now`, mono: true,
        action: <Button variant="danger" disabled={busy === t.tag} onClick={() => act(t.tag, () => api.hold(t.tag))}>Stop sending</Button>,
      });
    }
    if (t.failed > 0) {
      rows.push({
        key: `${t.tag}-failed`, tone: 'broken', pill: `${t.failed.toLocaleString()} failed`, title: subject,
        detail: `${t.tag} · ${t.sent.toLocaleString()} sent · ${t.failed.toLocaleString()} did not`, mono: true,
        // Trying again is sending, and nothing sends from this screen. The
        // campaign has the button, next to why they failed.
        action: <Button onClick={() => go('campaigns', t.tag)}>See the failure</Button>,
      });
    }
  }
  if (jobs && jobs.n > 0) {
    rows.push({
      key: 'jobs', tone: 'moving', pill: `${jobs.n} waiting`, title: 'Job listings to review',
      detail: jobs.oldest ? `Oldest submitted ${ago(jobs.oldest)}` : 'Submitted from the DevFest site',
      action: <Button onClick={() => go('jobs')}>Review</Button>,
    });
  }
  if (campaigns && blocked) {
    rows.push({
      key: 'blocked', tone: 'broken', pill: `${blocked.toLocaleString()} blocked`, title: 'Addresses that bounced for good',
      detail: 'They are refused when mail is queued, not when it is sent',
      action: <Button onClick={() => go('blocked')}>Open</Button>,
    });
  }

  return (
    <Panel title="Waiting on you" count={rows.length}
      action={campaigns ? <Button size="sm" variant="quiet" onClick={() => go('campaigns')}>Open Mail</Button> : undefined}>
      {rows.length === 0 ? (
        <Empty title="Nothing is waiting on you">Held mail, job listings to review and addresses that bounced show up here.</Empty>
      ) : rows.map((r) => (
        <div key={r.key} className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
          <Pill state={r.tone}>{r.pill}</Pill>
          {/* A floor, so a confirm drops to its own line rather than hiding
              which campaign is about to be sent. */}
          <div className="min-w-[10rem] flex-1">
            <p className="t-identity truncate">{r.title}</p>
            <p className={`mt-0.5 truncate text-[12px] text-[var(--ink-2)] ${r.mono ? 'fig' : ''}`}>{r.detail}</p>
          </div>
          {r.action}
        </div>
      ))}
    </Panel>
  );
}

/* ---- everybody ------------------------------------------------------------ */

function Attendees() {
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ total: number; matched: number; rows: Attendee[] } | null>(null);

  useEffect(() => { setOffset(0); }, [q]);
  useEffect(() => {
    // Debounced, because this searches a real table on every keystroke.
    const t = setTimeout(() => { api.attendees(q, offset, PAGE).then(setData).catch(() => {}); }, 200);
    return () => clearTimeout(t);
  }, [q, offset]);

  return (
    <Panel title="Attendees" count={data?.total.toLocaleString()}
      action={<Input className="h-9 w-full rounded-full bg-[var(--bg)] px-3.5 sm:w-[300px]" placeholder="Name, company or booking id"
        aria-label="Search attendees" value={q} onChange={(e) => setQ(e.target.value)} />}>
      {!data ? <Skeleton rows={4} className="border-0" /> : data.rows.length === 0 ? (
        <Empty title={q ? `Nobody matches “${q}”` : 'No bookings yet'}>
          {q ? 'Try part of the name, the organisation, or the booking id.' : 'Bookings appear here the moment KonfHub sends them.'}
        </Empty>
      ) : (
        <>
          {data.rows.map((a) => (
            <ListRow key={a.booking_id}
              title={a.name || 'Unnamed'}
              detail={[a.organisation, a.email].filter(Boolean).join(' · ') || 'No organisation or address'}
              code={a.booking_id}
              end={a.reg_status === 'checked_in' ? <Stamp state="through">Checked in</Stamp>
                : a.reg_status === 'cancelled' ? <Stamp state="broken">Cancelled</Stamp>
                : <Stamp state="held">Booked</Stamp>} />
          ))}
          <Pager shown={Math.min(offset + data.rows.length, data.matched)} total={data.matched}
            onPrev={offset > 0 ? () => setOffset(Math.max(0, offset - PAGE)) : undefined}
            onNext={offset + PAGE < data.matched ? () => setOffset(offset + PAGE) : undefined} />
        </>
      )}
    </Panel>
  );
}
