// The DevFest shapes in depth, after the stage reel the organisers pointed at
// (17 Oct): near ones large and sharp, far ones small, faint and out of focus
// -- the further, the blurrier. Each floats where it is, a little, slowly;
// and where it floats is chosen so that, the whole of its drift and its turn
// included, it never touches another shape, nor any of a scene's own words
// (`keep`). Only the shapes from the element sheet (shapes.ts).
//
// `quiet` is the same thing turned down to sit beside words -- the walk-in's
// departures, a break's countdown: no near layer, and fainter.
import type { CSSProperties } from 'react';
import { SHAPES, seeded, type Box, type Shape } from '../shapes.ts';
import { useCalm } from './Motion.tsx';

type Layer = { n: number; size: number; blur: number; opacity: number };

/** Near to far: how many, how big (of the screen's height), how out of focus (of the height), and how faint. Placed near first, so the big ones get their room. */
const LAYERS: Layer[] = [
  { n: 4, size: 0.42, blur: 0, opacity: 1 },
  { n: 7, size: 0.22, blur: 0.0025, opacity: 0.75 },
  { n: 10, size: 0.12, blur: 0.007, opacity: 0.45 },
];
const QUIET: Layer[] = [
  { n: 6, size: 0.16, blur: 0.003, opacity: 0.4 },
  { n: 9, size: 0.1, blur: 0.007, opacity: 0.26 },
];

/** How far a shape floats from where it is placed, of its own height, and how far it turns, in degrees. */
const DRIFT = 0.1, TURN = 8;

export type Floater = Box & {
  shape: Shape; layer: number; blur: number; opacity: number;
  /** Its turn at rest, and how far it floats and turns, and how slowly. */
  rot: number; dx: number; dy: number; turn: number; ms: number; delay: number;
  /** The whole of the ground it can cover, drift and turn included: no two of these touch, and none touches a kept box. */
  reach: Box;
};

const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The box a shape `w` by `h` covers turned by up to `deg` either way, and floated up to `d` in any direction. */
function reachOf(x: number, y: number, w: number, h: number, deg: number, d: number): Box {
  const a = (deg * Math.PI) / 180;
  const rw = w * Math.cos(a) + h * Math.sin(a), rh = w * Math.sin(a) + h * Math.cos(a);
  return { x: x + w / 2 - rw / 2 - d, y: y + h / 2 - rh / 2 - d, w: rw + 2 * d, h: rh + 2 * d };
}

/**
 * Where every shape sits, for a screen `W` by `H`, from `seed` -- the same on
 * every screen -- clear of `keep` by `gap`, and of each other. Fewer than asked
 * where there is not the room: a shape left out is better than one on the words.
 * Exported for the test.
 */
export function floaters(W: number, H: number, seed: number, quiet: boolean, keep: Box[] = [], gap = H * 0.03): Floater[] {
  const rnd = seeded(seed);
  const kept = keep.map((k) => ({ x: k.x - gap, y: k.y - gap, w: k.w + 2 * gap, h: k.h + 2 * gap }));
  const out: Floater[] = [];
  (quiet ? QUIET : LAYERS).forEach((L, layer) => {
    let placed = 0;
    for (let tries = 0; placed < L.n && tries < L.n * 60; tries++) {
      const shape = SHAPES[Math.floor(rnd() * SHAPES.length)];
      const size = H * L.size * (0.8 + rnd() * 0.4);
      // A long shape (the bar, the dots) is held to a width, so it does not run the width of the wall.
      const w = Math.min(size * shape.ratio, size * 1.8), h = w / shape.ratio;
      const rot = Math.round((rnd() - 0.5) * 40);
      const d = Math.max(w, h) * DRIFT;
      const x = rnd() * (W - w), y = rnd() * (H - h);
      // Its reach takes in its resting turn and the turn it floats through.
      const reach = reachOf(x, y, w, h, Math.abs(rot) + TURN, d);
      if (reach.x < 0 || reach.y < 0 || reach.x + reach.w > W || reach.y + reach.h > H) continue;
      if (kept.some((k) => hit(reach, k)) || out.some((o) => hit(reach, o.reach))) continue;
      const ang = rnd() * Math.PI * 2;
      out.push({
        x, y, w, h, shape, layer, blur: L.blur * H, opacity: L.opacity, rot, reach,
        dx: Math.round(Math.cos(ang) * d), dy: Math.round(Math.sin(ang) * d), turn: Math.round((rnd() < 0.5 ? -1 : 1) * TURN),
        // The far ones float slower, as far things seem to.
        ms: Math.round((9_000 + rnd() * 6_000) * (1 + layer * 0.5)), delay: -Math.round(rnd() * 15_000),
      });
      placed++;
    }
  });
  return out;
}

/**
 * The shapes, floating in depth across a screen `W` by `H`, behind and around
 * the scene and never on it. Standing still in calm.
 */
export function Depth({ W, H, seed = 2026, quiet = false, keep = [] }: { W: number; H: number; seed?: number; quiet?: boolean; keep?: Box[] }) {
  const calm = useCalm();
  // Far first in the page, so a near shape is drawn over a far one if ever their blur meets.
  const list = floaters(W, H, seed, quiet, keep).sort((a, b) => b.layer - a.layer);
  return (
    <div className="abs" aria-hidden style={{ inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {list.map((f, i) => (
        <img key={i} src={f.shape.src} alt="" width={Math.round(f.w)} height={Math.round(f.h)} draggable={false} className={calm ? undefined : 'sh-drift'}
          style={{
            position: 'absolute', left: Math.round(f.x), top: Math.round(f.y), rotate: `${f.rot}deg`, opacity: f.opacity,
            filter: f.blur ? `blur(${Math.max(1, Math.round(f.blur))}px)` : undefined,
            ['--dx' as string]: `${f.dx}px`, ['--dy' as string]: `${f.dy}px`, ['--turn' as string]: `${f.turn}deg`,
            ['--ms' as string]: `${f.ms}ms`, ['--d' as string]: `${f.delay}ms`,
          } as CSSProperties} />
      ))}
    </div>
  );
}
