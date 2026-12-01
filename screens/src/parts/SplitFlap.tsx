import { useEffect, useRef, useState, type CSSProperties } from 'react';
import './flaps.css';
import { useCalm } from './Motion.tsx';
import { searchRun } from '../motion.ts';

/** How often a searching flap turns over, and how many others it shows on the way. */
const SEARCH_STEP = 80, SEARCH_SPINS = 5, RIPPLE = 55;

/**
 * A row of split-flap cells, `cell` pixels tall, one per character. `arrive`:
 * when the row first comes up, each flap searches for its character as a
 * real board's do -- spinning through others of its kind -- starting that
 * many ms in, rippling left to right. After that a change is one clean flip.
 */
export function SplitFlap({ text, cell, style, arrive }: { text: string; cell: number; style?: CSSProperties; arrive?: number }) {
  return (
    <span className="flaps" style={{ ['--cell' as string]: `${cell}px`, ...style } as CSSProperties} aria-label={text}>
      {[...text].map((ch, i) => <Flap key={i} ch={ch} arrive={arrive === undefined ? undefined : arrive + i * RIPPLE} seed={i * 131 + ch.charCodeAt(0)} />)}
    </span>
  );
}

function Flap({ ch, arrive, seed }: { ch: string; arrive?: number; seed: number }) {
  const calm = useCalm();
  const searching = useRef(arrive !== undefined && !calm);
  const latest = useRef(ch);
  latest.current = ch;
  const shown = useRef(searching.current ? ' ' : ch);
  const [cur, setCur] = useState(shown.current);
  const [flip, setFlip] = useState<{ old: string; n: number; fast: boolean } | null>(null);

  const turn = (next: string, fast: boolean) => {
    const old = shown.current;
    if (old === next) return;
    shown.current = next;
    setCur(next);
    setFlip((f) => ({ old, n: (f?.n ?? 0) + 1, fast }));
  };

  // Arriving: the search, then the character as it is by then (a countdown may have ticked on meanwhile).
  useEffect(() => {
    if (!searching.current || arrive === undefined) return;
    const run = searchRun(ch, SEARCH_SPINS, seed);
    const timers = run.map((c, i) => setTimeout(() => {
      const last = i === run.length - 1;
      turn(last ? latest.current : c, !last);
      if (last) searching.current = false;
    }, arrive + i * SEARCH_STEP));
    timers.push(setTimeout(() => setFlip(null), arrive + run.length * SEARCH_STEP + 340));
    return () => timers.forEach(clearTimeout);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A change after that: one flip. Once the new bottom half has landed (flaps.css: 150 ms, then 170 ms), the old one underneath goes.
  useEffect(() => {
    if (searching.current) return;
    if (calm) { shown.current = ch; setCur(ch); return; }
    turn(ch, false);
    const t = setTimeout(() => setFlip(null), 340);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch, calm]);

  // A blank cell keeps its height: a no-break space, not a collapsed one.
  const c = (x: string) => (x === ' ' ? ' ' : x);
  const fast = flip?.fast ? ({ ['--fold-ms' as string]: '55ms', ['--land-ms' as string]: '60ms' } as CSSProperties) : undefined;
  return (
    <span className="flap" aria-hidden style={fast}>
      <span className="flap-top">{c(cur)}</span>
      <span className="flap-bottom">{c(flip ? flip.old : cur)}</span>
      {flip && <span key={`fold${flip.n}`} className="flap-fold">{c(flip.old)}</span>}
      {flip && <span key={`land${flip.n}`} className="flap-land">{c(cur)}</span>}
    </span>
  );
}
