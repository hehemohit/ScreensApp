// The LED TVs about the venue (the organiser, 17 Oct): 16:9, one link opened on
// every one of them, so a corridor or the food court reads what the ring reads
// -- what is on now, what is next, the poll, the Hidden Stops, the partners --
// on a hold of its own from the Stage screen. A TV is read from across a room
// by people walking past, so the board is two rows at most, large, with the
// rail scenery along the foot unless it is off. No band across the top (the
// organiser, 22 Oct).
import { textFloor, type ScreenSettings } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';
import { countdownText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { FourColorBar, Logo } from './parts/Logo.tsx';
import { BuildLogo } from './parts/Motion.tsx';
import { WadaLineArt } from './parts/ShaniwarWada.tsx';
import { Screensaver } from './Screensaver.tsx';
import { SplitFlap } from './parts/SplitFlap.tsx';
import { TestCard } from './TestCard.tsx';
import { ROTATE_MS, ringFace, type RingFace, type RingRow } from './ring.ts';
import { cellFor, textOn } from './plan.ts';

/** The share of a TV's height the scenery takes when it is up. */
export const TV_SCENERY = 0.2;

export function TV({ feed, settings }: { feed: Feed; settings: ScreenSettings }) {
  const now = useServerNow(feed.offset);
  const face = ringFace(feed.view, feed.board, now, 'tv');
  if (face.kind === 'test') return <TestCard screen="tv" settings={settings} />;
  if (face.kind === 'black') return <div className="abs" style={{ inset: 0, background: '#000' }} />;
  const { width: W, height: H } = settings;
  const floor = textFloor('tv', H);
  const pad = Math.round(H * 0.05);

  if (face.kind === 'announce') {
    return (
      <div className="abs" style={{ inset: 0, background: '#f2c14e', color: 'var(--ink)', display: 'grid', placeItems: 'center', padding: pad }}>
        <Fit className="headline" text={face.text} width={W - 2 * pad} height={H - 2 * pad} floor={floor} ceiling={Math.round(H * 0.16)} style={{ textAlign: 'center' }} />
      </div>
    );
  }

  const scenery = feed.view?.stage.scenery?.tv ?? true;
  const band = scenery ? Math.round(H * TV_SCENERY) : 0;
  const body = { top: pad, h: H - band - pad * 2 - (scenery ? 0 : pad) };
  const turn = Math.floor(now / ROTATE_MS);

  return (
    <>
      <div
        className="abs"
        style={{
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 52% 55% at 18% 24%, rgba(66, 133, 244, 0.13) 0%, transparent 70%), '
            + 'radial-gradient(ellipse 46% 52% at 82% 76%, rgba(52, 168, 83, 0.11) 0%, transparent 72%)',
        }}
      />
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.36, pointerEvents: 'none' }} />
      <div className="abs" style={{ left: pad, top: body.top, width: W - pad * 2, height: body.h, zIndex: 1 }}>
        <Body face={face} w={W - pad * 2} h={body.h} floor={floor} now={now} scenery={scenery} turn={turn} />
      </div>
      {scenery && (
        <div className="abs" style={{ left: pad, right: pad, bottom: Math.round(pad * 0.5), height: Math.round(band * 0.72), display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: pad, zIndex: 2 }}>
          <Logo height={Math.round(band * 0.34)} variant="compact" />
          <div style={{ flex: 1, maxWidth: Math.round(W * 0.36) }}>
            <FourColorBar height={14} gap={14} borderWidth={2} />
          </div>
          <WadaLineArt width={Math.round(W * 0.14)} opacity={0.88} />
        </div>
      )}
    </>
  );
}

function Body({ face, w, h, floor, now, scenery, turn }: { face: Exclude<RingFace, { kind: 'test' | 'black' | 'announce' }>; w: number; h: number; floor: number; now: number; scenery: boolean; turn: number }) {
  if (face.kind === 'logo') return <Screensaver W={w} H={h} now={now} logo={Math.round(h * 0.5)} burst={false} ground={false} />;
  if (face.kind === 'words') {
    return <div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center' }}><SplitFlap text={face.text} cell={cellFor(face.text.length, w, Math.round(h * 0.4))} arrive={150} /></div>;
  }
  const gap = Math.round(h * 0.06);
  const topH = Math.round((h - gap) * 0.56), bottomH = h - gap - topH;
  if (face.kind === 'countdown') {
    const left = face.target !== null ? face.target - now : 0;
    const digits = countdownText(left);
    return (
      <div className="abs" style={{ inset: 0, display: 'grid', gridTemplateRows: `${topH}px ${bottomH}px`, gap }}>
        <div style={{ display: 'grid', alignContent: 'center', gap: Math.round(floor * 0.4) }}>
          <div className="eyebrow" style={{ color: textOn(face.colour), fontSize: floor }}>{left > 0 ? 'Next session in' : 'Starting now'}</div>
          <SplitFlap text={digits} cell={cellFor(digits.length, Math.round(w * 0.7), Math.round(topH - floor * 1.6))} arrive={200} />
        </div>
        <Block row={{ label: 'NEXT', text: face.title, colour: face.colour }} w={w} h={bottomH} floor={floor} ceiling={Math.round(bottomH * 0.42)} scenery={scenery} turn={turn} />
      </div>
    );
  }
  return (
    <div className="abs" style={{ inset: 0, display: 'grid', gridTemplateRows: `${topH}px ${bottomH}px`, gap }}>
      <Block row={face.top} w={w} h={topH} floor={floor} ceiling={Math.round(topH * 0.36)} scenery={scenery} turn={turn} />
      <Block row={face.bottom} w={w} h={bottomH} floor={floor} ceiling={Math.round(bottomH * 0.42)} scenery={scenery} turn={turn} />
    </div>
  );
}

/** One row of the board: a stripe in its line's colour, the label over it, then the words as large as they fit. */
function Block({ row, w, h, floor, ceiling, scenery, turn }: { row: RingRow; w: number; h: number; floor: number; ceiling: number; scenery: boolean; turn: number }) {
  if (row.logo) return <div style={{ display: 'grid', alignItems: 'center' }}><BuildLogo height={Math.min(Math.round(h * 0.65), Math.floor(w / 8.5))} /></div>;
  // The Express with no scenery under the board: its own stretch of line, in the row.
  if (row.express && !scenery) return <div style={{ display: 'grid', alignItems: 'center' }}><FourColorBar height={16} gap={14} borderWidth={2} /></div>;
  const stripe = Math.max(10, Math.round(floor * 0.22));
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `${stripe}px 1fr`,
        gap: Math.round(floor * 0.6),
        alignItems: 'stretch',
        background: 'rgba(38, 38, 38, 0.72)',
        border: '2px solid rgba(240, 240, 240, 0.16)',
        borderRadius: 14,
        padding: `${Math.round(floor * 0.35)}px ${Math.round(floor * 0.55)}px`,
      }}
    >
      <div style={{ background: row.colour, borderRadius: stripe }} />
      <div style={{ display: 'grid', alignContent: 'center', gap: Math.round(floor * 0.25) }}>
        <div className="eyebrow" style={{ color: textOn(row.colour), fontSize: floor }}>{row.label}</div>
        {/* Keyed by its words, so a turn of the board eases the new row in rather than snapping. */}
        <Fit key={row.text} className="headline ring-in" text={row.text} width={w - stripe - floor * 2.4} height={h - Math.round(floor * 2.1)} floor={floor} ceiling={ceiling} />
      </div>
    </div>
  );
}
