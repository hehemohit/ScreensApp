// The motion's parts (motion.ts has the pace, motion.css the moves): a line
// typed on, the stripe wipe, a confetti burst, a number counting up, and the
// logo built from its pieces. Each one is still in calm.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { BRAND_COLOURS, confetti, pieceAt, typeStep } from '../motion.ts';
import { SHAPES, shapeImages } from '../shapes.ts';
import { Logo, type LogoVariant } from './Logo.tsx';
import '../motion.css';

/** Calm: the screen's link asked for it, or the machine did (Screen.tsx). */
export const CalmContext = createContext(false);
export const useCalm = () => useContext(CalmContext);

/** A move's start, for the `--d` the moves in motion.css wait on. */
export const at = (ms: number): CSSProperties => ({ ['--d' as string]: `${Math.round(ms)}ms` } as CSSProperties);

/**
 * A line typed on, the reel's search bar. The rest of the line is there all
 * along, unseen, so the box is the size of the whole of it from the start.
 */
export function TypeOn({ text, start = 0 }: { text: string; start?: number }) {
  const calm = useCalm();
  const [n, setN] = useState(calm ? text.length : 0);
  useEffect(() => {
    if (calm) { setN(text.length); return; }
    setN(0);
    const step = typeStep(text.length);
    const t0 = performance.now() + start;
    let raf = 0;
    const tick = (now: number) => {
      const k = now < t0 ? 0 : Math.min(text.length, Math.floor((now - t0) / step) + 1);
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, start, calm]);
  return <>{text.slice(0, n)}<span style={{ visibility: 'hidden' }}>{text.slice(n)}</span></>;
}

/**
 * A scene change: the reel's four stripes crossing the wall as one block, left
 * to right, in under a second. Moving, so it is a pass and not a flash.
 * Calm has the old ground sweep instead.
 */
export function Wipe({ W, H }: { W: number; H: number }) {
  const calm = useCalm();
  if (calm) return <div className="sweep" />;
  const bw = Math.round(W * 0.16);
  const lean = Math.round(H * 0.5);
  return (
    <div className="wipe" aria-hidden>
      {BRAND_COLOURS.map((c, i) => (
        <i key={c} style={{
          background: c, ['--bw' as string]: `${bw}px`,
          ['--from' as string]: `${-bw * (i + 1) - lean}px`, ['--to' as string]: `${W + lean + bw * (3 - i)}px`,
        } as CSSProperties} />
      ))}
    </div>
  );
}

/**
 * A confetti burst over a box `w` by `h`, from (x, y), once: drawn on a canvas,
 * so a hundred pieces cost one layer. Its pieces are the DevFest shapes -- the
 * plus, the hash, the brackets -- each a little larger than a plain piece, so
 * it reads as a shape and not a speck; a plain piece stands in for a shape not
 * yet loaded. Nothing at all in calm.
 */
export function Confetti({ w, h, x, y, seed, n = 140, delay = 0, life = 2600 }: {
  w: number; h: number; x: number; y: number; seed: number; n?: number; delay?: number; life?: number;
}) {
  const calm = useCalm();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (calm || !ctx) return;
    const pieces = confetti(seed, n);
    const shapes = shapeImages();
    const t0 = performance.now() + delay;
    let raf = 0;
    const draw = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (t >= 0) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (life / 1000 - t) / 0.6));
        pieces.forEach((p, i) => {
          const q = pieceAt(p, t);
          ctx.save();
          ctx.translate(x + q.x * h, y + q.y * h);
          ctx.rotate((q.rot * Math.PI) / 180);
          const img = shapes[i % Math.max(1, shapes.length)];
          if (img?.complete && img.naturalWidth) {
            const ratio = SHAPES[i % SHAPES.length].ratio;
            const sh = Math.max(p.w, p.h) * h * 1.9 / Math.max(1, ratio), sw = sh * ratio;
            ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
          } else {
            ctx.fillStyle = p.colour;
            ctx.fillRect((-p.w * h) / 2, (-p.h * h) / 2, p.w * h, p.h * h);
          }
          ctx.restore();
        });
      }
      if (t < life / 1000) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [calm, seed, n, delay, life, w, h, x, y]);
  if (calm) return null;
  return <canvas ref={ref} width={w} height={h} className="abs" style={{ left: 0, top: 0, pointerEvents: 'none' }} aria-hidden />;
}

/** A number that counts up to itself when it arrives, and on to its next value when that changes. */
export function CountUp({ value, ms = 900, format = (v: number) => v.toLocaleString('en-IN') }: { value: number; ms?: number; format?: (v: number) => string }) {
  const calm = useCalm();
  const from = useRef(calm ? value : 0);
  const [shown, setShown] = useState(from.current);
  useEffect(() => {
    if (calm) { from.current = value; setShown(value); return; }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const v = Math.round(start + (value - start) * (1 - (1 - k) ** 3));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, calm]);
  return <>{format(shown)}</>;
}

/**
 * A list whose rows move: each row slides from where it was to where it now
 * is, rather than jumping (the "FLIP" way: measure, move, play back). Rows
 * are told apart by their `data-flip` keys; `order` is what changes.
 */
export function useFlip(list: RefObject<HTMLElement | null>, order: string) {
  const calm = useCalm();
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const rows = [...el.children] as HTMLElement[];
    const now = new Map(rows.map((r) => [r.dataset.flip ?? '', r.getBoundingClientRect()]));
    if (!calm) {
      for (const r of rows) {
        const was = last.current.get(r.dataset.flip ?? ''), is = now.get(r.dataset.flip ?? '');
        if (!was || !is || (was.left === is.left && was.top === is.top)) continue;
        // Rects are in the page's pixels; the move is in the row's own, which may be scaled (a preview).
        const k = r.offsetWidth ? is.width / r.offsetWidth : 1;
        r.animate([{ transform: `translate(${(was.left - is.left) / k}px, ${(was.top - is.top) / k}px)` }, { transform: 'none' }],
          { duration: 700, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      }
    }
    last.current = now;
  }, [order, calm, list]);
}

/**
 * The CCD Pune logo lockup, animated cleanly into place.
 */
export function BuildLogo({ height, variant = 'horizontal' }: { height: number; idle?: boolean; variant?: LogoVariant }) {
  const calm = useCalm();
  return (
    <div className={calm ? 'm-fade' : 'm-pop'} style={at(150)}>
      <Logo height={height} variant={variant} />
    </div>
  );
}
