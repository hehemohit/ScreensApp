// Foreground low-poly birds with fuller bodies and organic swooping/turning flight paths
// (gliding across at varied angles, banking into turns, and circling back).
import { useEffect, useRef } from 'react';

type BirdPath = {
  cx: number;      // center x (0..1 of W)
  cy: number;      // center y (0..1 of H)
  rx: number;      // horizontal wander radius (0..1 of W)
  ry: number;      // vertical swoop radius (0..1 of H)
  fx: number;      // x frequency
  fy: number;      // y frequency
  phase: number;
  size: number;
  fill: string;
  shade: string;
  belly: string;
  flapMs: number;
};

const FLOCK: BirdPath[] = [
  { cx: 0.24, cy: 0.16, rx: 0.20, ry: 0.08, fx: 0.22, fy: 0.37, phase: 0.0, size: 78, fill: '#f0f0f0', shade: '#b8b8b8', belly: '#d6d6d6', flapMs: 820 },
  { cx: 0.28, cy: 0.20, rx: 0.18, ry: 0.07, fx: 0.22, fy: 0.37, phase: 0.55, size: 64, fill: '#f9ab00', shade: '#c48300', belly: '#ffd257', flapMs: 760 },
  { cx: 0.74, cy: 0.17, rx: 0.21, ry: 0.09, fx: 0.19, fy: 0.31, phase: 2.1, size: 72, fill: '#4285f4', shade: '#2a62bd', belly: '#7ab0ff', flapMs: 860 },
  { cx: 0.52, cy: 0.13, rx: 0.32, ry: 0.06, fx: 0.15, fy: 0.29, phase: 3.7, size: 60, fill: '#f0f0f0', shade: '#b8b8b8', belly: '#d6d6d6', flapMs: 790 },
  { cx: 0.78, cy: 0.24, rx: 0.17, ry: 0.08, fx: 0.25, fy: 0.41, phase: 4.8, size: 54, fill: '#f9ab00', shade: '#c48300', belly: '#ffd257', flapMs: 720 },
  { cx: 0.14, cy: 0.26, rx: 0.12, ry: 0.09, fx: 0.27, fy: 0.43, phase: 1.3, size: 58, fill: '#4285f4', shade: '#2a62bd', belly: '#7ab0ff', flapMs: 800 },
];

export function PolyBirds({ W, H, zIndex = 3 }: { W: number; H: number; zIndex?: number }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const scale = Math.max(0.6, Math.min(1.35, H / 1080));

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = reduced ? 0 : (now - t0) / 1000;
      FLOCK.forEach((b, i) => {
        const el = refs.current[i];
        if (!el) return;
        // Smooth Lissajous curve so birds swoop, turn at varied angles, go ahead, and come back
        const ax = t * b.fx + b.phase;
        const ay = t * b.fy + b.phase * 1.3;
        const x = (b.cx + b.rx * Math.sin(ax) + b.rx * 0.25 * Math.cos(ax * 2.1)) * W;
        const y = (b.cy + b.ry * Math.sin(ay) + b.ry * 0.3 * Math.sin(ay * 1.7)) * H;

        const vx = b.rx * (b.fx * Math.cos(ax) - b.fx * 2.1 * 0.25 * Math.sin(ax * 2.1)) * W;
        const vy = b.ry * (b.fy * Math.cos(ay) + b.fy * 1.7 * 0.3 * Math.cos(ay * 1.7)) * H;

        const facingRight = vx >= 0;
        const rawAngle = Math.atan2(vy, Math.abs(vx) + 1) * (180 / Math.PI);
        const tilt = Math.max(-28, Math.min(28, rawAngle * 0.85));

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scaleX(${facingRight ? 1 : -1}) rotate(${tilt.toFixed(1)}deg)`;
      });
      if (!reduced) raf = requestAnimationFrame(tick);
    };

    tick(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [W, H]);

  return (
    <div className="abs" style={{ inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex, contain: 'layout style paint' }}>
      {FLOCK.map((b, i) => {
        const w = Math.round(b.size * scale * 1.45);
        const h = Math.round(b.size * scale);
        return (
          <div
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, willChange: 'transform' }}
          >
            <svg viewBox="0 0 130 90" width={w} height={h} fill="none" aria-hidden="true" style={{ overflow: 'visible' }}>
              {/* Back wing (flapping) */}
              <g style={{ transformOrigin: '64px 44px', animation: `poly-bird-flap ${b.flapMs}ms ease-in-out ${-i * 120}ms infinite alternate` }}>
                <polygon points="54,44 26,12 48,18 68,40" fill={b.shade} stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
              </g>
              {/* Tail feathers */}
              <polygon points="16,44 38,44 34,56 12,56" fill={b.shade} stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
              {/* Plump low-poly body & chest */}
              <polygon points="34,44 64,34 94,40 82,56 54,62 34,54" fill={b.fill} stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="34,54 54,62 82,56 64,46" fill={b.belly} stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
              {/* Head & beak */}
              <polygon points="84,36 102,32 106,44 92,48" fill={b.fill} stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="104,36 120,40 104,44" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="98" cy="38" r="2.2" fill="#1e1e1e" />
              {/* Front broad wing (flapping) */}
              <g style={{ transformOrigin: '62px 44px', animation: `poly-bird-flap ${b.flapMs}ms ease-in-out ${-i * 120}ms infinite alternate` }}>
                <polygon points="50,46 32,6 62,14 78,42" fill={b.fill} stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
              </g>
            </svg>
          </div>
        );
      })}
    </div>
  );
}
