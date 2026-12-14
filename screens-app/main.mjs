// The DevFest stage screens as an app of their own, for the vendor's machines
// (the organiser, 17 Oct): set up once, every file on the machine's own disk,
// and one connection out -- the socket to AMS. With the venue's internet gone
// it keeps drawing the last stage it heard, as the browser version does.
//
// It opens in preview: a window on the laptop, the screen scaled to fit, no
// sound, and the console a key away to drive it. Go live puts the screen full
// and borderless on its display.
//
// The console is in here too (the organiser, 22 Oct): a machine set up as the
// console opens on it, signed in with an AMS account that runs the stage, and
// any screen opens it on Ctrl+Shift+C. AMS keeps only the setup.
//
// Ctrl+Shift+C  the console   Ctrl+Shift+L  go live   Ctrl+Shift+P  back to preview (and the preview back, if closed)
// Ctrl+Shift+S  the set-up again   Ctrl+Shift+R  reload   Ctrl+Shift+Q  quit
import { app, BrowserWindow, ipcMain, Menu, net, powerSaveBlocker, protocol, safeStorage, screen, session } from 'electron';
import { createSocket } from 'node:dgram';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { hostname, networkInterfaces } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { soundRel } from './sound.mjs';
import { startLocalBackend } from './local-backend.mjs';
import { CONSOLE, CONSOLE_PAGE, DEMO_ONLY, amsFor, cardChoices, consoleRoute, mayUseCamera, pageFor, replaceWindow, settle, switchAct } from './config.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
/** The built screens: packed beside the app, or the repo's own build while developing. */
const SCREENS = app.isPackaged ? join(process.resourcesPath, 'screens') : join(HERE, '..', 'screens', 'dist');
/** The day's music and announcements (pack-sound.mjs): packed beside the app, or ./sound while developing. */
const SOUND_DIR = app.isPackaged ? join(process.resourcesPath, 'sound') : join(HERE, 'sound');
/** The built console (LocalScreens/console/app.html): packed beside the app, or LocalScreens/console-dist while developing. */
const CONSOLE_DIR = app.isPackaged ? join(process.resourcesPath, 'console') : join(HERE, '..', 'console-dist');
const CONFIG = () => join(app.getPath('userData'), 'config.json');
/** The console's own session: its token, its storage and its permissions apart from the screen's. */
const CONSOLE_PARTITION = 'persist:console';

/*
 * Everything a browser would hold back, turned on, since this machine runs
 * nothing else: the opener's sound with no click owed, no slowing down when
 * the window is behind another, the GPU whatever its blocklist says, WebGPU,
 * and HTML drawn into a canvas (the Canvas UI effects).
 */
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-unsafe-webgpu');
app.commandLine.appendSwitch('enable-features', 'CanvasDrawElement,Vulkan');
// Trying the wall without a capture card: Chromium's own moving test picture in its place.
if (process.env.DF26_FAKE_CAMERA) app.commandLine.appendSwitch('use-fake-device-for-media-stream');

// app://screens/ is the bundled build: a real origin, so the page, its worker-free cache and its localStorage behave as on the web.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();

const load = () => { try { return JSON.parse(readFileSync(CONFIG(), 'utf8')); } catch { return {}; } };
const save = (c) => writeFileSync(CONFIG(), JSON.stringify(c, null, 2));

let current = null; // the settled set-up the screen runs on
let win = null;
let localBackend = null;

/** A file of a build, or its page for /wall, /tv and the rest -- never anything outside the build. */
function fileFor(root, page, pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = normalize(join(root, rel));
  if (!file.startsWith(root + sep) && file !== root) return null;
  return extname(file) && existsSync(file) ? file : join(root, page);
}

/*
 * The console's token (22 Oct): what AMS hands back for a stage sign-in, kept
 * here and never given to the page. On the disk only encrypted, by the
 * system's own keystore; where there is none it lives for this run alone and
 * the console asks again next time.
 */
const TOKEN = () => join(app.getPath('userData'), 'console-token.bin');
let token = null;
function loadToken() {
  try { if (safeStorage.isEncryptionAvailable() && existsSync(TOKEN())) token = safeStorage.decryptString(readFileSync(TOKEN())); } catch { token = null; }
}
function keepToken(t) {
  token = t;
  try { if (safeStorage.isEncryptionAvailable()) writeFileSync(TOKEN(), safeStorage.encryptString(t)); } catch { /* this run only */ }
}
function forgetToken() {
  token = null;
  try { rmSync(TOKEN(), { force: true }); } catch { /* nothing kept */ }
}

