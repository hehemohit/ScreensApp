// Cloud Community Day 2026 · Pune official logo lockups (01 · Logo-html/Logo.dc.html):
// Blue cloud mark + "Cloud Community Day" + compulsory 2026 & Pune pills + four-color bar.

export const CLOUD_PATH = 'M30 70 H95 A20 20 0 0 0 95 30 A25 25 0 0 0 48 22 A18 18 0 0 0 30 34 A18 18 0 0 0 30 70 Z';
export const FOUR_COLORS = ['#4285f4', '#34a853', '#f9ab00', '#ea4335'] as const;

export type LogoVariant = 'horizontal' | 'twoline' | 'stacked' | 'compact' | 'mark';

/** Approximate width for a given height (used by Wall brandBox and layout geometry). */
export const logoWidth = (height: number, variant: LogoVariant = 'horizontal') => {
  if (variant === 'mark') return Math.round(height * 1.45);
  if (variant === 'stacked') return Math.round(height * 1.15);
  if (variant === 'twoline') return Math.round(height * 3.8);
  if (variant === 'compact') return Math.round(height * 4.95);
  return Math.round(height * 6.6);
};

export function CloudMark({ height, stroke = '#f0f0f0', strokeWidth = 3 }: { height: number; stroke?: string; strokeWidth?: number }) {
  const w = Math.round(height * 1.5);
  return (
    <svg viewBox="0 0 120 80" width={w} height={height} style={{ flex: 'none', display: 'block' }} aria-hidden="true">
      <path d={CLOUD_PATH} fill="#4285f4" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  );
}

export function FourColorBar({ height, gap, outline = '#f0f0f0', borderWidth }: { height: number; gap?: number; outline?: string; borderWidth?: number }) {
  const bw = borderWidth ?? Math.max(2, Math.round(height * 0.18));
  const g = gap ?? Math.max(4, Math.round(height * 0.6));
  return (
    <div style={{ display: 'flex', gap: g, height, width: '100%' }}>
      {FOUR_COLORS.map((c) => (
        <div key={c} style={{ flex: 1, borderRadius: 999, background: c, border: `${bw}px solid ${outline}` }} />
      ))}
    </div>
  );
}

