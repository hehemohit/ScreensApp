// The wall, 50 x 16 ft behind the stage: the talk with the slides in their
// window, a question or a poll in that window when the stage manager puts one
// up, the countdown between sessions, and anything announced over the lot.
import { Fragment, useState, type CSSProperties } from 'react';
import { LINE_COLOURS, textFloor, wallSceneAt, type Board, type PollView, type Rect, type ScreenSettings, type ScreenView, type ShownQuestion, type Speaker, type WallScene } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';
import { countdownText, clockText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { SplitFlap } from './parts/SplitFlap.tsx';
import { Logo, logoWidth } from './parts/Logo.tsx';
import { CloudTrack } from './parts/ShaniwarWada.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';
import { PolyTalkDecor } from './parts/PolyTalkDecor.tsx';
import { ArchPhoto } from './parts/StickerElements.tsx';
import { Confetti, CountUp, TypeOn, Wipe, at, useCalm } from './parts/Motion.tsx';
import { Quote } from './parts/Shapes.tsx';
import { Depth } from './parts/Depth.tsx';
import { REVEALED, SceneReveal, useReveals } from './parts/Reveal.tsx';
import { Screensaver } from './Screensaver.tsx';
import { stagger, walkingOn } from './motion.ts';
import { WalkOn } from './WalkOn.tsx';
import { TestCard } from './TestCard.tsx';
import { Walkin, Break, Partners, Close, Ambient, Flag, Networking, Numbers } from './scenes.tsx';
import { TrainWelcomeAnimation } from './TrainWelcomeAnimation.tsx';
import { Race } from './parts/Race.tsx';
import { Slide, useFailedDecks } from './parts/Slide.tsx';
import { slidesDrawn } from './decks.ts';
import { appCapture, captureWanted, useCapture, useCaptureShare, type Signal } from './capture.ts';
import { LaptopFeed, LaptopPanel } from './parts/Laptop.tsx';
import { amsBase } from './feed.ts';
import { bars, breakNext, cellFor, countdownSlug, initials, nextAfter, photoUrl, sceneKey, talkCard, textOn, type TalkCard } from './plan.ts';
import { paLine, LANG_LABEL } from './pa.ts';

export type Geometry = { W: number; H: number; S: Rect; floor: number; pad: number };

export const geometry = (s: ScreenSettings): Geometry =>
  ({ W: s.width, H: s.height, S: s.slide, floor: textFloor('wall', s.height), pad: Math.round(s.height * 0.04) });

/**
 * Where the DevFest logo sits: the left end of the strip under the slide
 * window, like the name board at the end of a platform. The metro line runs
 * on from its right. Left, because the speaker stands mid-stage.
 */
export function brandBox(g: Geometry): Rect {
  const top = Math.max(g.S.y + g.S.h, Math.round(g.H * 0.82));
  const h = Math.min(Math.round(g.H * 0.11), Math.round((g.H - top) * 0.65));
  return { x: g.pad * 2, y: top + Math.round((g.H - top - h) / 2), w: logoWidth(h), h };
}

function Brand({ g }: { g: Geometry }) {
  const b = brandBox(g);
  return <div className="abs m-pop" style={{ left: b.x, top: b.y, zIndex: 4, ...at(250) }}><Logo height={Math.round(b.h * 0.85)} variant="compact" /></div>;
}

/** The scenes that carry the small name board. The walk-in, the opener, the logo and the close carry the logo large instead. */
const MARKED = new Set<WallScene>(['talk', 'countdown', 'break', 'sponsors', 'community', 'networking', 'numbers']);

export function Wall({ feed, settings, armed, preview, copy, demo }: { feed: Feed; settings: ScreenSettings; armed: boolean; preview: boolean; copy: boolean; demo: boolean }) {
  const now = useServerNow(feed.offset);
  // The presentation laptop's capture card, open for as long as the wall runs (22 Oct). A hook: before any return.
  const camOn = captureWanted({ screen: 'wall', copy, demo });
  const cam = useCapture(camOn, appCapture());
  useCaptureShare(camOn && cam.signal === 'live' ? cam.stream : null);
  const g = geometry(settings);
  const view = feed.view;
  const pa = paLine(view?.stage.pa, now);
  // The walk-on, for a talk with a speaker, while the stage is on its walk-on step (motion.ts walkingOn).
  const talk = view?.stage.scene === 'talk' ? talkCard(view.stage.slug, feed.board, view.stage.manual) : null;
  const sp = talk?.speakers[0] ?? null;
  const walking = view ? walkingOn(view.stage, !!sp) : false;
  const blankCapture = view?.stage.scene === 'talk' && !view.stage.slug && !view.stage.manual?.title && !view.stage.manual?.speaker;
  // In the screens app, a scene change decrypts; elsewhere, the stripes.
  const reveals = useReveals();
  const [failed, fail] = useFailedDecks();
  if (!view) return <TestCard screen="wall" settings={settings} />;
  const st = view.stage;
  // A part of the day's loop turns the wall by the clock (the event-day design); anything else is the stage's own scene.
  const ws = wallSceneAt(st, now);
  // Black, drawn: not nothing, which on a white ground is not black at all.
  if (st.blackout) return <div className="abs" style={{ inset: 0, background: '#000' }} />;
  // A new cue is a new scene: keyed, so its entrance plays again -- the next talk arrives as the first did. A loop's turn is a new scene too.
  const scene = sceneKey(st, ws);
  // Decrypted in: the opener and the placeholders (parts/Reveal.tsx), where html-in-canvas is there. Everything else wipes.
  const decrypts = reveals && REVEALED.has(ws);
  // Persistent 3D Shaniwar Wada background across scenes that share the 3D valley (so camera glides smoothly instead of remounting)
  const wadaCfg = (() => {
    const wide = g.W / g.H > 2.2;
    if (ws === 'break' && st.slug === 'lunch') {
      const wadaW = Math.round(g.W * (wide ? 0.42 : 0.50));
      const wadaH = Math.round(g.H * (wide ? 0.78 : 0.66));
      return { view: 'bird' as const, focusStyle: { left: g.W - wadaW, top: g.H - wadaH, width: wadaW, height: wadaH } };
    }
    if (ws === 'break' && st.slug?.startsWith('activity-buffer')) {
      const wadaW = Math.round(g.W * (wide ? 0.40 : 0.48));
      const wadaH = Math.round(g.H * (wide ? 0.74 : 0.62));
      return { view: 'front' as const, focusStyle: { left: g.W - wadaW, top: g.H - wadaH, width: wadaW, height: wadaH } };
    }
    if (ws === 'countdown' || ws === 'ambient' || ws === 'break') {
      const wadaW = Math.round(g.W * (wide ? 0.36 : 0.46));
      const wadaH = Math.round(g.H * (wide ? 0.68 : 0.58));
      return { view: 'high' as const, focusStyle: { left: g.W - wadaW, top: g.H - wadaH, width: wadaW, height: wadaH } };
    }
    if ((ws === 'talk' && walking) || ws === 'walkin') {
      const wadaW = Math.round(g.W * (wide ? 0.22 : 0.34));
      const wadaH = Math.round(g.H * (wide ? 0.44 : 0.36));
      return { view: 'low' as const, focusStyle: { left: g.W - wadaW, top: g.H - wadaH, width: wadaW, height: wadaH } };
    }
    return null;
  })();

  const body = (
      <Fragment key={scene}>
        {ws === 'test' && <TestCard screen="wall" settings={settings} />}
        {ws === 'talk' && walking && talk && sp && <WalkOn g={g} talk={talk} sp={sp} board={feed.board} showWada={!wadaCfg} />}
        {ws === 'talk' && !walking && <Talk g={g} view={view} board={feed.board} failed={failed} onFail={fail} now={now} cam={camOn ? cam : null} />}
        {ws === 'countdown' && <Countdown g={g} view={view} board={feed.board} now={now} showWada={!wadaCfg} />}
        {ws === 'walkin' && <Walkin g={g} board={feed.board} now={now} showWada={!wadaCfg} />}
        {ws === 'break' && <Break g={g} view={view} board={feed.board} now={now} showWada={!wadaCfg} />}
        {ws === 'sponsors' && <Partners g={g} board={feed.board} only="sponsors" />}
        {ws === 'community' && <Partners g={g} board={feed.board} only="community" />}
        {ws === 'close' && <Close g={g} />}
        {ws === 'logo' && <Screensaver W={g.W} H={g.H} now={now} logo={Math.round(g.S.h * 0.42)} train={Math.round(g.H * 0.17)} />}
        {ws === 'opener' && <Opener g={g} sound={armed && !preview} now={now} />}
        {ws === 'ambient' && <Ambient g={g} showWada={!wadaCfg} />}
        {ws === 'raffle' && st.raffle && <Race g={g} number={st.raffle.number} max={st.raffle.max} since={st.since} offset={feed.offset} />}
        {ws === 'flag' && st.flag && <Flag g={g} code={st.flag} />}
        {ws === 'networking' && <Networking g={g} board={feed.board} />}
        {ws === 'numbers' && <Numbers g={g} board={feed.board} />}
        {ws === 'welcome' && <TrainWelcomeAnimation width={g.W} height={g.H} />}
        {MARKED.has(ws) && !walking && !blankCapture && <Brand g={g} />}
      </Fragment>
  );
  return (
    <>
      {wadaCfg && (
        <>
          <div
            className="abs"
            style={{
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(ellipse 48% 55% at 18% 28%, rgba(66, 133, 244, 0.14) 0%, transparent 70%), '
                + 'radial-gradient(ellipse 45% 50% at 78% 72%, rgba(52, 168, 83, 0.12) 0%, transparent 72%), '
                + 'radial-gradient(ellipse 38% 42% at 52% 18%, rgba(249, 171, 0, 0.09) 0%, transparent 68%)',
            }}
          />
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.35, pointerEvents: 'none' }} />
          <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
            <Wada3DCanvas colors="four" view={wadaCfg.view} focusStyle={wadaCfg.focusStyle} />
          </div>
        </>
      )}
      {decrypts ? <SceneReveal scene={scene} W={g.W} H={g.H}>{body}</SceneReveal> : body}
      {/* A recorded announcement playing: the part being spoken, over a typed one (the sound desk, 23 Oct). */}
      {pa ? <PaBand key={`pa:${pa.title}:${pa.lang}`} g={g} label={pa.lang ? `${pa.title} · ${LANG_LABEL[pa.lang]}` : 'Announcement'} text={pa.text || pa.title}
          top={Math.min(g.S.y + g.S.h, Math.round(g.H * 0.74))} />
        : st.announcement && <Announcement key={st.announcement} g={g} text={st.announcement} top={g.S.y + g.S.h} />}
      {/* A scene change: the reel's four stripes cross the wall, under a second -- where it is not decrypted. The screensaver brings its own. */}
      {!decrypts && ws !== 'logo' && <Wipe key={`wipe:${scene}`} W={g.W} H={g.H} />}
      {/* From the walk-on to the talk: the stripes again. */}
      {/* Between the walk-on and the slides, the same wipe as between scenes. */}
      {ws === 'talk' && !!sp && <Wipe key={`walk:${scene}:${walking ? 'on' : 'off'}`} W={g.W} H={g.H} />}
    </>
  );
}