const body = async (req) => (req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer());

/** The console's sign-in -- an account, or the screens' PIN -- sent on to AMS; the token stays here and the page hears who signed in. */
async function signIn(req) {
  const r = await net.fetch(`${current.ams}${new URL(req.url).pathname}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: await body(req) });
  const said = await r.json().catch(() => ({}));
  if (!r.ok) return Response.json(said, { status: r.status });
  const { token: t, ...rest } = said;
  if (typeof t === 'string') keepToken(t);
  return Response.json(rest, { status: 200 });
}

/**
 * Everything under app://: the screens' build at app://screens, the console's
 * at app://console. AMS's routes are passed on to AMS as nginx would -- the
 * screen's first-paint fetch of the stage, and every call the console makes,
 * with the console's token added.
 */
async function handleApp(req) {
  const url = new URL(req.url);
  const isConsole = url.host === 'console';
  const route = isConsole ? consoleRoute(req.method, url.pathname) : url.pathname.startsWith('/api/') ? 'api' : 'file';
  if (route !== 'file' && !current) return new Response('not set up', { status: 503 });
  if (route === 'sign-in') return signIn(req);
  if (route === 'sign-out') { forgetToken(); return Response.json({ ok: true }); }
  if (route === 'api') {
    const headers = new Headers(req.headers);
    if (isConsole) { headers.delete('cookie'); if (token) headers.set('authorization', `Bearer ${token}`); }
    return net.fetch(`${current.ams}${url.pathname}${url.search}`, { method: req.method, headers, body: await body(req), duplex: 'half' });
  }
  // The console's sound (the sound desk, 23 Oct): from the packed folder, or nothing -- never the console's page in its place.
  const sound = isConsole ? soundRel(url.pathname) : null;
  if (sound) { const f = join(SOUND_DIR, sound); return existsSync(f) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); }
  const file = isConsole ? fileFor(CONSOLE_DIR, 'app.html', url.pathname) : fileFor(SCREENS, 'index.html', url.pathname);
  return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
}

function serve() {
  protocol.handle('app', handleApp);
  // The console's window has a session of its own, and the screens it shows small are under app:// there too.
  session.fromPartition(CONSOLE_PARTITION).protocol.handle('app', handleApp);
}

/**
 * The socket goes straight to AMS, from a page on app://screens. AMS lets a
 * screen in from the screens' own address (SCREENS_ORIGIN), so the handshake
 * carries that address; and the long-polling fallback is let back in.
 */
function towardAms() {
  const s = session.defaultSession;
  s.webRequest.onBeforeSendHeaders((d, done) => {
    if (current && (d.url.startsWith(current.ams) || d.url.startsWith(current.ams.replace(/^http/, 'ws')))) {
      d.requestHeaders.Origin = current.link.origin;
    }
    done({ requestHeaders: d.requestHeaders });
  });
  s.webRequest.onHeadersReceived((d, done) => {
    const h = d.responseHeaders ?? {};
    if (current && d.url.startsWith(current.ams)) {
      delete h['access-control-allow-origin'];
      delete h['access-control-allow-credentials'];
      h['Access-Control-Allow-Origin'] = ['app://screens'];
      h['Access-Control-Allow-Credentials'] = ['true'];
    }
    done({ responseHeaders: h });
  });

  /*
   * The console's session: its socket goes straight to AMS too. It arrives
   * as AMS's own console address (the controls), which AMS lets in for a
   * person, with the token the app keeps; the small copies of the screens in
   * it sign in with their preview passes, as they would anywhere.
   */
  const c = session.fromPartition(CONSOLE_PARTITION);
  const toAms = (u) => current && (u.startsWith(current.ams) || u.startsWith(current.ams.replace(/^http/, 'ws')));
  c.webRequest.onBeforeSendHeaders((d, done) => {
    if (toAms(d.url)) {
      d.requestHeaders.Origin = current.controls;
      if (token) d.requestHeaders.Authorization = `Bearer ${token}`;
      delete d.requestHeaders.Cookie;
    }
    done({ requestHeaders: d.requestHeaders });
  });
  c.webRequest.onHeadersReceived((d, done) => {
    const h = d.responseHeaders ?? {};
    if (toAms(d.url)) {
      // Whichever of ours asked: the console, or a screen's small copy in it.
      const from = /^app:\/\/(console|screens)\b/.exec(d.frame?.url ?? d.referrer ?? '');
      delete h['access-control-allow-origin'];
      delete h['access-control-allow-credentials'];
      h['Access-Control-Allow-Origin'] = [from ? `app://${from[1]}` : 'app://console'];
      h['Access-Control-Allow-Credentials'] = ['true'];
    }
    done({ responseHeaders: h });
  });
}

