// What a machine is set up as, once: the screens' PIN, which screen it is,
// where AMS is, and which display it draws on. Pure, so it is tested (test.mjs).

export const SCREENS = ['wall', 'speaker', 'tv', 'podium', 'welcome'];

/** The Stage console, a machine of its own (the organiser, 22 Oct): signed in, not on the PIN. */
export const CONSOLE = 'console';
/** The bundled console's page (ams/ui/app.html, built into ams/console-dist). */
export const CONSOLE_PAGE = 'app://console/';

/**
 * Local-first AMS address for CCD Pune: defaults to the local AMS server on
 * http://127.0.0.1:4314 so Screen 1 can drive Screen 2 over the local socket.
 */
export const BUILT_IN_AMS = 'http://127.0.0.1:4314';

/** The screens' PIN (19 Oct): set by the organiser on the Stage screen, typed here first. */
/** Six digits exactly (the organiser, 23 Oct): the console opens with it too. */
const PIN = /^\d{6}$/;

/** The AMS address to use: the one typed, or else the link's own. Null if what was typed is not an address. */
export function amsFor(typed, link) {
  const t = String(typed ?? '').trim();
  if (!t) return link?.origin ?? null;
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null;
  } catch { return null; }
}

/**
 * Where the controls are -- AMS's own console, with the Stage screen: the
 * address typed, or else the one that goes with the link. On the day the
 * screens are on screens.gdggandhinagar.dev and the console on
 * ams.gdggandhinagar.dev; on a laptop the screens' dev server is on 4330 and
 * AMS on 4314.
 */
export function consoleFor(typed, link, ams) {
  const t = String(typed ?? '').trim();
  if (t) {
    try { const u = new URL(t); return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null; } catch { return null; }
  }
  const host = link ? new URL(link.origin).hostname : '';
  if (host === 'screens.gdggandhinagar.dev') return 'https://ams.gdggandhinagar.dev';
  if (host === 'localhost' || host === '127.0.0.1') return 'http://127.0.0.1:4314';
  return ams;
}

/**
 * How it runs: `preview` -- a window on the laptop, the screen scaled to fit,
 * no sound, the controls a click away -- or `live`, the screen itself, full
 * and borderless on its display. Preview unless set up otherwise.
 */
export const MODES = ['preview', 'live'];

/**
 * A saved set-up, checked: the parts the app runs on, or why it cannot. The
 * PIN first, then which screen this machine is (the organiser, 19 Oct). A
 * set-up from before, with a key in a link and no PIN, asks to be done again.
 */
export function settle(saved) {
  // The console (22 Oct): signed in with an AMS account, so no PIN; only where AMS is.
  if (saved?.screen === CONSOLE) {
    const link = { screen: CONSOLE, origin: BUILT_IN_AMS, query: '' };
    const ams = amsFor(saved?.ams, link);
    if (!ams) return { ok: false, why: 'The AMS address is not one. Leave it empty to use the built-in one.' };
    const controls = consoleFor(saved?.controls, { origin: ams }, ams);
    if (!controls) return { ok: false, why: 'The controls address is not one. Leave it empty to work it out from the AMS address.' };
    return { ok: true, role: 'console', pin: '', link, ams, controls, mode: 'preview', display: saved?.display ?? null, calm: false, capture: '' };
  }
  if (!SCREENS.includes(saved?.screen)) return { ok: false, why: 'Pick which screen this machine is.' };
  const link = { screen: saved.screen, origin: BUILT_IN_AMS, query: '' };
  const ams = amsFor(saved?.ams, link);
  if (!ams) return { ok: false, why: 'The AMS address is not one. Leave it empty to use the built-in one.' };
  const isLocal = (() => {
    try {
      const h = new URL(ams).hostname;
      return h === '127.0.0.1' || h === 'localhost' || h.endsWith('.local')
        || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
    } catch { return false; }
  })();
  const rawPin = String(saved?.pin ?? '').trim();
  if (!isLocal && !PIN.test(rawPin)) return { ok: false, why: 'Type the screens\' PIN first: 6 digits, from the stage manager.' };
  const pin = PIN.test(rawPin) ? rawPin : '000000';
  const controls = consoleFor(saved?.controls, { origin: ams }, ams);
  if (!controls) return { ok: false, why: 'The controls address is not one. Leave it empty to work it out from the AMS address.' };
  const mode = MODES.includes(saved?.mode) ? saved.mode : 'preview';
  // The wall or TVs capture card, by its name.
  const capture = (saved.screen === 'wall' || saved.screen === 'tv') ? String(saved?.capture ?? '').trim() : '';
  return { ok: true, role: 'screen', pin, link, ams, controls, mode, display: saved?.display ?? null, calm: !!saved?.calm, capture, dualConsole: saved?.dualConsole !== false };
}

