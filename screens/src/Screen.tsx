// One screen: its size from AMS, its feed, and what to draw. The page is
// exactly the screen's pixels, one to one; the vendor's input is set to that.
import { useEffect, useState, type ReactNode } from 'react';
import { slideWindow, type ScreenId, type ScreenSettings } from '@ams/stage-rules.ts';
import { amsBase, keepPin, previewFrom, sendClicker, slideKey, storedPin, useFeed } from './feed.ts';
import { deckUrl } from './decks.ts';
import { loadDeck } from './deckRender.ts';
import { isDemo, useDemoFeed } from './demo.ts';
import { useArmed } from './sound.ts';
import { isCalm } from './motion.ts';
import { CalmContext } from './parts/Motion.tsx';
import { Wall } from './Wall.tsx';
import { Speaker } from './Speaker.tsx';
import { TV } from './TV.tsx';
import { Podium } from './Podium.tsx';
import { TestCtx } from './TestCard.tsx';

const NAME: Record<ScreenId, string> = { wall: 'The LED wall', ring: 'The LED wall', speaker: 'The speaker’s screen', tv: 'The LED TVs', podium: 'The podium' };

const DEFAULTS: Record<ScreenId, ScreenSettings> = {
  wall: { id: 'wall', width: 3840, height: 1200, aspect: '16:9', seam_x: 0, slide: slideWindow(3840, 1200), slide_set: false, last_seen: null },
  ring: { id: 'ring', width: 4352, height: 512, aspect: '16:9', seam_x: 0, slide: slideWindow(4352, 512), slide_set: false, last_seen: null },
  speaker: { id: 'speaker', width: 1920, height: 1080, aspect: '16:9', seam_x: 0, slide: slideWindow(1920, 1080), slide_set: false, last_seen: null },
  tv: { id: 'tv', width: 1920, height: 1080, aspect: '16:9', seam_x: 0, slide: slideWindow(1920, 1080), slide_set: false, last_seen: null },
  podium: { id: 'podium', width: 1080, height: 1920, aspect: '16:9', seam_x: 0, slide: slideWindow(1080, 1920), slide_set: false, last_seen: null },
};