/**
 * Cameras (22 Oct): the wall's own page, for its capture card, and the set-up
 * window while it lists the cards by name; nothing else, and never in the
 * console's session. Every other permission is answered as before.
 */
function permissions() {
  const listing = (wc) => !!(wc && setup && !setup.isDestroyed() && wc.id === setup.webContents.id);
  const may = (wc, permission, url) => permission !== 'media' || mayUseCamera(current, url) || listing(wc);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, d) => cb(may(wc, permission, d?.requestingUrl ?? wc?.getURL())));
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin, d) => may(wc, permission, d?.requestingUrl ?? wc?.getURL() ?? origin));
  const c = session.fromPartition(CONSOLE_PARTITION);
  c.setPermissionRequestHandler((_wc, permission, cb) => cb(permission !== 'media'));
  c.setPermissionCheckHandler((_wc, permission) => permission !== 'media');
}

/** The display it was set up on, by id, then by size; the first one if that has gone. */
function displayFor(saved) {
  const all = screen.getAllDisplays();
  return all.find((d) => d.id === saved?.id) ?? all.find((d) => saved && d.bounds.width === saved.width && d.bounds.height === saved.height) ?? screen.getPrimaryDisplay();
}

const NAME = { wall: 'the wall', speaker: 'the speaker’s screen', tv: 'the LED TVs', podium: 'the podium', welcome: 'the welcome screen', console: 'the console' };

