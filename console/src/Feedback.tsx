import { useEffect, useState } from 'react';
import { api, type FeedbackScore, type FeedbackSummary } from '@/api';
import { Empty, ErrorNote, Figure, Panel, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

function Header() {
  return (
    <div>
      <h1 className="t-title">Feedback</h1>
      <p className="mt-1 text-[13px] text-[var(--ink-2)]">What attendees said on their badge’s feedback page, on last year’s questions so the answers compare.</p>
    </div>
  );
}

// Last year's form, so the answers compare year on year.
const RECOMMEND: [keyof FeedbackSummary['recommend'], string, string][] = [
  ['extremely_likely', 'Extremely likely', 'var(--through)'],
  ['somewhat_likely', 'Somewhat likely', 'var(--moving)'],
  ['neutral', 'Neither', 'var(--ink-3)'],
  ['somewhat_unlikely', 'Somewhat unlikely', 'var(--held)'],
  ['extremely_unlikely', 'Extremely unlikely', 'var(--broken)'],
];
const WRITTEN = [
  ['liked', 'Liked'],
  ['improve', 'Improve'],
  ['want_speakers', 'Speakers'],
  ['want_topics', 'Topics'],
  ['community', 'Community'],
  ['comments', 'Other'],
] as const;
type Written = (typeof WRITTEN)[number][0];

/** One bar per point on the scale: where the scores sit matters more than the average. */
function Spread({ s }: { s: FeedbackScore }) {
  const top = Math.max(1, ...s.spread);
  return (
    <div className="px-4 pb-3" aria-hidden>
      <div className="flex h-7 items-end gap-[3px]">
        {s.spread.map((n, i) => (
          <span key={i} className="flex-1 rounded-sm" title={`${n} gave ${i + 1}`}
            style={{ height: `${Math.max(6, (n / top) * 100)}%`, background: n ? 'var(--through)' : 'var(--line)' }} />
        ))}
      </div>
      <div className="fig mt-1 flex justify-between text-[10px] text-[var(--ink-3)]"><span>1</span><span>10</span></div>
    </div>
  );
}

/**
 * What attendees said on their badge's feedback page.
 *
 * Opens after the last session and runs to 8 November; until then this says so
 * rather than showing a row of zeros that reads like nobody cared.
 */
export function Feedback() {
  const [s, setS] = useState<FeedbackSummary | null>(null);
  const [error, setError] = useState('');

  // The closing session fills this in one burst.
  useLive('feedback', (d: FeedbackSummary) => setS(d));
  const [tab, setTab] = useState<Written>('liked');
  useEffect(() => {
    api.feedback().then(setS).catch(() => setError('Could not load feedback.'));
  }, []);

  if (error) return <div className="grid gap-4"><Header /><ErrorNote title={error}>Reload the page to try again.</ErrorNote></div>;
  if (!s) return <div className="grid gap-4"><Header /><Skeleton rows={4} /></div>;
  if (!s.responses) {
    return (
      <div className="grid gap-4">
        <Header />
        <div className="panel">
          <Empty title="No feedback yet">
            The form opens on each attendee’s badge page after the last session on 1 November, and stays open until 8 November.
          </Empty>
        </div>
      </div>
    );
  }

  const answered = Object.values(s.recommend).reduce((a, n) => a + n, 0);
  const list = s[tab];
  return (
    <div className="grid gap-4">
      <Header />
      <div className="panel grid grid-cols-1 divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Figure n={s.responses.toLocaleString()} label="Responses" />
        <div>
          <Figure n={s.speaker.average?.toFixed(1) ?? 'None yet'} label="Speaker sessions"
            hint={s.speaker.count ? `Out of 10, from ${s.speaker.count} ratings` : 'Nobody has rated this yet'} />
          <Spread s={s.speaker} />
        </div>
        <div>
          <Figure n={s.agenda.average?.toFixed(1) ?? 'None yet'} label="Agenda and content"
            hint={s.agenda.count ? `Out of 10, from ${s.agenda.count} ratings` : 'Nobody has rated this yet'} />
          <Spread s={s.agenda} />
        </div>
      </div>

      <Panel title="Would recommend DevFest" count={answered}>
        <div className="px-4 py-3">
          <div className="flex h-2 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
            {RECOMMEND.map(([k, label, colour]) => s.recommend[k] > 0 && (
              <div key={k} title={`${s.recommend[k]} ${label}`}
                style={{ width: `${(s.recommend[k] / Math.max(1, answered)) * 100}%`, background: colour }} />
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
            {RECOMMEND.map(([k, label, colour]) => (
              <span key={k} className="inline-flex items-baseline gap-1.5">
                <span className="fig text-[15px]" style={{ color: s.recommend[k] ? colour : 'var(--ink-3)' }}>{s.recommend[k]}</span>
                <span className="lbl">{label}</span>
              </span>
            ))}
          </div>
        </div>
      </Panel>

      <Panel title="What they wrote">
        <div role="tablist" aria-label="Written answers by question" className="flex flex-wrap gap-1.5 border-b px-4 py-2.5">
          {WRITTEN.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className="h-8 rounded-full border px-3.5 text-[13px] font-semibold"
              style={tab === k
                ? { background: 'var(--sel)', borderColor: 'var(--sel)', color: 'var(--on-sel)' }
                : { background: 'var(--panel)', borderColor: 'var(--line-strong)', color: 'var(--ink)' }}>
              {label}<span className="fig"> · {s[k].length}</span>
            </button>
          ))}
        </div>
        {list.length ? (
          <ul role="tabpanel" className="grid gap-3 px-4 py-3 text-[13px]">
            {list.map((c, i) => (
              <li key={i} className="grid gap-1 border-b pb-3 last:border-0">
                <p style={{ whiteSpace: 'pre-line' }}>{c.text}</p>
                <p className="text-[12px] text-[var(--ink-2)]">
                  {c.name}{c.organisation ? ` · ${c.organisation}` : ''} · {when(c.submitted_at)}
                </p>
              </li>
            ))}
          </ul>
        ) : <div role="tabpanel"><Empty title="Nobody answered this question" /></div>}
      </Panel>

      <Panel title="Testimonials" count={s.testimonials.length} help="People who agreed to be quoted on the site.">
        {s.testimonials.length ? (
          <ul className="grid gap-3 px-4 py-3 text-[13px]">
            {s.testimonials.map((t, i) => (
              <li key={i} className="grid gap-1 border-b pb-3 last:border-0">
                <p style={{ whiteSpace: 'pre-line' }}>{t.liked}</p>
                <p className="text-[12px] text-[var(--ink-2)]">
                  {t.name}{t.organisation ? ` · ${t.organisation}` : ''} ·{' '}
                  {t.photo_url
                    ? <a className="text-[var(--accent)] underline" href={t.photo_url} target="_blank" rel="noreferrer noopener">See their photo</a>
                    : 'No photo'}
                </p>
              </li>
            ))}
          </ul>
        ) : <Empty title="Nobody has agreed to be quoted yet" />}
      </Panel>

      <Panel title="Video testimonial contest" count={s.video.length}>
        {s.video.length ? (
          <div className="scroll-x">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b">
                  <th className="lbl px-4 py-2 text-left">Name</th>
                  <th className="lbl px-4 py-2 text-left">Email</th>
                  <th className="lbl px-4 py-2 text-left">Mobile</th>
                </tr>
              </thead>
              <tbody>
                {s.video.map((v, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-4 py-2.5">{v.name}<div className="text-[12px] text-[var(--ink-2)]">{v.organisation}</div></td>
                    <td className="fig px-4 py-2.5"><a className="underline" href={`mailto:${v.email}`}>{v.email}</a></td>
                    <td className="px-4 py-2.5">{v.phone ? <span className="fig">{v.phone}</span> : <span className="text-[var(--ink-3)]">Not given</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Nobody has entered yet" />}
      </Panel>
    </div>
  );
}
