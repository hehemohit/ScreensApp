// Cloud Community Day 2026 · Pune sticker elements (05 · Graphic elements-html/Elements.dc.html):
// CountdownTiles, CalendarCard, DatePills, TicketStub, SplitPill, ArchPhoto.
import { initials } from '../plan.ts';

/** Outlined countdown tiles: tabular numerals with uppercase unit labels. */
export function CountdownTiles({
  days = '00',
  hours,
  mins,
  secs,
  size = 44,
  showDays = false,
}: {
  days?: string;
  hours: string;
  mins: string;
  secs: string;
  size?: number;
  showDays?: boolean;
}) {
  const units = showDays
    ? [
        ['Days', days],
        ['Hours', hours],
        ['Mins', mins],
        ['Secs', secs],
      ]
    : [
        ['Hours', hours],
        ['Mins', mins],
        ['Secs', secs],
      ];
  const bw = Math.max(2, Math.round(size * 0.05));
  const padY = Math.round(size * 0.36);
  const padX = Math.round(size * 0.42);
  const radius = Math.round(size * 0.48);
  const labelFs = Math.max(12, Math.round(size * 0.28));
  return (
    <div style={{ display: 'flex', gap: Math.max(8, Math.round(size * 0.22)) }}>
      {units.map(([label, val]) => (
        <div
          key={label}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: Math.max(4, Math.round(size * 0.14)),
            minWidth: Math.round(size * 2.1),
            padding: `${padY}px ${padX}px ${Math.round(padY * 0.85)}px`,
            border: `${bw}px solid #f0f0f0`,
            borderRadius: radius,
            background: '#262626',
          }}
        >
          <span className="tabular" style={{ fontFamily: 'var(--font-headline)', fontSize: size, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, color: '#f0f0f0' }}>
            {val}
          </span>
          <span style={{ fontSize: labelFs, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#b8b8b8', fontWeight: 600 }}>
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Calendar card: Red DEC header + big 06 numeral + Sunday. */
export function CalendarCard({ width = 190, month = 'DEC', day = '06', weekday = 'Sunday' }: { width?: number; month?: string; day?: string; weekday?: string }) {
  const bw = Math.max(2, Math.round(width * 0.016));
  const r = Math.round(width * 0.14);
  return (
    <div style={{ width, border: `${bw}px solid #f0f0f0`, borderRadius: r, overflow: 'hidden', background: '#f0f0f0', color: '#1e1e1e', display: 'flex', flexDirection: 'column', flex: 'none' }}>
      <div style={{ background: '#ea4335', color: '#1e1e1e', borderBottom: `${bw}px solid #f0f0f0`, padding: `${Math.round(width * 0.05)}px 0`, textAlign: 'center', fontWeight: 700, fontSize: Math.round(width * 0.14), lineHeight: 1, letterSpacing: '0.08em' }}>
        {month}
      </div>
      <div style={{ padding: `${Math.round(width * 0.07)}px 0 ${Math.round(width * 0.1)}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(width * 0.04) }}>
        <span className="tabular" style={{ fontWeight: 700, fontSize: Math.round(width * 0.56), lineHeight: 0.82, letterSpacing: '-0.06em' }}>{day}</span>
        <span style={{ fontWeight: 600, fontSize: Math.round(width * 0.095), lineHeight: 1 }}>{weekday}</span>
      </div>
    </div>
  );
}

/** Staircase stacked date pills: 06 (Blue) / Dec (Yellow) / 2026 (Outline). */
export function DatePills({ size = 64 }: { size?: number }) {
  const bw = Math.max(2, Math.round(size * 0.04));
  const pad = `${Math.round(size * 0.04)}px ${Math.round(size * 0.32)}px ${Math.round(size * 0.1)}px`;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: Math.max(6, Math.round(size * 0.1)) }}>
      <span style={{ border: `${bw}px solid #f0f0f0`, borderRadius: 999, padding: pad, background: '#4285f4', color: '#1e1e1e', fontWeight: 700, fontSize: size, lineHeight: 0.9, letterSpacing: '-0.06em' }}>06</span>
      <span style={{ marginLeft: Math.round(size * 0.55), border: `${bw}px solid #f0f0f0`, borderRadius: 999, padding: pad, background: '#f9ab00', color: '#1e1e1e', fontWeight: 700, fontSize: size, lineHeight: 0.9, letterSpacing: '-0.05em' }}>Dec</span>
      <span style={{ marginLeft: Math.round(size * 0.18), border: `${bw}px solid #f0f0f0`, borderRadius: 999, padding: pad, color: '#f0f0f0', fontWeight: 700, fontSize: size, lineHeight: 0.9, letterSpacing: '-0.06em' }}>2026</span>
    </div>
  );
}

/** Notched ticket stub with dashed tear line. */
export function TicketStub({
  label = 'Next up',
  headline,
  timeLabel = 'Starts at',
  time,
  sub = 'IST',
  width = 520,
  height = 170,
}: {
  label?: string;
  headline: string;
  timeLabel?: string;
  time: string;
  sub?: string;
  width?: number;
  height?: number;
}) {
  const sideW = Math.round(width * 0.28);
  const notch = Math.round(height * 0.14);
  return (
    <div style={{ position: 'relative', width, height, borderRadius: Math.round(height * 0.15), overflow: 'hidden', display: 'flex', color: '#1e1e1e', border: '3px solid #f0f0f0' }}>
      <div style={{ flex: 1, background: '#f9ab00', padding: `${Math.round(height * 0.12)}px ${Math.round(height * 0.15)}px`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0 }}>
        <span style={{ fontWeight: 600, fontSize: Math.max(12, Math.round(height * 0.08)), lineHeight: 1, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{label}</span>
        <span style={{ fontWeight: 700, fontSize: Math.round(height * 0.22), lineHeight: 1.05, letterSpacing: '-0.03em', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{headline}</span>
      </div>
      <div style={{ width: sideW, flex: 'none', background: '#f0f0f0', padding: `${Math.round(height * 0.12)}px ${Math.round(height * 0.1)}px`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 600, fontSize: Math.max(12, Math.round(height * 0.08)), lineHeight: 1, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#5f5f5f' }}>{timeLabel}</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="tabular" style={{ fontWeight: 700, fontSize: Math.round(height * 0.22), lineHeight: 0.9, letterSpacing: '-0.04em' }}>{time}</span>
          <span style={{ fontWeight: 600, fontSize: Math.max(12, Math.round(height * 0.09)), lineHeight: 1 }}>{sub}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', right: sideW - notch / 2, top: -notch / 2, width: notch, height: notch, borderRadius: '50%', background: '#1e1e1e' }} />
      <div style={{ position: 'absolute', right: sideW - notch / 2, bottom: -notch / 2, width: notch, height: notch, borderRadius: '50%', background: '#1e1e1e' }} />
      <div style={{ position: 'absolute', right: sideW - 1, top: notch, bottom: notch, borderLeft: '3px dashed #1e1e1e' }} />
    </div>
  );
}

/** Split CTA pill: action + destination badge. */
export function SplitPill({
  action,
  target,
  tone = 'dark',
  fontSize = 18,
}: {
  action: string;
  target: string;
  tone?: 'blue' | 'dark';
  fontSize?: number;
}) {
  const bg = tone === 'blue' ? '#4285f4' : '#1e1e1e';
  const badgeBg = tone === 'blue' ? '#f0f0f0' : '#f9ab00';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(fontSize * 0.65), border: '3px solid #f0f0f0', borderRadius: 999, padding: `${Math.round(fontSize * 0.22)}px ${Math.round(fontSize * 0.28)}px ${Math.round(fontSize * 0.22)}px ${Math.round(fontSize * 1.05)}px`, background: bg }}>
      <span style={{ fontSize, fontWeight: 600, lineHeight: 1, color: '#f0f0f0' }}>{action}</span>
      <span style={{ fontSize: Math.round(fontSize * 0.88), fontWeight: 600, lineHeight: 1, background: badgeBg, color: '#1e1e1e', borderRadius: 999, padding: `${Math.round(fontSize * 0.42)}px ${Math.round(fontSize * 0.78)}px` }}>{target}</span>
    </span>
  );
}

/** Arch-window photo frame echoing the Shaniwar Wada gate (border-radius: top arch). */
export function ArchPhoto({
  src,
  name,
  width,
  height,
}: {
  src: string | null;
  name: string;
  width: number;
  height: number;
}) {
  const arch = Math.round(width / 2);
  const bottom = Math.max(14, Math.round(width * 0.12));
  return (
    <div
      style={{
        width,
        height,
        flex: 'none',
        border: '3px solid #f0f0f0',
        borderRadius: `${arch}px ${arch}px ${bottom}px ${bottom}px`,
        overflow: 'hidden',
        background: '#262626',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      {src ? (
        <img src={src} alt={name} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <span className="headline" style={{ fontSize: Math.round(width * 0.32), color: '#f9ab00' }}>
          {initials(name)}
        </span>
      )}
    </div>
  );
}
