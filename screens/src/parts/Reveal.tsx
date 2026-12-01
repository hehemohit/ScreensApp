// The opener and the wall's placeholder scenes decrypted in (the organiser,
// 17 Oct): the scene arrives as scrambled code, and a circle of plain view
// opens from the middle of the wall until the whole of it reads; every other
// scene change wipes, as it did -- Canvas UI's Decrypt Reveal
// (canvasui/DecryptReveal.tsx), its circle set from here rather than by a
// cursor, which a wall does not have. It draws the wall's own HTML into a
// canvas, which needs Chrome's html-in-canvas: the screens app turns it on
// (screens-app/main.mjs). Where it is not there, or in calm, the scene simply
// changes and the stripes cross it as before (Wall.tsx).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DecryptReveal, supportsHtmlInCanvas } from '../canvasui/DecryptReveal.tsx';
import { useCalm } from './Motion.tsx';

/** How long a scene takes to decrypt, from the middle to the corners. */
export const REVEAL_MS = 1500;

/** Whether this screen decrypts its scene changes, rather than wiping them. */
export function useReveals(): boolean {
  const calm = useCalm();
  const [can] = useState(() => supportsHtmlInCanvas());
  return can && !calm;
}

/** The soft edge of the circle, as a share of its radius: inside it the wall reads clear, across it the code fades. */
export const REVEAL_SOFTNESS = 0.35;

/**
 * The circle's radius `ms` into a reveal on a wall `W` by `H`: from nothing to
 * where its clear inside -- not its soft edge -- reaches past every corner,
 * easing out. Short of that, the corners stayed half in code for good.
 * Exported for the test.
 */
export function revealRadius(ms: number, W: number, H: number): number {
  const full = (Math.hypot(W, H) / 2 / (1 - REVEAL_SOFTNESS)) * 1.05;
  const p = Math.min(1, Math.max(0, ms / REVEAL_MS));
  return Math.max(1, (1 - (1 - p) ** 3) * full);
}

/** The scenes that decrypt in: the opener, and the ones that hold the wall with nothing to say. The rest wipe. */
export const REVEALED = new Set(['opener', 'logo', 'ambient']);

/**
 * The wall's scene, `W` by `H`, decrypted afresh each time `scene` changes --
 * and when the screen first comes up.
 */
export function SceneReveal({ scene, W, H, children }: { scene: string; W: number; H: number; children: ReactNode }) {
  const [radius, setRadius] = useState(1);
  const origin = useMemo<[number, number]>(() => [W / 2, H / 2], [W, H]);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      setRadius(revealRadius(t - t0, W, H));
      if (t - t0 < REVEAL_MS) raf = requestAnimationFrame(tick);
    };
    setRadius(1);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene, W, H]);
  return (
    <DecryptReveal origin={origin} radius={radius} style={{ position: 'absolute', inset: 0, width: W, height: H }}
      // The wall's own light ground and colours: the cipher in each part's own colour, the decrypting edge in DevFest orange.
      background="#fafafa" color="#ff8d28" colored={1} cell={Math.max(10, Math.round(H / 90))} aspect={0.62}
      softness={REVEAL_SOFTNESS} scramble={0.3} scrambleSpeed={10} edgeWidth={0.18} edgeGlow={1.6} edgeTint={0.6} aberration={6} passthrough={0.08}>
      {children}
    </DecryptReveal>
  );
}