function openScreen() {
  const live = current.mode === 'live';
  const d = displayFor(current.display);
  const web = { preload: join(HERE, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false, additionalArguments: [`--df26-ams=${current.ams}`, `--df26-pin=${current.pin ?? ''}`, `--df26-capture=${current.capture ?? ''}`, `--df26-label=${hostname()}`] };
  // The new window first, then the old one goes: never a moment with none, which quit the app (config.mjs, replaceWindow).
  // In live mode, use borderless exact-bounds positioning rather than exclusive kiosk/fullscreen so controlling from Screen 1 never minimizes Screen 2.
  win = replaceWindow(win, () => live
    ? new BrowserWindow({ ...d.bounds, frame: false, kiosk: false, fullscreen: false, backgroundColor: '#000000', show: false, autoHideMenuBar: true, webPreferences: web })
    : new BrowserWindow({ width: 1280, height: 800, minWidth: 480, minHeight: 240, backgroundColor: '#1e1e1e', show: false, title: `CCD Pune Screens: preview of ${NAME[current.link.screen]}`, webPreferences: web }));
  win.setMenu(live ? null : menu());
  win.once('ready-to-show', () => {
    if (live) win.setBounds(d.bounds);
    win.show();
    if (live) {
      win.setBounds(d.bounds);
      void fitToWindow(win);
    }
  });
  void win.loadURL(pageFor(current));
  keys(win);
  // Fit the screen's native canvas to the window or extended monitor so wide screens (e.g. 3840x1152 wall) never crop on 1080p monitors.
  const fit = () => void fitToWindow(win);
  win.webContents.on('did-finish-load', () => { fit(); setTimeout(fit, 800); });
  win.on('resize', fit);
  // Whether this Chromium draws HTML into a canvas, which the scene decrypt needs: said in the title and on the console, so a missing flag shows.
  win.webContents.on('did-finish-load', async () => {
    const can = await win.webContents.executeJavaScript(
      `(() => { const c = document.createElement('canvas'); const x = c.getContext('2d'); return !!(x && typeof x.drawElementImage === 'function' && typeof c.requestPaint === 'function'); })()`, true,
    ).catch(() => false);
    console.log(`[screens] html-in-canvas ${can ? 'on: scene changes decrypt' : 'off: scene changes wipe'}${current.demo ? ', demo loop' : ''}`);
    if (!live && win && !win.isDestroyed()) win.setTitle(`CCD Pune Screens: preview of ${NAME[current.link.screen]}${current.demo ? ', demo loop' : ''} (decrypt ${can ? 'on' : 'off'})`);
  });
  // A crash or a lost page is not the end of the screen: back in two seconds, on the kept stage.
  win.webContents.on('render-process-gone', () => setTimeout(() => win && !win.isDestroyed() && win.reload(), 2000));
  win.webContents.on('did-fail-load', () => setTimeout(() => win && !win.isDestroyed() && void win.loadURL(pageFor(current)), 2000));
  // Nothing on this machine opens another window or leaves the screen.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://screens/')) e.preventDefault(); });
}

/** The screen's own size, read off the page, and the zoom that fits it to the window -- whole, never cropped. */
async function fitToWindow(w) {
  if (!w || w.isDestroyed()) return;
  const size = await w.webContents.executeJavaScript(
    `(() => { const s = document.querySelector('.screen'); return s ? [s.offsetWidth, s.offsetHeight] : null; })()`, true,
  ).catch(() => null);
  if (!size || !size[0] || !size[1]) return;
  const [cw, ch] = w.getContentSize();
  w.webContents.setZoomFactor(Math.max(0.05, Math.min(cw / size[0], ch / size[1])));
}

/** Live for this run, or back to preview: the set-up keeps its own mode for the next start. */
function switchTo(mode) {
  const act = switchAct(current, mode, !!win && !win.isDestroyed());
  if (act === 'focus') win.focus();
  if (act !== 'open') return;
  current = { ...current, mode };
  openScreen();
}

/** The demo loop on or off, for this run: every scene in turn on sample content, AMS not asked. */
function toggleDemo() {
  if (!current) { current = { ...DEMO_ONLY }; openScreen(); return; }
  if (current.role === CONSOLE) return; // the console has no screen to loop
  if (current === DEMO_ONLY || (current.demo && !current.link.origin)) return; // nothing set up to go back to
  current = { ...current, demo: !current.demo };
  openScreen();
}

function menu() {
  const displays = screen.getAllDisplays();
  const primaryId = screen.getPrimaryDisplay().id;
  return Menu.buildFromTemplate([
    { label: 'Screen', submenu: [
      { label: 'Console', accelerator: 'Ctrl+Shift+C', click: openConsole },
      { label: 'Go live on its display', accelerator: 'Ctrl+Shift+L', click: () => switchTo('live') },
      ...(displays.length > 1 ? [{
        label: 'Go live on display',
        submenu: displays.map((d, i) => ({
          label: `Display ${i + 1}: ${d.bounds.width} × ${d.bounds.height}${d.id === primaryId ? ' (Main)' : ' (Extended)'}`,
          click: () => {
            const saved = load() || {};
            const display = { id: d.id, width: d.bounds.width, height: d.bounds.height };
            save({ ...saved, display });
            current = { ...current, display };
            switchTo('live');
          },
        })),
      }] : []),
      { label: 'Demo loop: every scene in turn', type: 'checkbox', checked: !!current?.demo, accelerator: 'Ctrl+Shift+D', click: toggleDemo },
      { type: 'separator' },
      { label: 'Set up…', accelerator: 'Ctrl+Shift+S', click: openSetup },
      { label: 'Reload', accelerator: 'Ctrl+Shift+R', click: () => win?.reload() },
      { type: 'separator' },
      { label: 'Quit', accelerator: 'Ctrl+Shift+Q', click: () => app.quit() },
    ] },
  ]);
}

/**
 * The console (22 Oct): AMS's Stage console, built into the app, in a window
 * of its own with a session of its own, so its sign-in is kept apart from the
 * screen's. On a machine set up as the console it is the app; on a screen it
 * opens on Ctrl+Shift+C and asks for a sign-in the same way -- the PIN never
 * opens it. What is pressed there is on the screens at once.
 */
let consoleWin = null;
function openConsole() {
  if (!current || current === DEMO_ONLY) { openSetup(); return; }
  if (consoleWin && !consoleWin.isDestroyed()) { consoleWin.focus(); return; }
  const primary = screen.getPrimaryDisplay().workArea;
  consoleWin = new BrowserWindow({
    x: primary.x, y: primary.y, width: Math.min(1440, primary.width), height: Math.min(900, primary.height), minWidth: 960, minHeight: 600, title: 'CCD Pune Screens: console (Screen 1)', autoHideMenuBar: true, backgroundColor: '#f6f5f1', show: false,
    webPreferences: { partition: CONSOLE_PARTITION, preload: join(HERE, 'console-preload.cjs'), contextIsolation: true, sandbox: true, additionalArguments: [`--df26-ams=${current.ams}`] },
  });
  consoleWin.once('ready-to-show', () => consoleWin.show());
  void consoleWin.loadURL(CONSOLE_PAGE);
  keys(consoleWin);
  consoleWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  consoleWin.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://console/')) e.preventDefault(); });
  consoleWin.webContents.on('render-process-gone', () => setTimeout(() => consoleWin && !consoleWin.isDestroyed() && consoleWin.reload(), 2000));
}

function keys(w) {
  w.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || !i.control || !i.shift) return;
    const k = i.key.toLowerCase();
    const act = { s: openSetup, r: () => w.reload(), q: () => app.quit(), c: openConsole, l: () => switchTo('live'), p: () => switchTo('preview'), d: toggleDemo }[k];
    if (act) { e.preventDefault(); act(); }
  });
}

