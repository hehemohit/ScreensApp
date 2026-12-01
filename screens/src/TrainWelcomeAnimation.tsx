// Cloud Community Day 2026 · Pune Welcome Screen (/welcome)
// Combines the transparent 3D Shaniwar Wada diorama, plump low-poly birds,
// subtle map grid, and Google Four CCD Pune sticker lockups.
import { useEffect, useState, type CSSProperties } from 'react';
import { Logo, logoWidth } from './parts/Logo.tsx';
import { CalendarCard, SplitPill } from './parts/StickerElements.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';
import { useCalm } from './parts/Motion.tsx';

const GRID = 'rgba(240, 240, 240, 0.05)';

export function TrainWelcomeAnimation({ width: propW, height: propH }: { width?: number; height?: number }) {
  const calm = useCalm();
  const [size, setSize] = useState({ w: propW ?? 3840, h: propH ?? 1152 });

  useEffect(() => {
    if (propW && propH) { setSize({ w: propW, h: propH }); return; }
    const update = () => setSize({ w: window.innerWidth || 3840, h: window.innerHeight || 1152 });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [propW, propH]);

  const W = size.w;
  const H = size.h;
  const wide = W / H > 2.2;
  const pad = Math.round(H * 0.065);
  const ring = Math.round(H * 1.3);

  // Position 3D Shaniwar Wada cleanly in the bottom-right corner without collapsing height
  const wadaW = Math.round(W * (wide ? 0.24 : 0.36));
  const wadaH = Math.round(H * (wide ? 0.48 : 0.4));
  const wadaX = W - wadaW;

  const logoH = Math.max(48, Math.min(Math.round(H * 0.17), Math.floor((W * 0.56) / 8.5)));
  const lw = Math.min(W * 0.6, logoWidth(logoH, 'horizontal'));

  return (
    <div
      className="screen"
      style={{
        position: 'relative',
        width: W,
        height: H,
        backgroundColor: '#1e1e1e',
        color: '#f0f0f0',
        overflow: 'hidden',
      }}
    >
      {/* Subtle map grid & orbital ring */}
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.45, pointerEvents: 'none' }} />
      <div
        className="ss-ring"
        style={{
          ['--grid' as string]: GRID,
          width: ring,
          height: ring,
          left: W * 0.35 - ring / 2,
          top: H / 2 - ring / 2,
        } as CSSProperties}
      />

      {/* Full-bleed transparent 3D Shaniwar Wada diorama in the bottom-right */}
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
        <Wada3DCanvas
          colors="four"
          view="low"
          dropIn
          focusStyle={{ left: wadaX, top: H - wadaH, width: wadaW, height: wadaH }}
        />
      </div>

      {/* Plump low-poly 2D birds gliding across the upper sky */}
      {!calm && <PolyBirds W={W} H={H} />}

      {/* Soft dark radial halo behind hero text (pure gradient, no backdrop-filter ghosting) */}
      <div
        className="abs"
        style={{
          left: Math.round(pad * 0.6),
          top: '48%',
          width: Math.round(Math.max(lw * 1.25, W * 0.58)),
          height: Math.round(H * 0.78),
          transform: 'translateY(-50%)',
          background: 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(30, 30, 30, 0.88) 0%, rgba(30, 30, 30, 0.45) 58%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Left-aligned CCD Pune Welcome Hero */}
      <div
        className="abs"
        style={{
          left: Math.round(pad * 1.35),
          top: 0,
          bottom: 0,
          width: Math.min(Math.round(W * 0.62), Math.round(H * 1.35)),
          display: 'grid',
          alignContent: 'center',
          justifyItems: 'start',
          gap: Math.round(pad * 0.42),
          zIndex: 4,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(pad * 0.28), flexWrap: 'wrap' }}>
          <span
            style={{
              border: '2px solid #f0f0f0',
              borderRadius: 999,
              padding: `${Math.round(H * 0.008)}px ${Math.round(H * 0.024)}px`,
              fontSize: Math.max(13, Math.round(H * 0.022)),
              fontWeight: 700,
              background: '#f9ab00',
              color: '#1e1e1e',
              letterSpacing: '0.02em',
            }}
          >
            WELCOME TO
          </span>
          <span
            style={{
              border: '2px solid #f0f0f0',
              borderRadius: 999,
              padding: `${Math.round(H * 0.008)}px ${Math.round(H * 0.024)}px`,
              fontSize: Math.max(13, Math.round(H * 0.022)),
              fontWeight: 600,
              background: '#262626',
              color: '#f0f0f0',
            }}
          >
            GDG Cloud Pune
          </span>
        </div>

        <Logo height={logoH} variant="horizontal" />

        <div
          className="headline"
          style={{
            fontSize: Math.max(24, Math.min(Math.round(H * (wide ? 0.088 : 0.07)), Math.round(W * 0.048))),
            lineHeight: 1.06,
            color: '#f0f0f0',
            marginTop: Math.round(pad * 0.08),
          }}
        >
          One day of Google Cloud &amp; AI, in <span style={{ color: '#f9ab00' }}>Pune.</span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: Math.round(pad * 0.5),
            marginTop: Math.round(pad * 0.18),
            flexWrap: 'wrap',
          }}
        >
          <CalendarCard width={Math.max(88, Math.round(H * 0.145))} month="DEC" day="06" weekday="Sunday" />
          <div style={{ display: 'grid', gap: Math.round(pad * 0.22), justifyItems: 'start' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: Math.max(12, Math.round(H * 0.02)),
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#34a853',
                fontWeight: 600,
              }}
            >
              09:00 AM ONWARDS · IN PERSON
            </span>
            <span style={{ fontSize: Math.max(20, Math.round(H * 0.038)), fontWeight: 700, color: '#f0f0f0' }}>
              The Orchid Hotel, Balewadi
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(pad * 0.25), flexWrap: 'wrap' }}>
              <SplitPill action="Follow" target="@gdgcloudpune" tone="blue" fontSize={Math.max(14, Math.round(H * 0.024))} />
              <SplitPill action="Web" target="ccd.gdgcloudpune.in" tone="dark" fontSize={Math.max(14, Math.round(H * 0.024))} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
