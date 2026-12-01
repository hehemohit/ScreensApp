// The site's heading: a light word and a bold one -- "Time table", "Our partners".
import type { CSSProperties } from 'react';

/** `land`: the two words land one after the other from that many ms in, as the reel's "Build. Hack. Garba." does. */
export function Split({ light, bold, size, style, land }: { light: string; bold: string; size: number; style?: CSSProperties; land?: number }) {
  const word = (ms: number): CSSProperties => (land === undefined ? {} : { display: 'inline-block', ['--d' as string]: `${land + ms}ms` } as CSSProperties);
  const cls = land === undefined ? undefined : 'm-slam';
  return (
    <span style={{ fontFamily: 'var(--font-headline)', fontSize: size, lineHeight: 1.05, letterSpacing: '-0.01em', ...style }}>
      <span className={cls} style={{ fontWeight: 400, ...word(0) }}>{light}</span>{' '}<b className={cls} style={{ fontWeight: 700, ...word(180) }}>{bold}</b>
    </span>
  );
}
