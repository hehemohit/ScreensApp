// The arrow after a label, drawn, not typed: the site's own mark
// (web/app/site/Arrow.tsx), for the Stage screen's Go and its way back, and
// for a link that opens elsewhere.

export type ArrowKind = 'go' | 'back' | 'out';

const PATH: Record<ArrowKind, string> = { go: 'M3 8h10M9 4l4 4-4 4', back: 'M13 8H3M7 4 3 8l4 4', out: 'M4.5 11.5 11.5 4.5M6 4.5h5.5V10' };

export function Arrow({ kind = 'go', size = 16 }: { kind?: ArrowKind; size?: number }) {
  return (
    <svg className="sg-arrow" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={PATH[kind]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
