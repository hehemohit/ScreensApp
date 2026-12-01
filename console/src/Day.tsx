import { useEffect, useState } from 'react';
import { api, type DayBoard, type Need } from '@/api';
import { Button, ErrorNote, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';

const hhmm = (iso: string | null) => iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

const TONE: Record<Exclude<Need['kind'], 'swag'>, [string, string]> = {
  'help-desk': ['#a84a00', '#fff1e3'], questions: ['#1b62c4', '#e7eef9'], stage: ['#1f7a3a', '#e6f1e9'],
};

/**
 * On the day, the overview is the day: the door, the questions and the hunt
 * in three counters, then what needs a person now, then mail in one row.
 * Read again every thirty seconds and whenever the door says something
 * changed.
 */
export function Day({ go }: { go: (page: string, tag?: string) => void }) {
  const [b, setB] = useState<DayBoard | null>(null);
  const [error, setError] = useState(false);
  const load = () => api.day().then((d) => { setB(d); setError(false); }).catch(() => setError(true));
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, []);
  useLive('checkin', load);
  useLive('hunt', load);

  if (error && !b) return <ErrorNote title="The day did not load">Check the connection and reload the page.</ErrorNote>;
  if (!b) return <Skeleton rows={6} />;

  const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
  // AMS still raises a size running low at the kit table. There is no kit table in the console any more, so it is not shown.
  const needs = b.needs.filter((n): n is Need & { kind: keyof typeof TONE } => n.kind in TONE);
  const kpis = [
    { k: 'Through the door', v: b.door.in, of: `/ ${b.door.of}`, pct: pct(b.door.in, b.door.of), c: '#1f7a3a', d: `${Math.max(0, b.door.of - b.door.in)} still to arrive.${b.door.last_at ? ` Last scan ${hhmm(b.door.last_at)}.` : ''}`, page: 'door' },
    { k: 'Questions waiting', v: b.questions.waiting, of: b.questions.talk ?? '', pct: Math.min(100, b.questions.waiting * 10), c: '#ff8d28', d: b.questions.waiting ? 'Waiting for the moderator.' : 'Nothing waiting.', page: 'questions' },
    // Finishers of all twenty-two; the website refunds are done by hand (6 October), so there is no count of them here.
    { k: 'Hidden stops', v: b.hunt.finished, of: 'finished', pct: Math.min(100, b.hunt.finished * 10), c: '#a3372a', d: b.hunt.flag_shown ? 'The Green Flag is up.' : `Closes ${hhmm(b.hunt.closing)}.`, page: 'hunt' },
  ];

  return (
    <div className="grid gap-4">
      <h1 className="t-title">Today</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map((k) => (
          <button key={k.k} type="button" onClick={() => go(k.page)} className="panel grid gap-2.5 p-4 text-left">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-3)]">{k.k}</span>
            <span className="flex items-baseline gap-1.5"><span className="fig text-[40px] leading-none">{k.v.toLocaleString()}</span><span className="fig text-[15px] text-[var(--ink-3)]">{k.of}</span></span>
            <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--line)]"><span className="block h-full" style={{ width: `${k.pct}%`, background: k.c }} /></span>
            <span className="text-[13px] leading-[1.35] text-[var(--ink-2)]">{k.d}</span>
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden">
        <div className="border-b px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em]">Needs a person · {needs.length}</div>
        {needs.length === 0 && <p className="px-4 py-4 text-[14px] text-[var(--ink-2)]">Nothing waiting on anybody.</p>}
        {needs.map((n, i) => (
          <div key={i} className="grid items-center gap-3.5 border-b px-4 py-3 last:border-b-0 sm:grid-cols-[110px_1fr_auto]">
            <span className="justify-self-start rounded-full px-2 py-1.5 text-[10px] font-semibold tracking-[0.1em]" style={{ color: TONE[n.kind][0], background: TONE[n.kind][1] }}>{n.tag}</span>
            <span className="grid gap-0.5"><span className="text-[15px] font-semibold leading-[1.2] text-[var(--ink)]">{n.head}</span><span className="fig text-[12px] text-[var(--ink-3)]">{n.meta}</span></span>
            <Button onClick={() => go(n.page, n.booking_id)}>{n.act}</Button>
          </div>
        ))}
      </div>

      <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="text-[14px] text-[var(--ink-2)]">
          <strong className="text-[var(--ink)]">Mail</strong> · {b.mail.held ? `${b.mail.held} held for review` : 'nothing held'}
          {b.mail.last_subject ? ` · last sent ${hhmm(b.mail.last_at)} “${b.mail.last_subject}”` : ''}
        </span>
        <button type="button" className="text-[14px] font-semibold text-[var(--link,#1b62c4)]" onClick={() => go('campaigns')}>Open Mail</button>
      </div>
    </div>
  );
}