let setup = null;
function openSetup() {
  if (setup && !setup.isDestroyed()) { setup.focus(); return; }
  setup = new BrowserWindow({
    width: 640, height: 820, resizable: false, title: 'CCD Pune Screens: set up', autoHideMenuBar: true, alwaysOnTop: !!win,
    webPreferences: { preload: join(HERE, 'setup-preload.cjs'), contextIsolation: true, sandbox: true },
  });
  void setup.loadFile(join(HERE, 'setup.html'));
}

const discoveredHeads = new Map();
function startHeadDiscovery() {
  try {
    const s = createSocket({ type: 'udp4', reuseAddr: true });
    s.on('error', () => { /* port 4315 busy or blocked */ });
    s.on('message', (msg, rinfo) => {
      try {
        const d = JSON.parse(msg.toString('utf8'));
        if (d?.type !== 'ccd-head' || !d.host || !d.port) return;
        const primaryUrl = `http://${rinfo.address}:${d.port}`;
        const lanUrls = Array.isArray(d.lanUrls) && d.lanUrls.length ? d.lanUrls : [primaryUrl];
        discoveredHeads.set(`${d.host}:${d.port}`, {
          host: String(d.host),
          port: Number(d.port),
          url: lanUrls.includes(primaryUrl) ? primaryUrl : lanUrls[0],
          lanUrls,
          isSelf: d.host === hostname() && localBackend?.port === Number(d.port),
          lastSeen: Date.now(),
        });
      } catch { /* ignore */ }
    });
    s.bind(4315);
  } catch { /* ignore */ }
}

ipcMain.handle('setup:discover', () => {
  const cutoff = Date.now() - 10_000;
  const heads = [];
  for (const [k, v] of discoveredHeads.entries()) {
    if (v.lastSeen < cutoff) discoveredHeads.delete(k);
    else if (!v.isSelf) heads.push(v);
  }
  return heads;
});

