// Text that takes the largest size its box allows, down to the floor and no
// further (fit.ts). Measured in the page, after the fonts have loaded: a
// measurement in the fallback face is a different line count.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { fitSize } from './fit.ts';
import { TypeOn } from './parts/Motion.tsx';

/** `typeOn`: type the text on, starting that many ms in (Motion.tsx). It is measured whole either way. */
export function Fit({ text, width, height, floor, ceiling, lineHeight = 1.18, className, style, typeOn }: {
  text: string; width: number; height: number; floor: number; ceiling: number;
  lineHeight?: number; className?: string; style?: CSSProperties; typeOn?: number;
}) {
  const probe = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState(0);
  const [fit, setFit] = useState({ size: floor, fits: true });
  useEffect(() => { void document.fonts?.ready.then(() => setFonts((n) => n + 1)); }, []);
  useLayoutEffect(() => {
    const el = probe.current;
    if (!el) return;
    setFit(fitSize((size) => { el.style.fontSize = `${size}px`; return el.scrollHeight; }, height, floor, ceiling));
  }, [text, width, height, floor, ceiling, fonts]);
  const lines = Math.max(1, Math.floor(height / (fit.size * lineHeight)));
  const cut: CSSProperties = fit.fits ? {} : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' };
  return (
    <div className={className} style={{ position: 'relative', width, maxHeight: height, ...style }}>
      {/* Wrap anywhere: a pasted link has no spaces, and would otherwise run across the wall at any size. */}
      <div ref={probe} aria-hidden style={{ position: 'absolute', visibility: 'hidden', width, lineHeight, overflowWrap: 'anywhere' }}>{text}</div>
      <div style={{ fontSize: fit.size, lineHeight, textWrap: 'balance', overflowWrap: 'anywhere', ...cut }}>
        {typeOn === undefined ? text : <TypeOn text={text} start={typeOn} />}
      </div>
    </div>
  );
}
