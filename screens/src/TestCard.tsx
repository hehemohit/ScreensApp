// The first thing up on a screen: a grid with pixel numbers, the size and
// shape, and on the wall the slide window, on the ring the seam and the three
// panels. One photo of it on the real screen says whether the numbers are right.
import { createContext, useContext } from 'react';
import { ringGap, ringPanels, type ScreenId, type ScreenSettings } from '@ams/stage-rules.ts';

/** What the screen around the card knows: whether AMS is answering, and the opener's one click (Claude Design, 21 Oct). */
export const TestCtx = createContext<{ online: boolean; armed: boolean; arm: () => void }>({ online: true, armed: true, arm: () => {} });

/** A short tone through the machine's speakers: the vendor hears the sound path, and the opener's click is given. */
function soundCheck(arm: () => void) {
  arm();
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.65);
    o.onended = () => void ctx.close();
  } catch { /* no audio on this machine: the card says nothing more */ }
}

const NAME: Record<ScreenId, string> = { wall: 'The LED wall', ring: 'The 360° ring', speaker: 'The speaker\'s screen', tv: 'The LED TVs', podium: 'The podium' };

export function TestCard({ screen, settings }: { screen: ScreenId; settings: ScreenSettings }) {
  const { online, armed, arm } = useContext(TestCtx);
  const { width: W, height: H, slide, seam_x } = settings;
  const step = 128;
  const label = Math.max(24, Math.round(H * 0.035));
  const big = Math.round(H * (screen === 'wall' ? 0.08 : 0.16));
  const cols = Array.from({ length: Math.floor(W / step) + 1 }, (_, i) => i * step);
  const rows = Array.from({ length: Math.floor(H / step) + 1 }, (_, i) => i * step);
  const gap = ringGap(W);
  // Readable from behind a rack: the machine's name, its size, whether AMS answers, and the sound check (Claude Design, 21 Oct).
  const u = Math.max(14, Math.round(Math.min(W, H) * 0.04));
  const card = (
    <div className="abs" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)', padding: `${u}px ${u * 2}px`, borderRadius: u, background: '#fff', color: '#1c1c1c', border: `${Math.max(2, Math.round(u * 0.12))}px solid #1c1c1c`, display: 'grid', justifyItems: 'center', gap: Math.round(u * 0.5), textAlign: 'center', maxWidth: '86%' }}>
      <span className="eyebrow" style={{ fontSize: Math.round(u * 0.55), color: '#55524b' }}>This machine is</span>
      <span className="headline" style={{ fontSize: Math.round(u * 1.8), lineHeight: 1.05 }}>{NAME[screen]}</span>
      <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: Math.round(u * 0.8) }}>{W} × {H}</span>
      <span style={{ display: 'flex', gap: Math.round(u * 0.5), flexWrap: 'wrap', justifyContent: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(u * 0.3), padding: `${Math.round(u * 0.25)}px ${Math.round(u * 0.6)}px`, borderRadius: 999, background: online ? '#e6f1e9' : '#f9e7e3', color: online ? '#1f7a3a' : '#a3372a', fontWeight: 700, fontSize: Math.round(u * 0.6) }}>
          <i style={{ width: Math.round(u * 0.35), height: Math.round(u * 0.35), borderRadius: '50%', background: 'currentColor' }} />{online ? 'Connected to AMS · PIN ok' : 'Not connected to AMS'}
        </span>
        {!armed && (
          <button type="button" onClick={() => soundCheck(arm)} style={{ padding: `${Math.round(u * 0.25)}px ${Math.round(u * 0.7)}px`, borderRadius: 999, border: 0, background: '#ff8d28', color: '#1c1c1c', fontWeight: 700, fontSize: Math.round(u * 0.6), cursor: 'pointer' }}>Play a sound check</button>
        )}
      </span>
    </div>
  );
  return (
    <>
    <svg width={W} height={H} className="abs" style={{ inset: 0 }}>
      {/* Black whatever the theme: the card is photographed on the real screen, and lines read best on black. */}
      <rect width={W} height={H} fill="#000" />
      {cols.map((x) => <line key={`c${x}`} x1={x} x2={x} y1={0} y2={H} stroke="#333" strokeWidth={2} />)}
      {rows.map((y) => <line key={`r${y}`} x1={0} x2={W} y1={y} y2={y} stroke="#333" strokeWidth={2} />)}
      {cols.filter((_, i) => i % 2 === 0).map((x) => (
        <text key={`t${x}`} x={x + 6} y={label + 4} fill="#888" fontSize={label} fontFamily="var(--font-display)">{x}</text>
      ))}
      <rect x={1} y={1} width={W - 2} height={H - 2} fill="none" stroke="#ff8d28" strokeWidth={4} />
      {screen === 'wall' && (
        <g>
          <rect x={slide.x} y={slide.y} width={slide.w} height={slide.h} fill="#116ec3" fillOpacity={0.25} stroke="#116ec3" strokeWidth={6} />
          <text x={slide.x + 24} y={slide.y + big} fill="#f6f5f1" fontSize={big * 0.6} fontWeight={700} fontFamily="var(--font-headline)">
            Slides {slide.w} × {slide.h} at ({slide.x}, {slide.y})
          </text>
        </g>
      )}
      {screen === 'ring' && (
        <g>
          {/* The seam band, drawn at both ends too: the canvas is a loop, so a band at an edge shows on the other. */}
          {[seam_x, seam_x - W, seam_x + W].map((x) => (
            <rect key={x} x={x - Math.floor(gap / 2)} y={0} width={gap} height={H} fill="#e94335" fillOpacity={0.6} />
          ))}
          {ringPanels(W, H, seam_x).flatMap((p, i) => [p.x, p.x - W].map((x) => (
            <g key={`${i}${x}`}>
              <rect x={x} y={4} width={p.w} height={H - 8} fill="none" stroke="#3cad56" strokeWidth={6} />
              <text x={x + p.w / 2} y={H / 2 + big / 3} textAnchor="middle" fill="#3cad56" fontSize={big} fontWeight={700} fontFamily="var(--font-headline)">{i + 1}</text>
            </g>
          )))}
        </g>
      )}
      {/* The corners, so a photo of the screen shows the picture fits. */}
      {([[label, label * 1.6, 'start', 1], [W - label, label * 1.6, 'end', 2], [label, H - label * 0.8, 'start', 3], [W - label, H - label * 0.8, 'end', 4]] as const).map(([x, y, a, n]) => (
        <text key={n} x={x} y={y} textAnchor={a} fill="#f6f5f1" fontSize={label * 0.8} fontWeight={600} fontFamily="var(--font-mono)">CORNER {n}</text>
      ))}
    </svg>
    {card}
    </>
  );
}