ipcMain.handle('setup:pair', async (_e, rawUrl, rawPin) => {
  const ams = amsFor(rawUrl, null);
  if (!ams) return { ok: false, why: 'Enter a valid Head URL (e.g. http://192.168.1.10:4314).' };
  const pin = String(rawPin ?? '').trim();
  if (!/^\d{6}$/.test(pin)) return { ok: false, why: 'Enter the 6-digit PIN shown on the Head laptop.' };
  try {
    const r = await net.fetch(`${ams}/api/ams/stage/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin, label: hostname() }),
    });
    if (r.status === 401) return { ok: false, why: 'Incorrect PIN. Check the 6-digit PIN on the Head laptop.' };
    if (r.ok) {
      const data = await r.json().catch(() => ({}));
      return { ok: true, ams, host: data.host ?? new URL(ams).hostname };
    }
    // Fallback for older AMS servers without /stage/pair
    const r2 = await net.fetch(`${ams}/api/ams/screen/state`, {
      headers: { 'x-screen': 'wall', 'x-screen-pin': pin },
      cache: 'no-store',
    });
    if (r2.status === 404) return { ok: false, why: 'Incorrect PIN. Check the 6-digit PIN on the Head laptop.' };
    if (!r2.ok) return { ok: false, why: `Head answered ${r2.status}.` };
    return { ok: true, ams, host: new URL(ams).hostname };
  } catch {
    return { ok: false, why: `Could not reach ${ams}. Check Wi-Fi/LAN and Windows Firewall (port 4314).` };
  }
});

ipcMain.handle('setup:load', async () => {
  const virtual = /vethernet|wsl|hyper-v|vmware|virtualbox|vbox|docker|loopback|tailscale/i;
  const raw = [];
  for (const [name, ifaces] of Object.entries(networkInterfaces())) {
    for (const info of ifaces ?? []) {
      if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
        raw.push({ url: `http://${info.address}:4314`, virtual: virtual.test(name) || info.address.startsWith('192.168.56.') });
      }
    }
  }
  raw.sort((a, b) => Number(a.virtual) - Number(b.virtual));
  const lanUrls = raw.map((x) => x.url);
  let headPin = '';
  if (localBackend?.url) {
    try {
      const r = await net.fetch(`${localBackend.url}/api/ams/stage/pin`, { cache: 'no-store' });
      if (r.ok) headPin = String((await r.json()).pin ?? '');
    } catch { /* ignore */ }
  }
  return {
    saved: load(),
    lanUrls,
    headPin,
    displays: screen.getAllDisplays().map((d) => ({ id: d.id, width: d.bounds.width, height: d.bounds.height, scale: d.scaleFactor, primary: d.id === screen.getPrimaryDisplay().id, label: d.label })),
  };
});

