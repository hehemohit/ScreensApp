// Shaniwar Wada hero landmark & CCD Pune track strip (06 · Shaniwar Wada-html/Wada.dc.html).
import type { Board } from '@ams/stage-rules.ts';
import { sessionsOf } from '../plan.ts';
import { CloudMark, FOUR_COLORS, logoWidth } from './Logo.tsx';
import type { Geometry } from '../Wall.tsx';

/** Shaniwar Wada line art: Off White stroke, Blue 500 gate, Yellow 600 flag, anchored low. */
export function WadaLineArt({ width, opacity = 1 }: { width: number; opacity?: number }) {
  return (
    <img
      src="/ccd/wada-line.png"
      alt="Shaniwar Wada"
      style={{ display: 'block', width, height: 'auto', opacity, pointerEvents: 'none' }}
    />
  );
}

/** 3D Shaniwar Wada render in a rounded sticker frame over the faint grid floor. */
export function Wada3DHero({
  width,
  height,
  variant = 'fourcolor',
}: {
  width: number;
  height: number;
  variant?: 'fourcolor' | 'classic';
}) {
  const src = variant === 'classic' ? '/ccd/wada-3d-classic.jpg' : '/ccd/wada-3d-fourcolor.jpg';
  return (
    <div style={{ width, height, borderRadius: 28, border: '3px solid #f0f0f0', overflow: 'hidden', background: '#1e1e1e' }}>
      <img
        src={src}
        alt="3D Shaniwar Wada with Blue Cloud"
        style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 60%' }}
      />
    </div>
  );
}

/**
 * Bottom progress strip for the Wall: replaces the Gandhinagar metro line
 * with the four-color Google Cloud track and the Blue Cloud mark at the active talk.
 */
export function CloudTrack({ g, board, slug }: { g: Geometry; board: Board | null; slug: string | null }) {
  const top = Math.max(g.S.y + g.S.h, Math.round(g.H * 0.82));
  const h = g.H - top;
  const logoH = Math.min(Math.round(g.H * 0.11), Math.round(h * 0.65));
  const logoW = logoWidth(Math.round(logoH * 0.85), 'compact');
  const x0 = g.pad * 2 + logoW + Math.round(g.pad * 1.1);
  const w = g.W - x0 - g.pad * 2;
  const talks = (board ? sessionsOf(board) : []).filter((s) => s.session_type === 'talk');
  const idx = slug ? talks.findIndex((s) => s.slug === slug) : -1;
  const pct = talks.length > 1 && idx >= 0 ? idx / (talks.length - 1) : 0;

  if (w < 200) return null;
  const barH = Math.max(10, Math.round(h * 0.08));
  const cy = top + Math.round(h / 2);

  return (
    <div className="abs" style={{ left: x0, top: cy - Math.round(barH / 2), width: w, height: barH, display: 'flex', alignItems: 'center', gap: 10 }}>
      {FOUR_COLORS.map((c, i) => {
        const active = idx === -1 || i / 3 <= pct + 0.15;
        return (
          <div
            key={c}
            style={{
              flex: 1,
              height: barH,
              borderRadius: 999,
              background: active ? c : '#262626',
              border: `2px solid ${active ? '#f0f0f0' : c}`,
              transition: 'background 400ms ease, border-color 400ms ease',
            }}
          />
        );
      })}
      <div
        className="abs"
        style={{
          left: `clamp(${Math.round(h * 0.35)}px, ${Math.round(pct * 100)}%, calc(100% - ${Math.round(h * 0.35)}px))`,
          top: '50%',
          transform: 'translate(-50%, -50%)',
          transition: 'left 600ms cubic-bezier(.2,.7,.2,1)',
        }}
      >
        <CloudMark height={Math.round(h * 0.42)} stroke="#f0f0f0" strokeWidth={3.5} />
      </div>
    </div>
  );
}
