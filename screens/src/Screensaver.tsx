// The logo screensaver (the organiser, 15 Oct): DevFest Gandhinagar building
// itself on the reel's faint map lines, holding while its braces breathe, and
// going as the stripes cross -- once every LOOP_MS, on the server's clock, so
// the wall and the ring turn together. What the wall shows on the Logo scene,
// and on the opener when there is no film.
import { useState, type CSSProperties } from 'react';
import { LOOP_MS, cycleOf } from './motion.ts';
import { BuildLogo, Confetti, Wipe, at, useCalm } from './parts/Motion.tsx';
import { logoWidth, type LogoVariant } from './parts/Logo.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';

const GRID = 'rgba(240, 240, 240, 0.05)';

/** Logo screensaver: adapts to twoline on 16:9 TVs and horizontal on ultra-wide walls, with 3D Shaniwar Wada in the bottom-right corner. */
export function Screensaver({ W, H, now, logo, burst = true, ground = true, wipe = true }: {
  W: number; H: number; now: number; logo: number; burst?: boolean; ground?: boolean; train?: number; wipe?: boolean;
}) {
  const calm = useCalm();
  const turn = cycleOf(now);
  const cell = Math.round(H * 0.16);
  const ring = Math.round(H * 1.3);
  const wide = W / H > 2.2;
  const variant: LogoVariant = wide ? 'horizontal' : 'twoline';
  const showWada = ground;
  const wadaW = Math.round(W * (wide ? 0.22 : 0.34));
  const wadaH = Math.round(H * (wide ? 0.44 : 0.36));
  const wadaX = W - wadaW;
  const maxByWidth = Math.floor((W * 0.72) / (variant === 'twoline' ? 4.4 : 8.5));
  const maxByHeight = Math.round(H * (wide ? 0.23 : 0.28));
  const fittedLogo = Math.max(48, Math.min(logo, maxByWidth, maxByHeight));
  const lw = Math.min(W * 0.72, logoWidth(fittedLogo, variant));
  return (
    <div className="abs" style={{ inset: 0, overflow: 'hidden' }}>
      {ground && <>
        <div
          className="abs"
          style={{
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse 46% 52% at 22% 24%, rgba(66, 133, 244, 0.13) 0%, transparent 70%), '
              + 'radial-gradient(ellipse 44% 50% at 78% 72%, rgba(52, 168, 83, 0.11) 0%, transparent 72%), '
              + 'radial-gradient(ellipse 42% 44% at 50% 22%, rgba(249, 171, 0, 0.08) 0%, transparent 68%)',
          }}
        />
        <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.36, pointerEvents: 'none' }} />
        <div className="ss-ground" style={{ ['--grid' as string]: GRID, ['--cell' as string]: `${cell}px` } as CSSProperties} />
        <div className="ss-ring" style={{ ['--grid' as string]: GRID, width: ring, height: ring, left: W / 2 - ring / 2, top: H / 2 - ring / 2 } as CSSProperties} />
      </>}
      {showWada && (
        <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
          <Wada3DCanvas
            colors="four"
            view="low"
            dropIn
            sweepKey={calm ? 'still' : turn}
            focusStyle={{ left: wadaX, top: H - wadaH, width: wadaW, height: wadaH }}
          />
        </div>
      )}
      {!calm && <PolyBirds W={W} H={H} />}
      {showWada && (
        <div
          className="abs"
          style={{
            left: '50%',
            top: wide ? '42%' : '48%',
            width: Math.round(lw * 1.2),
            height: Math.round(fittedLogo * 1.85),
            transform: 'translate(-50%, -50%)',
            background: 'radial-gradient(ellipse 54% 52% at 50% 50%, rgba(30, 30, 30, 0.88) 0%, rgba(30, 30, 30, 0.45) 58%, rgba(30, 30, 30, 0) 100%)',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        />
      )}
      <Turn key={calm ? 'still' : turn} W={W} H={H} turn={turn} now={now} logo={fittedLogo} variant={variant} burst={burst} calm={calm} wipe={wipe} liftBottom={showWada && wide ? Math.round(H * 0.16) : 0} />
    </div>
  );
}

function Turn({ W, H, turn, now, logo, variant, burst, calm, wipe, liftBottom = 0 }: { W: number; H: number; turn: number; now: number; logo: number; variant: LogoVariant; burst: boolean; calm: boolean; wipe: boolean; liftBottom?: number }) {
  const [out] = useState(() => Math.max(0, (turn + 1) * LOOP_MS - 560 - now));
  const pillSize = Math.max(10, Math.min(Math.round(H * 0.02), Math.round(W * 0.015)));
  const pillPad = `${Math.max(4, Math.round(H * 0.006))}px ${Math.max(12, Math.round(H * 0.02))}px`;
  return (
    <div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center', padding: `0 ${Math.round(W * 0.04)}px ${liftBottom}px`, zIndex: 4 }}>
      <div className={calm ? undefined : 'bl-out'} style={{ maxWidth: '100%', display: 'grid', justifyItems: 'center', gap: Math.max(10, Math.round(H * 0.024)), ...at(out) }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: pillSize, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#8ab4f8', fontWeight: 600 }}>
          GDG CLOUD PUNE PRESENTS
        </span>
        <BuildLogo height={logo} variant={variant} idle />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: Math.max(8, Math.round(H * 0.016)), flexWrap: 'wrap', marginTop: Math.max(4, Math.round(H * 0.006)) }}>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: pillPad, fontSize: pillSize, fontWeight: 700, background: '#f9ab00', color: '#1e1e1e' }}>
            DEC 06, 2026
          </span>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: pillPad, fontSize: pillSize, fontWeight: 500, background: '#262626', color: '#f0f0f0' }}>
            The Orchid Hotel, Balewadi
          </span>
          <span style={{ border: '2px solid #34a853', borderRadius: 999, padding: pillPad, fontSize: pillSize, fontWeight: 600, background: '#1e1e1e', color: '#7fd39a' }}>
            Google Cloud &amp; AI
          </span>
        </div>
      </div>
      {burst && <Confetti w={W} h={H} x={W / 2} y={H * 0.58} seed={turn} n={90} delay={1150} />}
      {wipe && !calm && <Wipe W={W} H={H} />}
    </div>
  );
}
