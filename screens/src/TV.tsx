// The LED TVs about the venue (the organiser, 17 Oct): 16:9, one link opened on
// every one of them, so a corridor or the food court reads what the ring reads
// -- what is on now, what is next, the poll, the Hidden Stops, the partners --
// on a hold of its own from the Stage screen. A TV is read from across a room
// by people walking past, so the board is two rows at most, large, with the
// rail scenery along the foot unless it is off. No band across the top (the
// organiser, 22 Oct).
import { textFloor, tvModeAt, wallSceneAt, type ScreenSettings } from '@ams/stage-rules.ts';
import { amsBase, type Feed } from './feed.ts';
import { countdownText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { FourColorBar, Logo } from './parts/Logo.tsx';
import { BuildLogo, Wipe, useCalm } from './parts/Motion.tsx';
import { cycleOf } from './motion.ts';
import { WadaLineArt } from './parts/ShaniwarWada.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';
import { Screensaver } from './Screensaver.tsx';
import { SplitFlap } from './parts/SplitFlap.tsx';
import { Slide, useFailedDecks } from './parts/Slide.tsx';
import { LaptopFeed, LaptopPanel } from './parts/Laptop.tsx';
import { appCapture, captureWanted, useCapture, useRemoteCapture } from './capture.ts';
import { slidesDrawn } from './decks.ts';
import { walkingOn } from './motion.ts';
import { TestCard } from './TestCard.tsx';
import { ROTATE_MS, ringFace, type RingFace, type RingRow } from './ring.ts';
import { cellFor, talkCard, textOn } from './plan.ts';

/** The share of a TV's height the scenery takes when it is up. */
export const TV_SCENERY = 0.2;

export function TV({ feed, settings, copy = false, demo = false }: { feed: Feed; settings: ScreenSettings; copy?: boolean; demo?: boolean }) {
  const now = useServerNow(feed.offset);
  const camOn = captureWanted({ screen: 'tv', copy, demo });
  const remoteCam = useRemoteCapture(camOn);
  const localCam = useCapture(camOn && remoteCam.signal !== 'live', appCapture());
  const cam = remoteCam.signal === 'live' && remoteCam.stream ? remoteCam : localCam;
  const [failed, fail] = useFailedDecks();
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

  const calm = useCalm();
  const scenery = feed.view?.stage.scenery?.tv ?? true;
  const band = scenery ? Math.round(H * TV_SCENERY) : 0;
  const body = { top: pad, h: H - band - pad * 2 - (scenery ? 0 : pad) };
  const turn = Math.floor(now / ROTATE_MS);

  const view = feed.view;
  const st = view?.stage;
  const ws = st ? wallSceneAt(st, now) : null;
  const talk = st && ws === 'talk' ? talkCard(st.slug, feed.board, st.manual) : null;
  const walking = st ? walkingOn(st, !!(talk?.speakers[0])) : false;
  const showSlides = !!view && !!st && tvModeAt(st, now) === 'auto' && ws === 'talk' && !walking;
  const slides = showSlides ? slidesDrawn(view, feed.board, failed, amsBase()) : null;
  const frameH = body.h;
  const frameW = Math.min(W - pad * 2, Math.round((frameH * 16) / 9));
  const wadaView = face.kind === 'countdown' ? 'high' : face.kind === 'logo' ? 'front' : 'low';

  return (
    <>
      <div
        className="abs"
        style={{
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 52% 55% at 18% 24%, rgba(66, 133, 244, 0.14) 0%, transparent 70%), '
            + 'radial-gradient(ellipse 46% 52% at 82% 76%, rgba(52, 168, 83, 0.12) 0%, transparent 72%), '
            + 'radial-gradient(ellipse 38% 42% at 50% 18%, rgba(249, 171, 0, 0.08) 0%, transparent 68%)',
        }}
      />
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.36, pointerEvents: 'none' }} />
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
        <Wada3DCanvas
          colors="four"
          view={showSlides ? 'scenery' : wadaView}
          focusStyle={showSlides
            ? { left: 0, top: 0, width: W, height: H }
            : { left: Math.round(W * 0.56), top: Math.round(H * 0.34), width: Math.round(W * 0.44), height: Math.round(H * 0.66) }}
        />
      </div>
      {!calm && face.kind !== 'logo' && <PolyBirds W={W} H={H} zIndex={2} />}
      {!showSlides && (
        <div
          className="abs"
          style={{
            left: 0,
            top: 0,
            width: Math.round(W * 0.72),
            height: H,
            pointerEvents: 'none',
            zIndex: 2,
            background: 'radial-gradient(ellipse 68% 64% at 34% 46%, rgba(26, 26, 26, 0.82) 0%, rgba(26, 26, 26, 0.4) 58%, rgba(26, 26, 26, 0) 100%)',
          }}
        />
      )}
      <div className="abs" style={{ left: pad, top: body.top, width: W - pad * 2, height: body.h, zIndex: 3 }}>
        {showSlides ? (
          <div
            style={{
              position: 'relative',
              width: frameW,
              height: frameH,
              margin: '0 auto',
              background: '#141414',
              border: '3px solid #f0f0f0',
              borderRadius: 18,
              boxShadow: '0 20px 56px rgba(0, 0, 0, 0.55)',
              overflow: 'hidden',
            }}
          >
            {slides
              ? <Slide url={slides.url} page={slides.page} width={frameW} height={frameH} onFail={fail} />
              : camOn ? <LaptopFeed stream={cam.stream} signal={cam.signal} floor={floor} /> : <LaptopPanel floor={floor} />}
          </div>
        ) : (
          <Body face={face} w={W - pad * 2} h={body.h} floor={floor} now={now} scenery={scenery} turn={turn} />
        )}
      </div>
      {scenery && (
        <div className="abs" style={{ left: pad, right: pad, bottom: Math.round(pad * 0.5), height: Math.round(band * 0.72), display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: pad, zIndex: 4 }}>
          <Logo height={Math.round(band * 0.34)} variant="compact" />
          <div style={{ flex: 1, maxWidth: Math.round(W * 0.36) }}>
            <FourColorBar height={14} gap={14} borderWidth={2} />
          </div>
          <WadaLineArt width={Math.round(W * 0.14)} opacity={0.88} />
        </div>
      )}
      {!calm && face.kind === 'logo' && (
        <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 10 }}>
          <Wipe key={`tv-logo:${cycleOf(now)}`} W={W} H={H} />
        </div>
      )}
    </>
  );
}

function Body({ face, w, h, floor, now, scenery, turn }: { face: Exclude<RingFace, { kind: 'test' | 'black' | 'announce' }>; w: number; h: number; floor: number; now: number; scenery: boolean; turn: number }) {
  if (face.kind === 'logo') return <Screensaver W={w} H={h} now={now} logo={Math.round(h * 0.5)} burst={false} ground={false} wipe={false} />;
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
        background: 'rgba(26, 26, 26, 0.84)',
        border: '2px solid rgba(240, 240, 240, 0.22)',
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
