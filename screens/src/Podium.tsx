// The podium, portrait, facing the hall (CCD Pune 2026):
// Google Four aurora wash, map grid, live 3D Shaniwar Wada diorama at the foot,
// and speaker/logo lockup.
import { textFloor, type ScreenSettings } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';
import { countdownText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { FourColorBar, Logo } from './parts/Logo.tsx';
import { DatePills } from './parts/StickerElements.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { TestCard } from './TestCard.tsx';
import { podiumFace } from './podium.ts';

export function Podium({ feed, settings }: { feed: Feed; settings: ScreenSettings }) {
  const now = useServerNow(feed.offset);
  const face = podiumFace(feed.view, feed.board, now);
  const { width: W, height: H } = settings;
  const floor = textFloor('podium', H);
  const pad = Math.round(W * 0.08);
  const wadaH = Math.round(H * 0.28);

  if (face.kind === 'test') return <TestCard screen="podium" settings={settings} />;
  if (face.kind === 'black') return <div className="abs" style={{ inset: 0, background: '#000' }} />;

  const backdrop = (
    <>
      <div
        className="abs"
        style={{
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 72% 45% at 25% 20%, rgba(66, 133, 244, 0.15) 0%, transparent 70%), '
            + 'radial-gradient(ellipse 68% 44% at 75% 75%, rgba(52, 168, 83, 0.13) 0%, transparent 72%), '
            + 'radial-gradient(ellipse 56% 36% at 50% 45%, rgba(249, 171, 0, 0.08) 0%, transparent 68%)',
        }}
      />
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.36, pointerEvents: 'none' }} />
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
        <Wada3DCanvas
          colors="four"
          view="front"
          focusStyle={{ left: 0, top: H - wadaH, width: W, height: wadaH }}
        />
      </div>
      <div
        className="abs"
        style={{
          left: 0,
          right: 0,
          top: '40%',
          height: Math.round(H * 0.56),
          transform: 'translateY(-50%)',
          background: 'radial-gradient(ellipse 62% 55% at 50% 50%, rgba(30, 30, 30, 0.85) 0%, rgba(30, 30, 30, 0.38) 60%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />
    </>
  );

  if (face.kind === 'speaker') {
    return (
      <div className="abs" style={{ inset: 0, background: '#1e1e1e', overflow: 'hidden' }}>
        {backdrop}
        <div
          className="abs"
          style={{
            left: pad,
            right: pad,
            top: pad,
            bottom: Math.round(wadaH * 0.82),
            display: 'grid',
            gridTemplateRows: 'auto 1fr auto auto auto 1fr',
            justifyItems: 'start',
            gap: Math.round(pad * 0.45),
            zIndex: 3,
          }}
        >
          <Logo height={Math.round(H * 0.04)} variant="compact" />
          <span />
          <span
            style={{
              border: '2px solid #f0f0f0',
              borderRadius: 999,
              padding: '8px 18px',
              fontSize: Math.round(floor * 0.8),
              fontWeight: 700,
              background: '#f9ab00',
              color: '#1e1e1e',
            }}
          >
            NOW ON STAGE
          </span>
          <Fit className="headline" text={face.name || face.title} width={W - pad * 2} height={Math.round(H * 0.25)} floor={floor} ceiling={Math.round(W * 0.17)} />
          <div style={{ width: Math.round(W * 0.48), display: 'grid', gap: Math.round(pad * 0.35) }}>
            <FourColorBar height={8} gap={8} borderWidth={1.5} />
            {face.name && face.title && (
              <Fit text={face.title} width={W - pad * 2} height={Math.round(H * 0.14)} floor={floor} ceiling={Math.round(W * 0.07)} style={{ color: '#d4d4d4' }} />
            )}
          </div>
          <span />
        </div>
      </div>
    );
  }

  return (
    <div className="abs" style={{ inset: 0, background: '#1e1e1e', overflow: 'hidden' }}>
      {backdrop}
      <div
        className="abs"
        style={{
          left: pad,
          right: pad,
          top: pad,
          bottom: Math.round(wadaH * 0.82),
          display: 'grid',
          gridTemplateRows: '1fr auto auto auto 1fr',
          alignContent: 'center',
          justifyItems: 'center',
          gap: Math.round(pad * 0.65),
          zIndex: 3,
        }}
      >
        <span />
        <Logo height={Math.round(W * 0.4)} variant="stacked" />
        <DatePills size={Math.round(W * 0.08)} />
        {face.until !== null && face.digits ? (
          <span className="headline tabular" style={{ fontSize: Math.max(floor, Math.round(W * 0.15)), lineHeight: 1, color: '#f9ab00' }}>
            {countdownText(face.until - now)}
          </span>
        ) : face.line ? (
          <span className="eyebrow" style={{ fontSize: floor, color: '#8ab4f8' }}>{face.line}</span>
        ) : <span />}
        <span />
      </div>
    </div>
  );
}
