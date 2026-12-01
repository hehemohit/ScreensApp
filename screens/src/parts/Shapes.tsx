// The DevFest shapes on a screen: drifting faintly behind a quiet scene, in a
// cluster in a TV's corner, and as the marks a question is quoted in.
import type { CSSProperties } from 'react';
import { GDG, QUOTES, scatter, seeded, SHAPES, type Box } from '../shapes.ts';
import { at, useCalm } from './Motion.tsx';

/**
 * Shapes adrift behind a quiet scene -- the walk-in, a break, the close, the
 * logo -- faint, slow, and never over `keep`, where the scene's words are.
 * Standing still in calm.
 */
export function Drift({ W, H, keep = [], n = 14, size, seed = 26, opacity = 0.32 }: {
  W: number; H: number; keep?: Box[]; n?: number; size?: number; seed?: number; opacity?: number;
}) {
  const calm = useCalm();
  const placed = scatter(W, H, n, size ?? Math.round(H * 0.1), keep, seed);
  return (
    <div className="abs m-fade" aria-hidden style={{ inset: 0, overflow: 'hidden', pointerEvents: 'none', opacity }}>
      {placed.map((p, i) => (
        <img key={i} src={p.shape.src} alt="" width={Math.round(p.w)} height={Math.round(p.h)} className={calm ? undefined : 'sh-drift'}
          style={{
            position: 'absolute', left: Math.round(p.x), top: Math.round(p.y), rotate: `${p.rot}deg`,
            ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px`, ['--turn' as string]: `${p.turn}deg`,
            ['--ms' as string]: `${p.ms}ms`, ['--d' as string]: `${p.delay}ms`,
          } as CSSProperties} />
      ))}
    </div>
  );
}

/**
 * A TV's corner: the GDG mark and two shapes, a fresh pair each `turn` of the
 * board, popping in one after the other. `size` tall.
 */
export function Corner({ size, turn }: { size: number; turn: number }) {
  const rnd = seeded(turn * 7919 + 26);
  // Two different shapes: the second is drawn from the rest.
  const first = Math.floor(rnd() * SHAPES.length);
  const second = (first + 1 + Math.floor(rnd() * (SHAPES.length - 1))) % SHAPES.length;
  const two = [SHAPES[first], SHAPES[second]];
  const h = (s: { ratio: number }, k: number) => Math.round(Math.min(size * k, (size * 1.6 * k) / s.ratio));
  return (
    <div aria-hidden style={{ display: 'flex', alignItems: 'center', gap: Math.round(size * 0.22) }}>
      {two.map((s, i) => (
        <img key={`${turn}:${i}`} src={s.src} alt="" height={h(s, 0.72)} width={Math.round(h(s, 0.72) * s.ratio)} className="m-pop"
          style={{ rotate: `${Math.round((rnd() - 0.5) * 30)}deg`, ...at(120 + i * 140) }} />
      ))}
      <img key={`${turn}:gdg`} src={GDG.src} alt="" height={Math.round(size * 0.6)} width={Math.round(size * 0.6 * GDG.ratio)} className="m-pop" style={at(400)} />
    </div>
  );
}

/** An opening or closing quote mark, `height` tall, for a question as the hall asked it. */
export function Quote({ side, height, style }: { side: 'open' | 'close'; height: number; style?: CSSProperties }) {
  const q = QUOTES[side];
  return <img src={q.src} alt="" aria-hidden width={Math.round(height * q.ratio)} height={height} style={{ display: 'block', ...style }} />;
}