/* ---- the talk ---------------------------------------------------------------- */

/**
 * The stamp's perforated edge, as on the site's speaker cards -- but with
 * holes several LEDs across. The site's 6 px holes would be one or two LEDs
 * on the wall: they would alias, and shimmer on camera.
 */
export function perforated(size: number): CSSProperties {
  const r = holeRadius(size);
  const m = `radial-gradient(${r}px, #0000 98%, #000) ${-1.5 * r}px ${-1.5 * r}px / ${3 * r}px ${3 * r}px round, `
    + `linear-gradient(#000 0 0) center / calc(100% - ${Math.round(2.4 * r)}px) calc(100% - ${Math.round(2.4 * r)}px) no-repeat`;
  return { WebkitMask: m, mask: m };
}

const holeRadius = (size: number) => Math.max(8, Math.round(size * 0.025));

/**
 * How far in from a stamp's edge its words must start, top and bottom: past
 * the holes (they bite one radius in), and a little more, so nothing printed
 * on the stamp touches its perforations.
 */
export const perforationClear = (size: number) => Math.round(holeRadius(size) * 2);

function Talk({ g, view, board, failed, onFail, now, cam }: { g: Geometry; view: ScreenView; board: Board | null; failed: ReadonlySet<string>; onFail: (url: string) => void; now: number; cam: { stream: MediaStream | null; signal: Signal } | null }) {
  const calm = useCalm();
  const st = view.stage;
  const talk = talkCard(st.slug, board, st.manual);
  const colW = g.S.x - 2 * g.pad;
  const rightX = g.S.x + g.S.w + g.pad;
  const rightW = g.W - rightX - g.pad;
  const sp = talk?.speakers[0] ?? null;
  const cardPad = Math.round(g.pad * 0.45);
  const leftColW = sp ? Math.min(colW, Math.round(g.S.h * 0.38) + 2 * cardPad + 48) : colW;
  const sideTop = Math.min(g.S.y, Math.round(g.H * 0.06));
  const sideH = Math.round(g.H * 0.72);
  // Over the talk only what AMS still sends: a question hidden, or a poll gone, is nothing over it.
  const over = (st.overlay?.kind === 'question' && !view.question) || (st.overlay?.kind === 'poll' && view.poll?.id !== st.overlay.id)
    ? null : st.overlay;
  const slides = slidesDrawn(view, board, failed, amsBase());
  const blankCapture = !st.slug && !st.manual?.title && !st.manual?.speaker && !over;
  if (blankCapture) {
    const blankH = Math.round(g.H * 0.84);
    const blankW = Math.min(g.W - g.pad * 4, Math.round((blankH * 16) / 9));
    const blankX = Math.round((g.W - blankW) / 2);
    const blankY = Math.round(g.H * 0.04);
    return (
      <>
        <div
          className="abs"
          style={{
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse 42% 55% at 12% 28%, rgba(66, 133, 244, 0.12) 0%, transparent 70%), '
              + 'radial-gradient(ellipse 40% 52% at 88% 72%, rgba(52, 168, 83, 0.10) 0%, transparent 72%), '
              + 'radial-gradient(ellipse 36% 42% at 50% 14%, rgba(249, 171, 0, 0.07) 0%, transparent 68%)',
          }}
        />
        <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.3, pointerEvents: 'none' }} />
        {!calm && <PolyBirds W={g.W} H={g.H} zIndex={2} />}
        <div
          className="abs"
          style={{
            left: blankX,
            top: blankY,
            width: blankW,
            height: blankH,
            background: '#141414',
            border: '3px solid #f0f0f0',
            borderRadius: 18,
            boxShadow: '0 20px 56px rgba(0, 0, 0, 0.55)',
            overflow: 'hidden',
            zIndex: 3,
          }}
        >
          {slides
            ? <Slide url={slides.url} page={slides.page} width={blankW} height={blankH} onFail={onFail} />
            : cam ? <LaptopFeed stream={cam.stream} signal={cam.signal} floor={g.floor} /> : <LaptopPanel floor={g.floor} />}
        </div>
      </>
    );
  }
  return (
    <>
      {/* Subtle Google Four aurora wash + map grid */}
      <div
        className="abs"
        style={{
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 42% 55% at 12% 28%, rgba(66, 133, 244, 0.12) 0%, transparent 70%), '
            + 'radial-gradient(ellipse 40% 52% at 88% 72%, rgba(52, 168, 83, 0.10) 0%, transparent 72%), '
            + 'radial-gradient(ellipse 36% 42% at 50% 14%, rgba(249, 171, 0, 0.07) 0%, transparent 68%)',
        }}
      />
      <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.3, pointerEvents: 'none' }} />
      {!calm && <PolyBirds W={g.W} H={g.H} zIndex={2} />}
      <PolyTalkDecor g={g} calm={calm} />

      {/* Left column: speaker sticker card, Google Four bar, and talk title */}
      <div className="abs" style={{ left: g.pad, top: sideTop, width: leftColW, height: sideH, display: 'grid', alignContent: 'start', gap: Math.round(g.pad * 0.42), zIndex: 3 }}>
        {talk && sp && <div className="m-rise" style={at(250)}><CrewCard g={g} talk={talk} sp={sp} board={board} width={leftColW} /></div>}
        {talk && !sp && <div className="eyebrow m-pop" style={{ fontSize: g.floor, color: textOn(talk.colour), ...at(250) }}>{talk.line} LINE</div>}
        {talk && (
          <div style={{ display: 'flex', gap: 6, width: '100%', height: 5 }}>
            <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
            <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
            <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
            <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
          </div>
        )}
        {talk && <Fit className="headline" text={talk.title} width={leftColW} height={Math.round(g.floor * 2.2)} floor={Math.round(g.floor * 0.55)} ceiling={Math.round(g.floor * 1.1)} style={{ color: '#f9ab00' }} typeOn={550} />}
      </div>

      {/* Center slides window framed in crisp Off White sticker border with subtle elevation */}
      <div
        className="abs"
        style={{
          left: g.S.x,
          top: g.S.y,
          width: g.S.w,
          height: g.S.h,
          background: '#141414',
          border: '3px solid #f0f0f0',
          borderRadius: 18,
          boxShadow: '0 20px 56px rgba(0, 0, 0, 0.55)',
          overflow: 'hidden',
          zIndex: 3,
        }}
      >
        {slides
          ? <Slide url={slides.url} page={slides.page} width={g.S.w} height={g.S.h} onFail={onFail} />
          : cam ? <LaptopFeed stream={cam.stream} signal={cam.signal} floor={g.floor} /> : <LaptopPanel floor={g.floor} />}
      </div>

      {/* Right of the window: now / next; a poll takes the column while it is up. */}
      <div className="abs" style={{ left: rightX, top: sideTop, width: rightW, height: sideH, display: 'grid', alignContent: 'start', gap: Math.round(g.pad * 0.6), zIndex: 3 }}>
        {over?.kind === 'poll' && view.poll?.id === over.id ? (
          <div style={{ position: 'relative', height: g.S.h, borderRadius: Math.round(g.pad * 0.9), overflow: 'hidden', boxShadow: `inset 0 0 0 ${Math.max(3, Math.round(g.floor * 0.08))}px var(--ink)` }}>
            <PollPanel key={view.poll.id} poll={view.poll} w={rightW} h={g.S.h} floor={g.floor} compact />
          </div>
        ) : (
          <NowNext g={g} talk={talk} board={board} now={now} width={rightW} />
        )}
      </div>

      <CloudTrack g={g} board={board} slug={talk?.slug ?? null} />
    </>
  );
}