export function Screen({ screen }: { screen: ScreenId }) {
  // The Stage screen's own small copy comes with a pass; every other screen with the screens' PIN (19 Oct).
  const pass = previewFrom(location.hash);
  const [pin, setPin] = useState(storedPin);
  const params = new URLSearchParams(location.search);
  // The console's own small copy: never plays sound, never asks for a click.
  const preview = params.has('preview');
  // The demo loop (?demo=1): every scene in turn on sample content, and AMS not asked at all.
  const demo = isDemo(location.search);
  // Nothing to ask AMS with yet: the page asks for the PIN first.
  const live = useFeed(screen, { pin, preview: pass }, demo || (!pass && !pin));
  const looped = useDemoFeed(demo);
  const feed = demo ? looped : live;
  const [armed, arm] = useArmed(screen === 'wall' && !preview);
  const settings = feed.view?.screens[screen] ?? DEFAULTS[screen];
  // When AMS was last heard, for the preview's tag: "Lost AMS 2 min · still drawing".
  const [lostAt, setLostAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { setLostAt((l) => (feed.online ? null : l ?? Date.now())); }, [feed.online]);
  useEffect(() => { if (lostAt === null) return; const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, [lostAt]);
  // Calm: fades for every move, for a vendor machine that stutters (?calm=1) or one set to reduce motion.
  const calm = isCalm(location.search, matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { if (calm) document.documentElement.dataset.calm = ''; }, [calm]);
  // A preview marks where the screen ends: a grid around it, wherever the window is bigger than the screen (the organiser, 23 Oct).
  useEffect(() => { if (preview) document.documentElement.dataset.preview = ''; }, [preview]);
  /*
   * The speaker's clicker: its receiver types Page Down and Page Up into the
   * machine that holds it -- the speaker monitor's, or any screen in the
   * screens app -- and the click goes to AMS, which moves every screen (the
   * event-day design, Part 3).
   */
  useEffect(() => {
    if (demo || !(screen === 'speaker' || amsBase())) return;
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      const dir = slideKey(e.key, e.repeat);
      if (!dir) return;
      e.preventDefault();
      // A bounced button: one click a quarter of a second, as AMS takes them.
      if (Date.now() - last < 250) return;
      last = Date.now();
      sendClicker(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, demo]);
  // Today's decks fetched and kept as soon as the board names them, so a slide is there before it is wanted, and when the internet is not.
  const decks = feed.board?.decks;
  useEffect(() => {
    if (!decks || (screen !== 'wall' && screen !== 'speaker' && screen !== 'tv')) return;
    for (const [slug, d] of Object.entries(decks)) if ('pages' in d) void loadDeck(deckUrl(slug, d.v, amsBase())).catch(() => {});
  }, [decks, screen]);

  // The PIN first: none on this machine yet, or AMS says it is not the screens' PIN.
  if (!demo && !pass && (!pin || feed.refused === 'pin')) {
    return amsBase() && pin
      ? <Notice settings={settings} kicker={`${NAME[screen]} · /${screen}`} title="That is not the screens’ PIN.">Open the app’s setup and type the current one; the stage manager has it.</Notice>
      : <PinPrompt settings={settings} screen={screen} wrong={!!pin} last={pin} onPin={(p) => { keepPin(p); setPin(p); }} />;
  }
  if (feed.refused === 'no-pin') {
    return <Notice settings={settings} kicker={`${NAME[screen]} · /${screen}`} title="No PIN is set for the screens yet." waiting>The organiser sets it on the Stage screen, and this screen starts by itself once it is.</Notice>;
  }
  if (feed.refused === 'pending') {
    return <Notice settings={settings} kicker={`${NAME[screen]} · /${screen}`} title="Waiting for approval on the Console." waiting>The Head console received this screen’s connection request. Click Connect / Allow on the Console to go live.</Notice>;
  }
  if (feed.refused === 'rejected') {
    return <Notice settings={settings} kicker={`${NAME[screen]} · /${screen}`} title="Connection declined by the Console.">Ask the stage operator to allow this screen, or reload to try again.</Notice>;
  }
  // A preview on the Stage screen whose pass was refused tells the page around it, which mints a fresh one (21 Oct).
  if (feed.refused && pass && window.parent !== window) window.parent.postMessage({ df26: 'preview-refused', screen }, '*');
  if (feed.refused) {
    return <Notice settings={settings} kicker={`${NAME[screen]} · /${screen}`} title="AMS turned this screen away.">Ask the stage manager.</Notice>;
  }
  return (
    <CalmContext.Provider value={calm}>
      <TestCtx.Provider value={{ online: feed.online, armed, arm }}>
      <div className="screen" style={{ width: settings.width, height: settings.height }}>
        {screen === 'wall' && <Wall feed={feed} settings={settings} armed={armed} preview={preview} copy={!!pass} demo={demo} />}
        {screen === 'speaker' && <Speaker feed={feed} settings={settings} />}
        {screen === 'tv' && <TV feed={feed} settings={settings} copy={!!pass} demo={demo} />}
        {screen === 'podium' && <Podium feed={feed} settings={settings} />}
        {/* Owed one click before the opener may play its sound. The vendor clicks it while setting up; it is on the checklist. */}
        {!armed && (
          <button type="button" onClick={arm}
            style={{ position: 'absolute', left: 24, top: 24, zIndex: 10, padding: '24px 36px', font: '700 40px var(--font-display)', background: 'var(--orange)', color: '#000', border: 0, borderRadius: 16, cursor: 'pointer' }}>
            Click once to allow sound
          </button>
        )}
        {/* Live, only an orange dot when AMS is lost; in preview a corner tag that says who this is, and how long it has been drawing on its own. */}
        {!preview && !feed.online && <span className="offline" title="Not connected to AMS" />}
        {preview && !demo && (
          <span className="tag" data-lost={feed.online ? undefined : ''}>
            <i />{NAME[screen]} · {feed.online ? 'Preview' : `Lost AMS ${Math.max(1, Math.round((Date.now() - (lostAt ?? Date.now())) / 60_000))} min · still drawing`}
          </span>
        )}
      </div>
      </TestCtx.Provider>
    </CalmContext.Provider>
  );
}

function Notice({ settings, kicker, title, waiting, children }: { settings: ScreenSettings; kicker: string; title: string; waiting?: boolean; children: ReactNode }) {
  return (
    <div className="screen" style={{ width: settings.width, height: settings.height }}>
      <div className="pinbox">
        <span className="pinbox-k">{kicker}</span>
        <b>{title}</b>
        <p>{children}</p>
        {waiting && <span className="pinbox-wait"><i />Waiting</span>}
      </div>
    </div>
  );
}

/** The screens' PIN, typed once on this machine in a browser and kept (19 Oct; Claude Design, 21 Oct). */
function PinPrompt({ settings, screen, wrong, last, onPin }: { settings: ScreenSettings; screen: ScreenId; wrong: boolean; last: string; onPin: (pin: string) => void }) {
  const [v, setV] = useState(wrong ? last : '');
  const ok = /^\d{6}$/.test(v);
  return (
    <div className="screen" style={{ width: settings.width, height: settings.height }}>
      <form className="pinbox" onSubmit={(e) => { e.preventDefault(); if (ok) onPin(v); }}>
        <span className="pinbox-k">{NAME[screen]} · /{screen}</span>
        <label htmlFor="pin"><b>The screens’ PIN, from the stage manager.</b></label>
        <input id="pin" inputMode="numeric" autoComplete="off" autoFocus maxLength={6} type={wrong ? 'text' : 'password'} value={v}
          data-wrong={wrong ? '' : undefined} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} />
        {wrong && <p className="pinbox-no" role="alert">That is not the screens’ PIN. Type the current one; the stage manager has it.</p>}
        <button type="submit" disabled={!ok}>Start the screen</button>
      </form>
    </div>
  );
}