ipcMain.handle('setup:setHeadPin', async (_e, rawPin) => {
  if (!localBackend?.url) return { ok: false, why: 'Local Hub server is not running.' };
  const pin = String(rawPin ?? '').trim();
  if (pin && !/^\d{6}$/.test(pin)) return { ok: false, why: 'PIN must be 6 digits (or leave empty for a random PIN).' };
  try {
    const r = await net.fetch(`${localBackend.url}/api/ams/stage/pin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pin ? { pin } : {}),
    });
    if (!r.ok) return { ok: false, why: `Hub answered ${r.status}.` };
    const data = await r.json();
    return { ok: true, pin: String(data.pin ?? '') };
  } catch {
    return { ok: false, why: 'Could not update Hub PIN.' };
  }
});

/**
 * Whether AMS answers for this screen with this PIN: what the screen's own
 * first fetch would hear. `kind` lets the set-up window turn its steps green,
 * or mark the one that is wrong (Claude Design, 21 Oct).
 */
const FULL = { wall: 'The LED wall', speaker: 'The speaker’s screen', tv: 'The LED TVs', podium: 'The podium', welcome: 'Welcome Screen' };
/** The capture card list for the set-up, from the cameras its window can see (config.mjs, cardChoices). */
ipcMain.handle('setup:cards', (_e, labels, wanted) => cardChoices(Array.isArray(labels) ? labels.map(String) : [], String(wanted ?? '')));

ipcMain.handle('setup:test', async (_e, saved) => {
  const s = settle(saved);
  if (!s.ok) return { ok: false, kind: 'form', why: s.why };
  const host = (() => { try { return new URL(s.ams).host; } catch { return s.ams; } })();
  // The console needs only AMS to answer; its sign-in is in the console itself. Train welcome also checks health.
  if (s.role === 'console' || s.link.screen === 'welcome') {
    try {
      const r = await net.fetch(`${s.ams}/api/ams/health`, { cache: 'no-store' });
      return r.ok ? { ok: true, kind: 'ok', why: `AMS at ${host} answers: this machine is ${FULL[s.link.screen] ?? 'the screen'}.` } : { ok: false, kind: 'other', why: `AMS answered ${r.status}.` };
    } catch { return { ok: false, kind: 'no-ams', why: `No AMS at ${host}. Check this machine is on the venue network.` }; }
  }
  try {
    const r = await net.fetch(`${s.ams}/api/ams/screen/state`, { headers: { 'x-screen': s.link.screen, 'x-screen-pin': s.pin }, cache: 'no-store' });
    if (r.status === 404) {
      const b = await r.json().catch(() => ({}));
      return b.error === 'no-pin'
        ? { ok: false, kind: 'no-pin', why: 'AMS answered, but has no PIN for the screens yet: the organiser sets it on the Stage screen.' }
        : { ok: false, kind: 'wrong-pin', why: 'AMS answered, but that is not the screens’ PIN. Ask the stage manager for the current one.' };
    }
    if (!r.ok) return { ok: false, kind: 'other', why: `AMS answered ${r.status}.` };
    return { ok: true, kind: 'ok', why: `AMS at ${host} answers: this machine is ${FULL[s.link.screen]}.` };
  } catch { return { ok: false, kind: 'no-ams', why: `No AMS at ${host}. Check this machine is on the venue network.` }; }
});

ipcMain.handle('setup:save', (_e, saved) => {
  const s = settle(saved);
  if (!s.ok) return { ok: false, why: s.why };
  const d = screen.getAllDisplays().find((x) => x.id === Number(saved.display)) ?? screen.getPrimaryDisplay();
  const clean = {
    pin: String(saved.pin ?? '').trim(), screen: String(saved.screen ?? ''), ams: String(saved.ams ?? '').trim(), controls: String(saved.controls ?? '').trim(),
    mode: saved.mode === 'live' ? 'live' : 'preview', calm: !!saved.calm, dualConsole: saved.dualConsole !== false, display: { id: d.id, width: d.bounds.width, height: d.bounds.height },
    capture: String(saved.capture ?? '').trim(),
  };
  save(clean);
  current = settle(clean);
  setup?.close();
  start();
  return { ok: true };
});

function isHubAms(ams) {
  try {
    const h = new URL(ams).hostname;
    return h === '127.0.0.1' || h === 'localhost';
  } catch { return true; }
}

/** The machine as set up: the console, or its screen (plus Console on Screen 1 in dual-display local Hub mode). */
function start() {
  localBackend?.setBeaconEnabled?.(isHubAms(current?.ams ?? 'http://127.0.0.1:4314'));
  if (current.role === CONSOLE) {
    const old = win; win = null; replaceWindow(old, () => openConsole());
  } else {
    openScreen();
    if (current.dualConsole && !current.demo && isHubAms(current.ams) && screen.getAllDisplays().length > 1) {
      openConsole();
    } else if (!isHubAms(current.ams) && consoleWin && !consoleWin.isDestroyed()) {
      consoleWin.close();
      consoleWin = null;
    }
  }
}

app.whenReady().then(async () => {
  try {
    localBackend = await startLocalBackend({ dataDir: join(app.getPath('userData'), 'local-backend'), soundDir: SOUND_DIR, port: 4314 });
    console.log(`[local-backend] listening on ${localBackend.url}`);
  } catch (err) {
    console.warn('[local-backend] port 4314 busy, using ephemeral port:', err?.message ?? err);
    try {
      localBackend = await startLocalBackend({ dataDir: join(app.getPath('userData'), 'local-backend'), soundDir: SOUND_DIR, port: 0 });
      console.log(`[local-backend] listening on ${localBackend.url}`);
    } catch (e2) {
      console.error('[local-backend] failed to start:', e2);
    }
  }
  serve();
  towardAms();
  permissions();
  loadToken();
  startHeadDiscovery();
  // The screen stays lit all day.
  powerSaveBlocker.start('prevent-display-sleep');
  const s = settle(load());
  if (s.ok && localBackend && s.ams === 'http://127.0.0.1:4314' && localBackend.port !== 4314) {
    s.ams = localBackend.url;
    s.controls = localBackend.url;
  }
  // --demo: straight into the demo loop, on the set-up's screen or, with none, the wall.
  const demo = process.argv.includes('--demo');
  if (s.ok && !(demo && s.role === CONSOLE)) { current = { ...s, demo }; start(); } else if (demo) { current = { ...DEMO_ONLY }; openScreen(); } else openSetup();
});

app.on('will-quit', () => { void localBackend?.close(); });

// A window swapped for another (live for preview, a set-up saved) is not the end: only when neither the screen nor the console is left.
app.on('window-all-closed', () => { if ((!win || win.isDestroyed()) && (!consoleWin || consoleWin.isDestroyed())) app.quit(); });

// For anyone reading: where AMS is, worked out from what was typed.
export { amsFor };