/** Speaker sticker card with Shaniwar Wada arch photo frame & track pill. */
function CrewCard({ g, talk, sp, board, width }: { g: Geometry; talk: TalkCard; sp: Speaker; board: Board | null; width: number }) {
  const cardPad = Math.round(g.pad * 0.45);
  const photo = Math.min(width - 2 * cardPad, Math.round(g.S.h * 0.36));
  const cardW = width;
  const src = board ? photoUrl(board, sp.photo, photo) : null;
  const when = talk.start ? ` · ${clockText(talk.start)}` : '';
  const pillBg = talk.line === 'CLOUD' || talk.line === 'KEYNOTE' ? '#4285f4' : talk.line === 'AI' ? '#f9ab00' : '#34a853';
  return (
    <div className="sticker-card" style={{ width: cardW, padding: cardPad, display: 'grid', gap: Math.round(cardPad * 0.6), justifyItems: 'center' }}>
      <span style={{ justifySelf: 'start', border: '2px solid #f0f0f0', borderRadius: 999, padding: '3px 10px', fontSize: Math.round(g.floor * 0.56), fontWeight: 600, background: pillBg, color: '#1e1e1e', whiteSpace: 'nowrap' }}>
        {talk.line}{when}
      </span>
      <ArchPhoto src={src} name={sp.name} width={photo} height={Math.round(photo * 1.1)} />
      <div style={{ width: '100%', display: 'grid', gap: 4 }}>
        <Fit className="headline" text={talk.speakers.map((p) => p.name).join(', ')} width={cardW - cardPad * 2} height={Math.round(g.floor * 1.4)} floor={Math.round(g.floor * 0.6)} ceiling={Math.round(g.floor * 1.05)} />
        {(sp.role || sp.company) && (
          <div style={{ fontSize: Math.round(g.floor * 0.58), lineHeight: 1.25, color: '#b8b8b8' }}>
            {[sp.role, sp.company].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
}

/** Now and next, under Ask the speaker: dark sticker board with colored left indicator stripes. */
function NowNext({ g, talk, board, now, width }: { g: Geometry; talk: TalkCard | null; board: Board | null; now: number; width: number }) {
  const next = nextAfter(talk?.slug ?? null, board, now);
  const cardPad = Math.round(g.pad * 0.65);
  const row = (k: string, colour: string, when: string, what?: string) => (
    <div style={{ display: 'grid', gridTemplateColumns: '4px 1fr', gap: Math.round(g.floor * 0.45), alignItems: 'stretch' }}>
      <div style={{ background: colour, borderRadius: 4 }} />
      <div style={{ display: 'grid', gap: Math.round(g.floor * 0.2) }}>
        <div className="eyebrow tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: Math.round(g.floor * 0.62), color: colour }}><span>{k}</span><span style={{ color: '#ffb15e' }}>{when}</span></div>
        {what && <Fit className="headline" text={what} width={width - 2 * cardPad - 16} height={Math.round(g.floor * 2.6)} floor={Math.round(g.floor * 0.5)} ceiling={Math.round(g.floor * 0.85)} />}
      </div>
    </div>
  );
  return (
    <div className="sticker-card m-rise" style={{ padding: cardPad, display: 'grid', gap: Math.round(g.pad * 0.5), ...at(550) }}>
      {row('Now', '#34a853', talk?.start ? clockText(talk.start) : '', talk?.title)}
      {next && <div style={{ borderTop: '1px solid #3a3a3a', paddingTop: Math.round(g.pad * 0.45) }}>{row('Next', '#f9ab00', clockText(next.start_at), next.title)}</div>}
    </div>
  );
}

/** A question from the hall, on a card in the right column: as written, and who asked. Dark, so it reads as the hall's. */
function QuestionCard({ q, w, h, floor, dark }: { q: ShownQuestion; w: number; h: number; floor: number; dark?: boolean }) {
  const pad = Math.round(Math.min(h, w) * 0.07);
  const who = q.anonymous ? 'Asked without a name' : [q.name, q.organisation].filter(Boolean).join(', ');
  return (
    <div className="m-rise" style={{ position: 'absolute', inset: 0, background: dark ? 'var(--dark)' : 'var(--card)', color: dark ? 'var(--on-dark)' : 'var(--ink)', borderRadius: dark ? Math.round(pad * 0.9) : 0, padding: pad, display: 'grid', gridTemplateRows: 'auto 1fr auto', gap: Math.round(pad / 2) }}>
      {/* Set in the DevFest quote marks: the opening one leads the label, the closing one answers it at the foot. */}
      <div className="m-pop" style={{ display: 'flex', alignItems: 'center', gap: Math.round(floor * 0.5), justifySelf: 'start', ...at(200) }}>
        <Quote side="open" height={Math.round(floor * 1.3)} />
        <span className="eyebrow" style={{ fontSize: floor, color: 'var(--orange-text)' }}>From the hall</span>
      </div>
      {/* Typed on, the reel's search bar: all of it is up within about a second and a half. */}
      <Fit className="headline" text={q.body} width={w - 2 * pad} height={h - 2 * pad - floor * 3.4} floor={floor} ceiling={Math.round(h * 0.11)} typeOn={300} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: floor }}>
        <span className="m-fade" style={{ fontSize: floor, color: dark ? 'rgba(246, 245, 241, 0.65)' : 'var(--ink-2)', ...at(1500) }}>{who}</span>
        <span className="m-pop" style={at(1500)}><Quote side="close" height={Math.round(floor * 1.3)} /></span>
      </div>
    </div>
  );
}

/** A poll in the slide window: the question, and under each answer a bar that grows as the hall votes. */
function PollPanel({ poll, w, h, floor, compact }: { poll: PollView; w: number; h: number; floor: number; compact?: boolean }) {
  const pad = Math.round(h * 0.06);
  const { pct, leaders } = bars(poll.totals);
  const shown = poll.state === 'shown';
  const rowH = Math.round((h - 2 * pad - floor * 4.2) / poll.options.length);
  const bar = Math.max(12, Math.round(rowH * 0.22));
  // The count runs up to each new vote rather than jumping to it.
  const n = <CountUp value={poll.votes} ms={500} format={(v) => `${v.toLocaleString('en-IN')} vote${v === 1 ? '' : 's'}`} />;
  // In the right column, the design's short head: "Poll · 612 votes".
  const head = compact ? <>Poll · {n}</>
    : poll.state === 'open' ? <>Vote on your DevFest page. {n} so far.</>
    : shown ? <>The hall has voted. {n}.</> : <>Voting has closed. {n}.</>;
  return (
    <div className="m-rise" style={{ position: 'absolute', inset: 0, background: 'var(--card)', color: 'var(--ink)', padding: pad, display: 'grid', gridTemplateRows: 'auto auto 1fr', gap: Math.round(pad / 2) }}>
      <div className="eyebrow tabular" style={{ fontSize: floor, color: 'var(--orange-text)' }}>{head}</div>
      <Fit className="headline m-slam" text={poll.question} width={w - 2 * pad} height={Math.round(floor * 2.4)} floor={floor} ceiling={Math.round(floor * 1.4)} style={at(200)} />
      <div style={{ display: 'grid', alignContent: 'start' }}>
        {poll.options.map((o, i) => {
          const lit = shown && leaders.includes(i);
          const fill = lit ? 'var(--orange)' : LINE_COLOURS[i % LINE_COLOURS.length];
          return (
            // The answers come up one by one; on the result, the winner pops again.
            <div key={lit ? `${i}:won` : i} className={lit ? 'm-pop' : 'm-rise'} style={{ height: rowH, display: 'grid', alignContent: 'center', gap: Math.round(bar * 0.6), opacity: shown && !lit ? 0.45 : 1, ...at(lit ? 0 : stagger(i, 350)) }}>
              <div className="headline tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: floor, fontSize: compact ? floor : Math.max(floor, Math.round(rowH * 0.32)) }}>
                <span>{o}</span><span><CountUp value={pct[i]} ms={600} format={(v) => `${v}%`} /></span>
              </div>
              <div style={{ height: bar, borderRadius: bar, background: 'var(--track)', overflow: 'hidden' }}>
                {/* The bar's growth is the one motion here, and it answers a vote. */}
                <div style={{ height: '100%', width: `${pct[i]}%`, background: fill, borderRadius: bar, transition: 'width 600ms cubic-bezier(0.23, 1, 0.32, 1)' }} />
              </div>
            </div>
          );
        })}
      </div>
      {/* The result is the hall's moment: confetti, once -- if anybody voted. */}
      {shown && leaders.length > 0 && <Confetti w={w} h={h} x={w / 2} y={h * 0.9} seed={poll.id} n={160} delay={150} />}
    </div>
  );
}

/* ---- between sessions ------------------------------------------------------------ */

function Countdown({ g, view, board, now, showWada = true }: { g: Geometry; view: ScreenView; board: Board | null; now: number; showWada?: boolean }) {
  const st = view.stage;
  const target = st.target ? Date.parse(st.target) : null;
  const left = target !== null ? target - now : 0;
  // The session it counts to: the cue's own, or -- a part of the day, with no session -- what starts at the part's time (the final review, 18 Oct).
  const slug = countdownSlug(st, board, now);
  const talk = slug ? talkCard(slug, board, null) : null;
  const splitTracks = slug === 'sayed-imran';
  const digits = countdownText(left);
  const wide = g.W / g.H > 2.2;
  const wadaW = Math.round(g.W * (wide ? 0.36 : 0.46));
  const wadaH = Math.round(g.H * (wide ? 0.68 : 0.58));
  const wadaX = g.W - wadaW;
  const leftW = splitTracks
    ? Math.min(Math.round(g.W * (wide ? 0.56 : 0.58)), Math.max(320, g.W - wadaW * 0.66 - g.pad * 3))
    : Math.min(Math.round(g.W * (wide ? 0.48 : 0.5)), Math.max(280, g.W - wadaW * 0.62 - g.pad * 3));
  const contentH = g.S.y + g.S.h;
  const cell = cellFor(digits.length, leftW, Math.round(g.H * 0.24));
  const pillFont = Math.max(11, Math.min(Math.round(g.floor * 0.8), Math.round(leftW * 0.032)));
  return (
    <>
      {showWada && (
        <>
          <div
            className="abs"
            style={{
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(ellipse 48% 55% at 18% 28%, rgba(66, 133, 244, 0.14) 0%, transparent 70%), '
                + 'radial-gradient(ellipse 45% 50% at 78% 72%, rgba(52, 168, 83, 0.12) 0%, transparent 72%), '
                + 'radial-gradient(ellipse 38% 42% at 52% 18%, rgba(249, 171, 0, 0.09) 0%, transparent 68%)',
            }}
          />
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.35, pointerEvents: 'none' }} />

          {/* Elevated, closer 3D Shaniwar Wada perspective matching Ambient */}
          <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
            <Wada3DCanvas
              colors="four"
              view="high"
              focusStyle={{ left: wadaX, top: g.H - wadaH, width: wadaW, height: wadaH }}
            />
          </div>
        </>
      )}

      <PolyBirds W={g.W} H={g.H} />

      <div
        className="abs"
        style={{
          left: g.pad,
          top: '48%',
          width: leftW + g.pad * 3,
          height: Math.round(g.H * 0.72),
          transform: 'translateY(-50%)',
          background: 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(30, 30, 30, 0.88) 0%, rgba(30, 30, 30, 0.44) 58%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Left-aligned Countdown Hero */}
      <div
        className="abs"
        style={{
          left: g.pad * 2.2,
          top: 0,
          width: leftW,
          height: contentH,
          display: 'grid',
          alignContent: 'center',
          justifyItems: 'start',
          gap: Math.round(g.pad * 0.55),
          zIndex: 4,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(g.pad * 0.35), flexWrap: 'wrap' }}>
          {splitTracks && (
            <span
              style={{
                border: '2px solid #f0f0f0',
                borderRadius: 999,
                padding: '5px 14px',
                fontSize: pillFont,
                fontWeight: 700,
                background: '#4285f4',
                color: '#f0f0f0',
                letterSpacing: '0.04em',
              }}
            >
              POST-KEYNOTE · TRACK SPLIT
            </span>
          )}
          <span
            style={{
              border: '2px solid #f0f0f0',
              borderRadius: 999,
              padding: '5px 14px',
              fontSize: pillFont,
              fontWeight: 700,
              background: left > 0 ? '#f9ab00' : '#34a853',
              color: '#1e1e1e',
              letterSpacing: '0.04em',
            }}
          >
            <TypeOn text={left > 0 ? 'NEXT SESSION IN' : 'STARTING NOW'} start={250} />
          </span>
          {!splitTracks && talk && (
            <span
              style={{
                border: '2px solid #f0f0f0',
                borderRadius: 999,
                padding: '5px 14px',
                fontSize: pillFont,
                fontWeight: 600,
                background: '#262626',
                color: '#f0f0f0',
              }}
            >
              {talk.line}
            </span>
          )}
        </div>

        {splitTracks ? (
          <>
            <Fit
              className="headline m-slam"
              text="Lets split Tracks"
              width={leftW}
              height={Math.round(g.H * 0.16)}
              floor={g.floor}
              ceiling={Math.round(g.H * 0.13)}
              style={{ color: '#f0f0f0', ...at(300) }}
            />

            {/* Slim Google Four accent bar */}
            <div style={{ display: 'flex', gap: 8, width: Math.min(leftW * 0.65, 340), height: 6 }}>
              <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
            </div>

            <div className="m-rise" style={{ width: leftW, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: Math.round(g.pad * 0.6), ...at(550) }}>
              {talk && (
                <div className="sticker-card" style={{ padding: `${Math.round(g.pad * 0.55)}px ${Math.round(g.pad * 0.7)}px`, display: 'grid', gap: Math.round(g.pad * 0.35), alignContent: 'start' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '3px 10px', fontSize: Math.round(pillFont * 0.85), fontWeight: 700, background: '#34a853', color: '#1e1e1e' }}>
                      MAIN TRACK
                    </span>
                    {talk.start && (
                      <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: Math.round(g.floor * 0.9), color: '#f9ab00' }}>
                        {clockText(talk.start)}
                      </span>
                    )}
                  </div>
                  <Fit className="headline" text={talk.title} width={Math.max(120, Math.round(leftW * 0.46) - Math.round(g.pad * 1.4))} height={Math.round(g.floor * 2.2)} floor={g.floor} ceiling={Math.round(g.floor * 1.15)} style={{ color: '#f0f0f0' }} />
                  {talk.speakers.length > 0 && (
                    <div style={{ fontSize: Math.round(g.floor * 0.85), color: '#b8b8b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {talk.speakers.map((p) => p.name).join(' & ')}
                    </div>
                  )}
                </div>
              )}

              <div className="sticker-card" style={{ padding: `${Math.round(g.pad * 0.55)}px ${Math.round(g.pad * 0.7)}px`, display: 'grid', gap: Math.round(g.pad * 0.35), alignContent: 'start' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '3px 10px', fontSize: Math.round(pillFont * 0.85), fontWeight: 700, background: '#f9ab00', color: '#1e1e1e' }}>
                    WORKSHOP
                  </span>
                  <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: Math.round(g.floor * 0.9), color: '#8ab4f8' }}>
                    {talk?.start ? clockText(talk.start) : '10:50'}
                  </span>
                </div>
                <Fit className="headline" text="Head to the Workshop hall" width={Math.max(120, Math.round(leftW * 0.46) - Math.round(g.pad * 1.4))} height={Math.round(g.floor * 2.2)} floor={g.floor} ceiling={Math.round(g.floor * 1.15)} style={{ color: '#f0f0f0' }} />
                <div style={{ fontSize: Math.round(g.floor * 0.85), color: '#b8b8b8' }}>
                  Hands-on Workshop Track · Resumes {talk?.start ? clockText(talk.start) : '10:50'}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="m-pop" style={at(400)}>
              <SplitFlap text={digits} cell={cell} arrive={450} style={{ fontVariantNumeric: 'tabular-nums' }} />
            </div>

            {/* Slim Google Four accent bar */}
            <div style={{ display: 'flex', gap: 8, width: Math.min(leftW * 0.65, 340), height: 6 }}>
              <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
              <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
            </div>

            {talk && (
              <div
                className="sticker-card m-rise"
                style={{
                  width: leftW,
                  padding: `${Math.round(g.pad * 0.5)}px ${Math.round(g.pad * 0.75)}px`,
                  display: 'grid',
                  gridTemplateColumns: '6px 1fr auto',
                  alignItems: 'center',
                  gap: Math.round(g.pad * 0.55),
                  ...at(650),
                }}
              >
                <div style={{ width: 6, height: '100%', minHeight: Math.round(g.floor * 2.1), borderRadius: 6, background: talk.colour }} />
                <div style={{ display: 'grid', gap: 2, minWidth: 0, overflow: 'hidden' }}>
                  <Fit className="headline" text={talk.title} width={Math.max(140, leftW - Math.round(g.pad * 5.2))} height={Math.round(g.floor * 2.5)} floor={Math.round(g.floor * 0.72)} ceiling={Math.round(g.floor * 1.25)} style={{ color: '#f0f0f0' }} />
                  {talk.speakers.length > 0 && (
                    <div style={{ fontSize: Math.round(g.floor * 0.88), color: '#b8b8b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {talk.speakers.map((p) => p.name).join(' & ')}
                    </div>
                  )}
                </div>
                {talk.start && (
                  <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: Math.round(g.floor * 1.0), color: '#f9ab00' }}>
                    {clockText(talk.start)}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 4 }}>
        <CloudTrack g={g} board={board} slug={slug} />
      </div>
    </>
  );
}

const OPENER = import.meta.env.VITE_OPENER_URL || '/media/opener.mp4';

/**
 * The one pre-rendered piece, made at the wall's exact size. It plays once and
 * holds its last frame. With no file yet, or one that will not load, the
 * logo screensaver stands in for it.
 */
function Opener({ g, sound, now }: { g: Geometry; sound: boolean; now: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Screensaver W={g.W} H={g.H} now={now} logo={Math.round(g.S.h * 0.42)} train={Math.round(g.H * 0.17)} />;
  return (
    <video className="abs" src={OPENER} autoPlay playsInline muted={!sound} onError={() => setFailed(true)}
      style={{ inset: 0, width: g.W, height: g.H, objectFit: 'cover', background: 'var(--dark)' }} />
  );
}

/* ---- over everything ------------------------------------------------------------- */

/**
 * The stage manager's line (Claude Design, 21 Oct): a yellow band over the
 * rail along the foot, the slide window clear above it. `top` is where the
 * band starts; on the wall, the foot of the slide window.
 */
/**
 * A recorded announcement's words (the sound desk, 23 Oct): the title and the
 * language on a line of their own above, the words below with the band's whole
 * width -- a part runs to 400 characters, a typed announcement to 140 -- so
 * they are measured at the width they are drawn and never run off the wall.
 * The band stands taller than a typed one's, over the foot of the slide window.
 */
export function PaBand({ g, label, text, top }: { g: { W: number; H: number; floor: number; pad: number }; label: string; text: string; top: number }) {
  const h = g.H - top;
  const eyebrow = Math.round(g.floor * 0.8), gap = Math.round(g.pad * 0.35);
  const room = Math.max(g.floor, Math.round(h - g.pad * 2 - eyebrow * 1.3 - gap));
  return (
    <div className="abs m-grow" style={{ left: 0, right: 0, top, height: h, boxSizing: 'border-box', background: '#f2c14e', color: '#1c1c1c', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap, padding: `${g.pad}px ${g.pad * 2}px` }}>
      <span className="eyebrow" style={{ fontSize: eyebrow, lineHeight: 1.3, color: '#5a3410', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <Fit className="headline m-slam" text={text} width={g.W - g.pad * 4} height={room} floor={Math.round(g.floor * 0.8)} ceiling={Math.round(h * 0.4)} style={at(260)} />
    </div>
  );
}

export function Announcement({ g, text, top, label = 'Announcement' }: { g: { W: number; H: number; floor: number; pad: number }; text: string; top?: number; label?: string }) {
  const y = top ?? Math.round(g.H * 0.8);
  const h = g.H - y;
  return (
    <div className="abs m-grow" style={{ left: 0, right: 0, top: y, height: h, background: '#f2c14e', color: '#1c1c1c', display: 'flex', alignItems: 'center', gap: g.pad, padding: `0 ${g.pad * 2}px` }}>
      <span className="eyebrow" style={{ fontSize: Math.round(g.floor * 0.8), color: '#5a3410', flex: 'none' }}>{label}</span>
      <Fit className="headline m-slam" text={text} width={g.W - g.pad * 6 - g.floor * 7} height={Math.round(h * 0.8)} floor={g.floor} ceiling={Math.round(h * 0.55)} style={at(260)} />
    </div>
  );
}
