// The ring: three identical panels, each the same departure board, so every
// side of the screen reads the same thing. A panel that runs past the
// canvas's right edge is drawn twice: the canvas is a loop.
//
// Under the boards, unless the stage manager switches it off, the rail
// scenery runs the whole way round: the wires on their masts and the track,
// with the DevFest Express lapping it on its turn. With the scenery off the
// Express still has its turn, in the bottom row, on a stretch of the same line.
import { ringPanels, textFloor, type ScreenSettings } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';
import { countdownText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { FourColorBar, Logo } from './parts/Logo.tsx';
import { BuildLogo } from './parts/Motion.tsx';
import { Screensaver } from './Screensaver.tsx';
import { SplitFlap } from './parts/SplitFlap.tsx';
import { TestCard } from './TestCard.tsx';
import { ROTATE_MS, ringFace, type RingFace, type RingRow } from './ring.ts';
import { cellFor, textOn } from './plan.ts';
import { BAND_COLOUR, bandFor, type BandTone } from './band.ts';
import { wallSceneAt } from '@ams/stage-rules.ts';

/** The share of the ring's height the scenery takes when it is up. */
export const RING_SCENERY = 0.26;

/** Where a panel's rows go: the whole height, or what the scenery leaves above it. */
export function ringRows(H: number, scenery: boolean) {
  const area = scenery ? Math.round(H * (1 - RING_SCENERY)) : H;
  const pad = Math.round(area * 0.08);
  return { area, pad, rowH: Math.floor((area - pad * 3) / 2) };
}

export function Ring({ feed, settings }: { feed: Feed; settings: ScreenSettings }) {
  const now = useServerNow(feed.offset);
  const face = ringFace(feed.view, feed.board, now);
  if (face.kind === 'test') return <TestCard screen="ring" settings={settings} />;
  if (face.kind === 'black') return <div className="abs" style={{ inset: 0, background: '#000' }} />;
  const { width: W, height: H, seam_x } = settings;
  const floor = textFloor('ring', H);
  // An announcement fills the ring, scenery and all: it is the one thing to read.
  const scenery = (feed.view?.stage.scenery?.ring ?? true) && face.kind !== 'announce';
  // The part of the day, for the colour bar at the start of each panel (Claude Design, 21 Oct).
  const tone: BandTone = (feed.view && bandFor(feed.view.stage, wallSceneAt(feed.view.stage, now), feed.board, now)?.tone) || 'stage';
  const barH = Math.max(12, Math.round(H * 0.04));

  return (
    <>
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.35, pointerEvents: 'none' }} />
      {ringPanels(W, H, seam_x).flatMap((p, i) => [p.x, p.x - W].filter((x) => x < W && x + p.w > 0).map((x) => (
        <div key={`${i}:${x}`} className="abs" style={{ left: x, top: 0, width: p.w, height: H, overflow: 'hidden', zIndex: 1 }}>
          <Panel face={face} w={p.w} h={H} floor={floor} now={now} scenery={scenery} tone={tone} />
        </div>
      )))}
      {scenery && (
        <div className="abs" style={{ left: Math.round(H * 0.1), right: Math.round(H * 0.1), bottom: Math.round(H * 0.06), display: 'flex', alignItems: 'center', gap: Math.round(H * 0.12), zIndex: 2 }}>
          <Logo height={Math.round(H * 0.12)} variant="compact" />
          <div style={{ flex: 1 }}>
            <FourColorBar height={barH} gap={Math.round(barH * 1.4)} borderWidth={2} />
          </div>
        </div>
      )}
    </>
  );
}

const KICKER: Record<BandTone, string> = { morning: 'Morning', stage: 'On stage', break: 'Break', shared: 'Raffle', close: 'Thank you' };

function KickerBlock({ label, colour }: { label: string; colour?: string }) {
  const parts = label.trim().split(/\s+/);
  const color = colour ? textOn(colour) : 'var(--ink)';

  // If label has time or multi-word structure like "NEXT 16:15", "HIDDEN STOPS", "THANK YOU"
  if (parts.length >= 2) {
    const isTime = /^\d{1,2}:\d{2}$/.test(parts[parts.length - 1]);
    const topWord = parts.slice(0, parts.length - 1).join(' ');
    const bottomWord = parts[parts.length - 1];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4px' }}>
        <div
          className="eyebrow"
          style={{
            fontSize: '26px',
            fontWeight: 700,
            color,
            lineHeight: 1.15,
            letterSpacing: '0.12em',
            whiteSpace: 'nowrap',
          }}
        >
          {topWord}
        </div>
        <div
          className="eyebrow tabular"
          style={{
            fontSize: isTime ? '30px' : '26px',
            fontWeight: 700,
            color,
            lineHeight: 1.15,
            letterSpacing: isTime ? '0.04em' : '0.12em',
            whiteSpace: 'nowrap',
          }}
        >
          {bottomWord}
        </div>
      </div>
    );
  }

  // Single word: "NOW", "BOARDING", "POLL", "LEADERS"
  // Standardized with the exact same font as NEXT (clean, unboxed text)
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <div
        className="eyebrow"
        style={{
          fontSize: '28px',
          fontWeight: 700,
          color,
          lineHeight: 1.15,
          letterSpacing: '0.12em',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </div>
    </div>
  );
}

