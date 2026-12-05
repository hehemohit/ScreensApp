// Speaker walk-on for the Wall (CCD Pune 2026):
// Shaniwar Wada arch sticker card, 3D Shaniwar Wada diorama, plump 2D birds,
// and CloudTrack progress strip.
import type { CSSProperties } from 'react';
import type { Board, Speaker } from '@ams/stage-rules.ts';
import { clockText } from './clock.ts';
import { Fit } from './Fit.tsx';
import { TypeOn, at, useCalm } from './parts/Motion.tsx';
import { Logo } from './parts/Logo.tsx';
import { ArchPhoto } from './parts/StickerElements.tsx';
import { CloudTrack } from './parts/ShaniwarWada.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';
import { photoUrl, type TalkCard } from './plan.ts';
import type { Geometry } from './Wall.tsx';

const GRID = 'rgba(240, 240, 240, 0.05)';

export function WalkOn({ g, talk, sp, board, showWada = true }: { g: Geometry; talk: TalkCard; sp: Speaker; board: Board | null; showWada?: boolean }) {
  const calm = useCalm();
  const wide = g.W / g.H > 2.2;
  const ring = Math.round(g.H * 1.28);

  // 3D Shaniwar Wada in the bottom-right corner
  const wadaW = Math.round(g.W * (wide ? 0.22 : 0.34));
  const wadaH = Math.round(g.H * (wide ? 0.44 : 0.36));
  const wadaX = g.W - wadaW;

  // Speaker arch card on the left, above the CloudTrack strip
  const room = g.S.y + g.S.h;
  const cardPad = Math.round(g.pad * 0.65);
  const photo = Math.min(Math.round(room * 0.56), Math.round(g.W * 0.2));
  const cardW = photo + 2 * cardPad;
  const left = g.pad * 2.5;
  const top = Math.max(g.pad, Math.round((room - (photo * 1.12 + cardPad * 3 + g.floor * 2.4)) / 2));

  const textX = left + cardW + g.pad * 2;
  // Keep text clear of the right-side Wada fort on narrow screens
  const textRightLimit = wide ? g.W - wadaW * 0.65 : g.W - g.pad * 2.5;
  const textW = Math.max(240, textRightLimit - textX);

  const src = board ? photoUrl(board, sp.photo, photo) : null;
  const names = talk.speakers.map((p) => p.name).join(' & ');
  const who = [sp.role, sp.company].filter(Boolean).join(' · ');
  const pillBg = talk.line === 'CLOUD' || talk.line === 'KEYNOTE' ? '#4285f4' : talk.line === 'AI' ? '#f9ab00' : '#34a853';
  const isPanel = talk.speakers.length > 1;
  const panelCount = talk.speakers.length;
  const panelGap = Math.round(g.pad * 0.75);
  const panelZoneW = Math.min(g.W - g.pad * 4, Math.round(g.W * (wide ? 0.76 : 0.9)));
  const panelCardPad = Math.round(g.pad * 0.45);
  const panelPhotoW = Math.min(
    Math.floor((panelZoneW - panelGap * (panelCount - 1)) / panelCount) - panelCardPad * 2,
    Math.round(room * 0.38),
  );
  const panelCardW = panelPhotoW + panelCardPad * 2;

  return (
    <div className="abs" style={{ inset: 0, background: showWada ? '#1e1e1e' : 'transparent', color: '#f0f0f0', overflow: 'hidden' }}>
      {showWada && (
        <>
          {/* Subtle Google Four aurora wash */}
          <div
            className="abs"
            style={{
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(ellipse 46% 52% at 18% 25%, rgba(66, 133, 244, 0.13) 0%, transparent 70%), '
                + 'radial-gradient(ellipse 44% 50% at 80% 72%, rgba(52, 168, 83, 0.11) 0%, transparent 72%), '
                + 'radial-gradient(ellipse 38% 42% at 52% 18%, rgba(249, 171, 0, 0.08) 0%, transparent 68%)',
            }}
          />
          {/* Subtle map grid & orbital ring */}
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.36, pointerEvents: 'none' }} />
        </>
      )}
      <div
        className="ss-ring"
        style={{
          ['--grid' as string]: GRID,
          width: ring,
          height: ring,
          left: g.W * 0.38 - ring / 2,
          top: g.H / 2 - ring / 2,
        } as CSSProperties}
      />

      {/* Live transparent 3D Shaniwar Wada diorama in the bottom-right */}
      {showWada && (
        <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
          <Wada3DCanvas
            colors="four"
            view="low"
            dropIn
            focusStyle={{ left: wadaX, top: g.H - wadaH, width: wadaW, height: wadaH }}
          />
        </div>
      )}

      {/* Plump 2D birds gliding across the upper sky */}
      {!calm && <PolyBirds W={g.W} H={g.H} />}

      {/* Pure radial dark halo behind speaker card & headline (no backdrop-filter ghosting) */}
      <div
        className="abs"
        style={{
          left: isPanel ? Math.round((g.W - panelZoneW) / 2) - g.pad : left - g.pad,
          top: '46%',
          width: isPanel ? panelZoneW + g.pad * 2 : Math.round(textX - left + textW + g.pad * 2),
          height: Math.round(g.H * 0.78),
          transform: 'translateY(-50%)',
          background: 'radial-gradient(ellipse 56% 54% at 46% 50%, rgba(30, 30, 30, 0.88) 0%, rgba(30, 30, 30, 0.46) 58%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {isPanel ? (
        <div
          className="abs"
          style={{
            left: g.pad * 2,
            right: g.pad * 2,
            top: g.pad * 0.6,
            height: room - g.pad * 0.6,
            display: 'grid',
            alignContent: 'center',
            justifyItems: 'center',
            gap: Math.round(g.pad * 0.55),
            zIndex: 4,
          }}
        >
          {/* Top-centered Panel Header */}
          <div style={{ display: 'grid', justifyItems: 'center', gap: Math.round(g.pad * 0.35), maxWidth: Math.round(g.W * 0.82) }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: Math.round(g.pad * 0.35), flexWrap: 'wrap' }}>
              <span
                style={{
                  border: '2px solid #f0f0f0',
                  borderRadius: 999,
                  padding: '4px 14px',
                  fontSize: Math.round(g.floor * 0.72),
                  fontWeight: 700,
                  background: pillBg,
                  color: '#1e1e1e',
                }}
              >
                {talk.line}{talk.start ? ` · ${clockText(talk.start)}` : ''}
              </span>
              <span
                style={{
                  border: '2px solid #f0f0f0',
                  borderRadius: 999,
                  padding: '4px 14px',
                  fontSize: Math.round(g.floor * 0.72),
                  fontWeight: 600,
                  background: '#262626',
                  color: '#f0f0f0',
                }}
              >
                Cloud Community Day Pune
              </span>
            </div>

            <Fit
              className="headline m-slam"
              text={talk.title}
              width={Math.round(g.W * 0.78)}
              height={Math.round(g.H * 0.14)}
              floor={g.floor}
              ceiling={Math.round(g.H * 0.1)}
              style={{ color: '#f9ab00', textAlign: 'center', ...at(220) }}
            />

            <div className="m-rise" style={{ display: 'flex', gap: 8, width: Math.min(g.W * 0.28, 320), height: 5, ...at(320) }}>
              <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
            </div>
          </div>

          {/* 4 Panelist Cards with Photos & Names Below */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'stretch', gap: panelGap, flexWrap: 'nowrap' }}>
            {talk.speakers.map((p, idx) => {
              const pSrc = board ? photoUrl(board, p.photo, panelPhotoW) : null;
              return (
                <div
                  key={p.name}
                  className="sticker-card m-rise"
                  style={{
                    width: panelCardW,
                    padding: panelCardPad,
                    display: 'grid',
                    gap: Math.round(panelCardPad * 0.55),
                    justifyItems: 'center',
                    alignContent: 'start',
                    ...at(380 + idx * 90),
                  }}
                >
                  <ArchPhoto src={pSrc} name={p.name} width={panelPhotoW} height={Math.round(panelPhotoW * 1.05)} />
                  <Fit
                    className="headline"
                    text={p.name}
                    width={panelPhotoW}
                    height={Math.round(g.floor * 1.4)}
                    floor={Math.round(g.floor * 0.72)}
                    ceiling={Math.round(g.floor * 1.05)}
                    style={{ color: '#f0f0f0', textAlign: 'center' }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Speaker Sticker Card with Shaniwar Wada Arch Photo */}
          <div
            className="abs sticker-card m-rise"
            style={{
              left,
              top,
              width: cardW,
              padding: cardPad,
              display: 'grid',
              gap: Math.round(cardPad * 0.65),
              justifyItems: 'center',
              zIndex: 4,
              ...at(220),
            }}
          >
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  border: '2px solid #f0f0f0',
                  borderRadius: 999,
                  padding: '4px 12px',
                  fontSize: Math.round(g.floor * 0.72),
                  fontWeight: 700,
                  background: pillBg,
                  color: '#1e1e1e',
                }}
              >
                {talk.line}
              </span>
              {talk.start && (
                <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontSize: Math.round(g.floor * 0.78), fontWeight: 600, color: '#f9ab00' }}>
                  {clockText(talk.start)}
                </span>
              )}
            </div>

            <ArchPhoto src={src} name={sp.name} width={photo} height={Math.round(photo * 1.12)} />

            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: Math.round(g.floor * 0.72),
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#c8c8c8',
                textAlign: 'center',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                width: '100%',
              }}
            >
              {sp.company || sp.role || 'CCD Pune 2026'}
            </div>
          </div>

          {/* Right Column: Now on Stage + Speaker Name + Talk Title */}
          <div
            className="abs"
            style={{
              left: textX,
              top: 0,
              height: room,
              width: textW,
              display: 'grid',
              alignContent: 'center',
              justifyItems: 'start',
              gap: Math.round(g.pad * 0.45),
              zIndex: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(g.pad * 0.4), flexWrap: 'wrap' }}>
              <span
                style={{
                  border: '2px solid #f0f0f0',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontSize: Math.round(g.floor * 0.74),
                  fontWeight: 700,
                  background: '#f9ab00',
                  color: '#1e1e1e',
                  letterSpacing: '0.04em',
                }}
              >
                <TypeOn text="NOW ON STAGE" start={350} />
              </span>
              <span
                style={{
                  border: '2px solid #f0f0f0',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontSize: Math.round(g.floor * 0.74),
                  fontWeight: 600,
                  background: '#262626',
                  color: '#f0f0f0',
                }}
              >
                Cloud Community Day Pune
              </span>
            </div>

            <Fit
              className="headline m-slam"
              text={names}
              width={textW}
              height={Math.round(g.H * 0.24)}
              floor={g.floor}
              ceiling={Math.round(g.H * 0.14)}
              lineHeight={1.04}
              style={{ color: '#f0f0f0', ...at(650) }}
            />

            {who && (
              <div className="m-fade" style={{ fontSize: Math.round(g.floor * 1.25), color: '#b8b8b8', fontWeight: 500, ...at(950) }}>
                {who}
              </div>
            )}

            {/* Slim Google Four accent bar */}
            <div className="m-rise" style={{ display: 'flex', gap: 8, width: Math.min(textW * 0.55, 320), height: 6, ...at(1050) }}>
              <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
            </div>

            <Fit
              className="headline m-rise"
              text={talk.title}
              width={textW}
              height={Math.round(g.floor * 3.2)}
              floor={g.floor}
              ceiling={Math.round(g.floor * 1.55)}
              style={{ color: '#f9ab00', marginTop: Math.round(g.pad * 0.08), ...at(1150) }}
            />
          </div>
        </>
      )}

      {/* Compact CCD Pune badge on the bottom-left + CloudTrack progress strip */}
      <div className="abs m-pop" style={{ left: g.pad * 2, top: g.S.y + g.S.h + Math.round((g.H - (g.S.y + g.S.h)) * 0.14), zIndex: 5, ...at(250) }}>
        <Logo height={Math.round((g.H - (g.S.y + g.S.h)) * 0.6)} variant="compact" />
      </div>
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 4 }}>
        <CloudTrack g={g} board={board} slug={talk.slug} />
      </div>
    </div>
  );
}