export function Logo({
  height,
  ink = '#f0f0f0',
  theme = 'dark',
  variant = 'compact',
}: {
  height: number;
  ink?: string;
  theme?: 'dark' | 'light';
  variant?: LogoVariant;
}) {
  const outline = theme === 'light' ? '#1e1e1e' : ink;
  const yearBg = theme === 'light' ? '#ffffff' : outline;
  const yearFg = theme === 'light' ? '#1e1e1e' : '#1e1e1e';

  if (variant === 'mark') {
    const cloudH = Math.round(height * 0.62);
    const pillFs = Math.max(11, Math.round(height * 0.16));
    const bw = Math.max(2, Math.round(height * 0.025));
    return (
      <div role="img" aria-label="Cloud Community Day 2026 Pune" style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: Math.max(4, Math.round(height * 0.08)), color: outline }}>
        <CloudMark height={cloudH} stroke={outline} strokeWidth={3} />
        <div style={{ display: 'flex', gap: Math.max(4, Math.round(height * 0.05)) }}>
          <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pillFs * 0.25)}px ${Math.round(pillFs * 0.7)}px`, fontSize: pillFs, fontWeight: 600, lineHeight: 1, background: yearBg, color: yearFg }}>2026</span>
          <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pillFs * 0.25)}px ${Math.round(pillFs * 0.7)}px`, fontSize: pillFs, fontWeight: 500, lineHeight: 1 }}>Pune</span>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    if (theme === 'dark') {
      return (
        <img
          src="/ccd/gdg-cloud-pune.png"
          alt="GDG Cloud Pune"
          style={{ height, width: 'auto', display: 'block', objectFit: 'contain' }}
        />
      );
    }
    const bw = Math.max(2, Math.round(height * 0.04));
    const fs = Math.max(14, Math.round(height * 0.34));
    const pfs = Math.max(11, Math.round(height * 0.24));
    return (
      <div role="img" aria-label="Cloud Community Day 2026 Pune" style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(height * 0.22), border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(height * 0.14)}px ${Math.round(height * 0.36)}px ${Math.round(height * 0.14)}px ${Math.round(height * 0.24)}px`, color: outline, background: 'rgba(30, 30, 30, 0.86)' }}>
        <CloudMark height={Math.round(height * 0.62)} stroke={outline} strokeWidth={4.5} />
        <span style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: fs, lineHeight: 1, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>Cloud Community Day</span>
        <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.65)}px`, fontSize: pfs, fontWeight: 600, lineHeight: 1, background: yearBg, color: yearFg }}>2026</span>
        <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.65)}px`, fontSize: pfs, fontWeight: 500, lineHeight: 1 }}>Pune</span>
      </div>
    );
  }

  if (variant === 'stacked') {
    const cloudH = Math.round(height * 0.2);
    const fs = Math.round(height * 0.15);
    const pfs = Math.max(14, Math.round(height * 0.075));
    const bw = Math.max(2, Math.round(height * 0.012));
    return (
      <div role="img" aria-label="Cloud Community Day 2026 Pune" style={{ display: 'inline-flex', flexDirection: 'column', gap: Math.round(height * 0.045), color: outline }}>
        <CloudMark height={cloudH} stroke={outline} strokeWidth={3} />
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: fs, lineHeight: 0.9, letterSpacing: '-0.025em' }}>
          <span>Cloud</span><span>Community</span><span>Day</span>
        </div>
        <div style={{ display: 'flex', gap: Math.max(6, Math.round(height * 0.025)) }}>
          <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.7)}px`, fontWeight: 600, fontSize: pfs, lineHeight: 1, background: yearBg, color: yearFg }}>2026</span>
          <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.7)}px`, fontWeight: 500, fontSize: pfs, lineHeight: 1 }}>Pune</span>
        </div>
        <FourColorBar height={Math.max(8, Math.round(height * 0.04))} outline={outline} borderWidth={bw} />
      </div>
    );
  }

  if (variant === 'twoline') {
    const cloudH = Math.round(height * 0.52);
    const fs = Math.round(height * 0.32);
    const pfs = Math.max(14, Math.round(height * 0.18));
    const bw = Math.max(2, Math.round(height * 0.022));
    return (
      <div role="img" aria-label="Cloud Community Day 2026 Pune" style={{ display: 'inline-flex', alignItems: 'center', color: outline }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(height * 0.08) }}>
          <span style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: fs, lineHeight: 0.9, letterSpacing: '-0.025em', whiteSpace: 'nowrap' }}>Cloud<br />Community Day</span>
          <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch', gap: Math.round(height * 0.06) }}>
            <div style={{ display: 'flex', gap: Math.max(6, Math.round(height * 0.06)) }}>
              <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.65)}px`, fontSize: pfs, lineHeight: 1, fontWeight: 600, background: yearBg, color: yearFg }}>2026</span>
              <span style={{ textAlign: 'center', border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.28)}px ${Math.round(pfs * 0.65)}px`, fontSize: pfs, lineHeight: 1, fontWeight: 500 }}>Pune</span>
            </div>
            <FourColorBar height={Math.max(8, Math.round(height * 0.09))} gap={Math.max(4, Math.round(height * 0.05))} outline={outline} borderWidth={bw} />
          </div>
        </div>
      </div>
    );
  }

  // Primary horizontal lockup with year + city + 4-color bar
  const fs = Math.round(height * 0.48);
  const pfs = Math.max(14, Math.round(height * 0.19));
  const bw = Math.max(2, Math.round(height * 0.022));
  return (
    <div role="img" aria-label="Cloud Community Day 2026 Pune" style={{ display: 'inline-flex', alignItems: 'center', color: outline }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(height * 0.12) }}>
        <span style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: fs, lineHeight: 0.9, letterSpacing: '-0.025em', whiteSpace: 'nowrap' }}>Cloud Community Day</span>
        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch', gap: Math.round(height * 0.09) }}>
          <div style={{ display: 'flex', gap: Math.max(6, Math.round(height * 0.07)) }}>
            <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.25)}px ${Math.round(pfs * 0.7)}px`, fontWeight: 600, fontSize: pfs, lineHeight: 1, background: yearBg, color: yearFg }}>2026</span>
            <span style={{ border: `${bw}px solid ${outline}`, borderRadius: 999, padding: `${Math.round(pfs * 0.25)}px ${Math.round(pfs * 0.7)}px`, fontWeight: 500, fontSize: pfs, lineHeight: 1 }}>Pune</span>
          </div>
          <FourColorBar height={Math.max(8, Math.round(height * 0.11))} gap={Math.max(4, Math.round(height * 0.06))} outline={outline} borderWidth={bw} />
        </div>
      </div>
    </div>
  );
}