/**
 * Stacked Text Layout with Harmonized Kicker Block (Line 1: Headline, Line 2: Forward Text)
 */
function OneLine({
  tone, kicker, kickerColour, big, more, w, area, pad, floor, digits,
}: {
  tone: BandTone; kicker: string; kickerColour?: string; big: string; more: string;
  w: number; area: number; pad: number; floor: number; digits?: string;
}) {
  const barW = Math.max(12, Math.round(area * 0.04));
  const innerW = w - barW;
  const kickW = Math.max(190, Math.min(250, Math.round(innerW * 0.17)));
  const contentW = innerW - kickW - pad * 3;

  // Calibrated headline font size (38px - 46px, full width available)
  const bigSize = Math.max(38, Math.min(46, Math.round((contentW * 0.8) / Math.max(16, big.length * 0.65))));
  // Calibrated forward subtitle font size (28px - 32px, full width available)
  const moreSize = Math.max(28, Math.min(32, Math.round(bigSize * 0.72)));

  return (
    <div className="abs" style={{ left: 0, top: 0, width: w, height: area, display: 'flex', alignItems: 'center' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: barW, background: BAND_COLOUR[tone].bg }} />
      <div
        style={{
          marginLeft: barW + pad,
          marginRight: pad,
          width: contentW + kickW + pad,
          display: 'grid',
          gridTemplateColumns: `${kickW}px 1fr`,
          alignItems: 'center',
          gap: pad,
        }}
      >
        {/* Harmonized Kicker Block */}
        <KickerBlock label={kicker} colour={kickerColour || (tone === 'close' ? '#a84a00' : BAND_COLOUR[tone].bg)} />

        {/* Stacked Content Block (Headline on Top, Forward Text Below) */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px', minWidth: 0, overflow: 'hidden' }}>
          {digits ? (
            <SplitFlap text={digits} cell={cellFor(digits.length, Math.round(contentW * 0.38), Math.round(area * 0.36))} arrive={200} />
          ) : (
            <span
              key={big}
              className="headline ring-in"
              style={{
                fontSize: bigSize,
                lineHeight: 1.15,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                color: 'var(--ink)',
              }}
            >
              {big}
            </span>
          )}

          {more && (
            <span
              key={more}
              className="ring-in"
              style={{
                fontSize: moreSize,
                lineHeight: 1.25,
                fontWeight: 600,
                color: 'var(--ink-2)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {more}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Panel({ face, w, h, floor, now, scenery, tone }: { face: Exclude<RingFace, { kind: 'test' | 'black' }>; w: number; h: number; floor: number; now: number; scenery: boolean; tone: BandTone }) {
  const { area, pad } = ringRows(h, scenery);

  if (face.kind === 'announce') {
    return (
      <div className="abs" style={{ inset: 0, background: 'var(--orange)', color: 'var(--ink)', display: 'grid', placeItems: 'center', padding: `0 ${pad}px` }}>
        <Fit className="headline" text={face.text} width={w - 2 * pad} height={h - 2 * pad} floor={floor} ceiling={Math.round(h * 0.4)} style={{ textAlign: 'center' }} />
      </div>
    );
  }
  // The logo screensaver, turning with the wall's; no confetti on a band four feet tall, and no ground of its own over the track.
  if (face.kind === 'logo') {
    return <div className="abs" style={{ left: 0, top: 0, width: w, height: area }}><Screensaver W={w} H={area} now={now} logo={Math.round(area * 0.56)} burst={false} ground={!scenery} train={scenery ? 0 : Math.round(area * 0.18)} /></div>;
  }
  // The close, as one line like every other (Claude Design, 21 Oct).
  if (face.kind === 'words' && face.text === 'THANK YOU') {
    return <OneLine tone="close" kicker="THANK YOU" big="Thank you" more="feedback on your DevFest page · two minutes" w={w} area={area} pad={pad} floor={floor} />;
  }
  if (face.kind === 'words') {
    const cell = cellFor(face.text.length, w - 2 * pad, Math.round(area * 0.5));
    return <div className="abs" style={{ left: 0, top: 0, width: w, height: area, display: 'grid', placeItems: 'center' }}><SplitFlap text={face.text} cell={cell} arrive={150} /></div>;
  }
  if (face.kind === 'countdown') {
    const left = face.target !== null ? face.target - now : 0;
    const mins = Math.max(0, Math.round(left / 60_000));
    const at = face.target !== null ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(face.target)) : '';
    const subtitle = [face.title, at && `at ${at}`].filter(Boolean).join(' ') + (left > 0 ? ` · ${mins} min` : '');
    return <OneLine tone={tone} kicker={left > 0 ? 'BOARDING' : 'BOARDING NOW'} kickerColour={face.colour} big={left > 0 ? `${mins} min` : 'Now'} more={subtitle} w={w} area={area} pad={pad} floor={floor} />;
  }
  // The board's two rows become one line: the first large, the second after it.
  if (face.top.logo) return <div className="abs" style={{ left: pad, top: 0, height: area, display: 'grid', alignItems: 'center' }}><BuildLogo height={Math.round(area * 0.6)} /></div>;

  const more = face.bottom.express || face.bottom.logo ? '' : face.bottom.text;
  return <OneLine tone={tone} kicker={face.top.label} kickerColour={face.top.colour} big={face.top.text} more={more} w={w} area={area} pad={pad} floor={floor} />;
}