/** The demo loop with nothing set up: the wall, previewed, on its sample day. */
export const DEMO_ONLY = { ok: true, role: 'screen', capture: '', pin: '', link: { screen: 'wall', origin: '', query: '' }, ams: '', controls: '', mode: 'preview', display: null, calm: false, demo: true };

/** The page the window opens: the bundled screen, its address carrying nothing secret (the PIN goes by the preload). In preview, no sound. */
export function pageFor(s) {
  const q = new URLSearchParams(s.link.query);
  if (s.calm) q.set('calm', '1');
  if (s.mode === 'preview') q.set('preview', '1');
  // The demo loop: every scene in turn on sample content, AMS not asked (screens/src/demo.ts).
  if (s.demo) q.set('demo', '1');
  const qs = q.toString();
  return `app://screens/${s.link.screen}${qs ? `?${qs}` : ''}`;
}

/**
 * What a request from the console's page is (22 Oct). Its sign-in and its
 * sign-out are the app's own: the app keeps the token AMS hands back, so the
 * page never holds it. Anything else under /api is AMS's, with the token
 * added; the rest is the console's own files.
 */
export function consoleRoute(method, pathname) {
  // With an account's email and password, or with the screens' PIN alone (23 Oct): either way the app keeps the token.
  if (method === 'POST' && (pathname === '/api/ams/auth/app' || pathname === '/api/ams/auth/app/pin')) return 'sign-in';
  if (method === 'POST' && pathname === '/api/ams/auth/app/out') return 'sign-out';
  return pathname.startsWith('/api/') ? 'api' : 'file';
}

/**
 * Whether a page may open a camera: only the wall's own page, on the machine
 * set up as the wall, for its capture card (22 Oct). Never the console, whose
 * small copy of the wall must not go looking for a card the laptop does not
 * have; never another screen; never anything that is not ours.
 */
export function mayUseCamera(s, url) {
  return !!s && s.role === 'screen' && (s.link?.screen === 'wall' || s.link?.screen === 'tv') && String(url ?? '').startsWith('app://screens/');
}

/**
 * The capture card list in the set-up (22 Oct): this machine's cameras by
 * name, and which is chosen. One camera is taken; two or more ask, with
 * nothing chosen, so a laptop's own webcam is never saved as the card by
 * default (the final review, 22 Oct). A card set up before and not plugged in
 * now stays chosen, said so.
 */
export function cardChoices(labels, wanted) {
  const cams = labels.map((l) => ({ value: l, text: l, selected: wanted ? l === wanted : labels.length === 1 }));
  if (wanted && !labels.includes(wanted)) cams.push({ value: wanted, text: `${wanted} (not plugged in)`, selected: true });
  if (!cams.length) return [{ value: '', text: 'No camera on this machine yet: plug the card in, then pick the wall again', selected: true }];
  if (!wanted && labels.length > 1) return [{ value: '', text: 'Pick the capture card', selected: true }, ...cams];
  return cams;
}

/**
 * What Go live and Back to preview do (Ctrl+Shift+L, Ctrl+Shift+P): open the screen in that mode, or, when it is in it
 * already with its window up, bring that window forward. So a preview closed with only the console left comes back
 * (24 Oct: the key did nothing then, the screen being "already" in preview). A console machine has no screen to open.
 */
export function switchAct(current, mode, open) {
  if (!current || current.role === CONSOLE) return 'none';
  return current.mode === mode && open ? 'focus' : 'open';
}

/**
 * A window swapped for another -- live for preview, the demo loop, a set-up
 * saved, the console for a screen: the new one first, then the old one goes.
 * Destroyed first, the app had no window for a moment, heard "all windows
 * closed" and quit; going live did exactly that (22 Oct).
 */
export function replaceWindow(old, make) {
  const next = make();
  if (old && !old.isDestroyed()) old.destroy();
  return next;
}
