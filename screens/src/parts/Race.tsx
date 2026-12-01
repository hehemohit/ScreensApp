// The raffle race: six DevFest Expresses in their lanes across the slide
// band, each with a ticket number on it; the drawn number comes in first,
// then fills the band. Driven by its own animation frames from the press's
// time, so it runs smoothly and a reload mid-race picks up where it was.
import { useEffect, useState } from 'react';
import express from '../art/express-east.svg';
import { LANES, RACE_MS, laneAt, raffleRunners } from '../raffle.ts';
import { Confetti, at } from './Motion.tsx';
import type { Geometry } from '../Wall.tsx';

/** The express drawing's width for its height. */
const RATIO = 1459.438 / 206.995;

export function Race({ g, number, max, since, offset }: { g: Geometry; number: number; max: number; since: string | null; offset: number }) {
  const start = since ? Date.parse(since) : Date.now() + offset;
  // Where the race is comes from the press's time on every frame, not from the first render, so a retyped number races again (the final review, 18 Oct).
  const [, frame] = useState(0);
  const t = Math.min(1, Math.max(0, (Date.now() + offset - start) / RACE_MS));
  useEffect(() => {
    if (t >= 1) return;
    const raf = requestAnimationFrame(() => frame((n) => n + 1));
    return () => cancelAnimationFrame(raf);
  });
  const { numbers, winner } = raffleRunners(number, max);
  const S = g.S;
  const laneH = S.h / LANES;
  const trainH = Math.round(laneH * 0.62);
  const trainW = Math.round(trainH * RATIO);
  const label = Math.max(g.floor, Math.round(laneH * 0.34));
  if (t >= 1) {
    return (
      <div className="abs" style={{ left: S.x, top: S.y, width: S.w, height: S.h, display: 'grid', placeItems: 'center', alignContent: 'center', gap: g.pad }}>
        {/* The winner lands as a red-stamped ticket (Claude Design, 21 Oct). */}
        <span className="m-pop headline tabular" style={{ padding: `${Math.round(S.h * 0.02)}px ${Math.round(S.h * 0.12)}px`, border: `${Math.max(6, Math.round(S.h * 0.012))}px solid #a3372a`, borderRadius: Math.round(S.h * 0.04), background: '#fbf1ee', color: '#a3372a', fontSize: Math.round(S.h * 0.3), lineHeight: 1.05, transform: 'rotate(-2deg)', ...at(100) }}>{number}</span>
        <span className="headline m-rise" style={{ fontSize: Math.round(g.floor * 1.6), ...at(500) }}>Ticket {number}. Bring your ticket to the stage.</span>
        <Confetti w={g.W} h={g.H} x={g.W / 2} y={g.H * 0.95} seed={number} n={160} delay={200} />
      </div>
    );
  }
  return (
    <div className="abs" style={{ left: S.x, top: S.y, width: S.w, height: S.h, overflow: 'hidden' }}>
      {numbers.map((n, i) => {
        const p = laneAt(i, winner, t);
        const x = -trainW * 0.55 + p * (S.w - trainW * 0.45);
        return (
          <div key={n} className="abs" style={{ left: 0, top: i * laneH, width: S.w, height: laneH, borderBottom: '2px solid var(--line)' }}>
            <img src={express} alt="" className="abs" style={{ left: x, top: (laneH - trainH) / 2, width: trainW, height: trainH, maxWidth: 'none' }} />
            <span className="abs headline tabular" style={{ left: Math.max(g.pad / 2, x + trainW - label * 4.2), top: (laneH - label * 1.3) / 2, fontSize: label, lineHeight: 1.3, padding: `0 ${Math.round(label * 0.35)}px`, background: '#fff', borderRadius: label * 0.3, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>{n}</span>
          </div>
        );
      })}
      {/* The finish line, at the right of the band. */}
      <div className="abs" style={{ right: 0, top: 0, width: Math.max(6, Math.round(g.pad * 0.2)), height: S.h, background: 'repeating-linear-gradient(0deg, #1e1e1e 0 18px, #fff 18px 36px)' }} />
    </div>
  );
}
