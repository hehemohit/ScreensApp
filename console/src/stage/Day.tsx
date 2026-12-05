// The day as one list (Claude Design, 21 Oct): every cue in running order,
// done rows struck through, the one on now dark, the one Go does next in
// orange; a talk is one row, its countdown, walk-on and slides buttons on it
// (the organiser, 23 Oct); and the three rows that ask first -- the raffle, the Green Flag, the
// feedback form -- which Go never fires. They open a box only a click confirms.

import { useEffect, useRef, useState } from 'react';
import { RAFFLE_MAX, type Press, type Stage } from '../../../stage-rules.ts';
import { releaseCounts } from '../../../feedback-rules.ts';
import { clickOnly, clock, dayGroups, type Asks, type DayRow } from '@/lib/stage';

type Send = (p: Press) => Promise<boolean>;

const KIND_LABEL: Record<DayRow['kind'], string> = { part: 'Part', cue: 'Cue', talk: 'Talk', asks: 'Asks first' };

const STATE_LABEL = (r: { state: DayRow['state']; asks?: Asks | null }) =>
  r.state === 'done' ? 'Done' : r.state === 'now' ? <><i aria-hidden />On now</> : r.state === 'next' ? (r.asks ? 'Go stops here' : 'Go does this') : '';

export function DayList({ rows, onRow }: { rows: DayRow[]; onRow: (r: DayRow) => void }) {
  const here = useRef<HTMLElement | null>(null);
  const focus = rows.find((r) => r.state === 'now') ?? rows.find((r) => r.state === 'next');
  // The row on now stays in view as the day moves down the list.
  useEffect(() => { here.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [focus?.key]);
  return (
    <ol className="sg-day">
      {dayGroups(rows).map((it) => it.kind === 'talk' ? (
        <li key={`talk:${it.slug}`}>
          <div className="sg-row sg-talkrow" data-state={it.state} data-kind="talk" aria-current={it.state === 'now' ? 'step' : undefined}
            ref={it.steps.some((s) => s.row.key === focus?.key) ? (el) => { here.current = el; } : undefined}>
            <span className="sg-time">{it.time ?? ''}</span>
            {it.state !== 'now' && <span className="sg-kind" data-kind="talk">Talk</span>}
            <span className="sg-what">
              <span className="sg-title">{it.title}</span>
              {it.sub && <span className="sg-sub">{it.sub}</span>}
              <span className="sg-steps">
                {it.steps
                  .filter((s) => !(it.slug.startsWith('end-note-') && s.label === 'Slides'))
                  .map((s) => (
                    <button key={s.row.key} type="button" data-state={s.row.state} aria-pressed={s.row.state === 'now'} onClick={() => onRow(s.row)}>{s.label}</button>
                  ))}
              </span>
            </span>
            <span className="sg-state">{STATE_LABEL(it)}</span>
          </div>
        </li>
      ) : ((r) => (
        <li key={r.key}>
          <button type="button" className="sg-row" data-state={r.state} data-kind={r.kind}
            ref={r.key === focus?.key ? (el) => { here.current = el; } : undefined}
            aria-current={r.state === 'now' ? 'step' : undefined}
            onClick={() => onRow(r)}>
            <span className="sg-time">{r.time ?? ''}</span>
            {r.state !== 'now' && <span className="sg-kind" data-kind={r.kind}>{KIND_LABEL[r.kind]}</span>}
            <span className="sg-what">
              <span className="sg-title">{r.title}</span>
              {r.sub && <span className="sg-sub">{r.sub}</span>}
            </span>
            <span className="sg-state">{STATE_LABEL(r)}</span>
          </button>
        </li>
      ))(it.row))}
    </ol>
  );
}

const RAFFLE_MAX_KEY = 'df26-raffle-max';

/**
 * A row that asks first, opened by a click on it. Nothing in it fires from a
 * key: the clicker and the keyboard reach Esc, which closes it, and nothing else.
 */
export function AsksBox({ asks, stage, send, onClose }: { asks: Asks; stage: Stage; send: Send; onClose: () => void }) {
  const [number, setNumber] = useState('');
  const [max, setMax] = useState(() => { try { return localStorage.getItem(RAFFLE_MAX_KEY) || '1200'; } catch { return '1200'; } });
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement | HTMLButtonElement | null>(null);
  useEffect(() => { first.current?.focus(); }, []);
  const n = Number(number), m = Number(max);
  const valid = Number.isInteger(n) && Number.isInteger(m) && n >= 1 && m >= n && m <= RAFFLE_MAX;
  const run = async (p: Press) => {
    setBusy(true);
    const ok = await send(p);
    setBusy(false);
    if (ok) onClose();
    else first.current?.focus();
  };
  const released = !!stage.feedback && releaseCounts(Date.parse(stage.feedback));
  const head = asks === 'raffle' ? 'Raffle race' : asks === 'flag' ? 'Green Flag' : 'Feedback form';
  return (
    <div className="sg-veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sg-box" role="dialog" aria-modal="true" aria-label={head}>
        <div className="sg-box-head"><span>Asks first · {head}</span><span>{clock(new Date().toISOString())}</span></div>
        {asks === 'raffle' && (
          <div className="sg-box-body">
            <h2>The number on the ticket from the bin</h2>
            <div className="sg-box-fields">
              <label className="sg-field" data-big="">
                <span>Ticket</span>
                <input ref={(el) => { first.current = el; }} inputMode="numeric" autoComplete="off" value={number}
                  onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
              </label>
              <label className="sg-field">
                <span>Highest printed</span>
                <input inputMode="numeric" autoComplete="off" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
              </label>
            </div>
            <p>Six trains race for nine seconds: {valid ? n : 'the ticket'} wins and stops on the wall. The other five numbers are made up.</p>
            <div className="sg-box-foot">
              <button type="button" className="sg-pill" data-red="" disabled={!valid || busy}
                onClick={clickOnly(() => { try { localStorage.setItem(RAFFLE_MAX_KEY, String(m)); } catch { /* this session only */ } void run({ do: 'raffle', number: n, max: m }); })}>
                Start the race
              </button>
              <button type="button" className="sg-pill" data-line="" onClick={onClose}>Not yet</button>
              <span className="sg-box-aside">The clicker can’t start this. Click it.</span>
            </div>
          </div>
        )}
        {asks === 'flag' && (
          <div className="sg-box-body">
            <h2>Show the last code on the wall</h2>
            <p>The Green Flag’s code goes up on the wall, and the hunt counts it as shown. Any other scene takes it off the wall; only the Hunt page retires its code.</p>
            {stage.flag && <p className="sg-box-now">On the wall now: <b>{stage.flag}</b></p>}
            <div className="sg-box-foot">
              <button type="button" className="sg-pill" data-red="" disabled={busy} onClick={clickOnly(() => void run({ do: 'flag', code: '' }))}>Show the Green Flag</button>
              <button type="button" className="sg-pill" data-line="" ref={(el) => { first.current = el; }} onClick={onClose}>Not yet</button>
              <span className="sg-box-aside">The clicker can’t show this. Click it.</span>
            </div>
          </div>
        )}
        {asks === 'feedback' && (
          <div className="sg-box-body">
            <h2>{released ? 'The feedback form is open' : 'Open the feedback form on every phone'}</h2>
            <p>{released
              ? `Open on attendees’ pages since ${clock(stage.feedback!)}. It closes by itself at the end of 8 November.`
              : stage.feedback ? 'Pressed before the day, so it opens nothing. Open it after the closing note on the day.'
              : 'Every attendee’s page gets the form. Sending it unlocks their certificate. In a rehearsal this opens nothing.'}</p>
            <div className="sg-box-foot">
              {!released && <button type="button" className="sg-pill" data-red="" disabled={busy} onClick={clickOnly(() => void run({ do: 'feedback', open: true }))}>Open it on every phone</button>}
              {stage.feedback && <button type="button" className="sg-pill" data-line="" disabled={busy} onClick={clickOnly(() => void run({ do: 'feedback', open: false }))}>Close it again</button>}
              <button type="button" className="sg-pill" data-line="" ref={(el) => { first.current = el; }} onClick={onClose}>Not yet</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
