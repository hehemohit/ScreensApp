// What a screen hears: the stage (`view`, on every press) and the board
// (`board`, every few seconds when it moved), over the socket AMS already
// runs, joined with the key in the link -- or, with no key, by just saying
// which screen it is (the organiser's call, 18 Oct). It only listens.

import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { INITIAL_STAGE, type Board, type ScreenId, type ScreenView } from '@ams/stage-rules.ts';

/** Why AMS turned the screen away, when it did: the PIN is wrong, none is set yet, or anything else. */
export type Refusal = 'pin' | 'no-pin' | 'refused' | 'pending' | 'rejected';

/**
 * How long to wait before trying again after a disconnect, or null when
 * socket.io tries again by itself or the close was ours. AMS dropping a
 * screen (a preview's pass that ran out) is not retried by socket.io, and a
 * screen left as it was would go on showing its last picture (21 Oct).
 */
export function retryAfter(reason: string): number | null {
  return reason === 'io server disconnect' ? 3000 : null;
}
export type Feed = {
  view: ScreenView | null; board: Board | null; online: boolean; offset: number; refused: Refusal | null; settled: boolean;
  /** How this screen says who it is to AMS (who()), for a scene that asks AMS for something of its own: the networking graph. */
  headers?: Record<string, string>;
};

/** The Stage screen's preview pass, from the fragment of its small copy's address, so no server ever logs it. A screen's own link carries nothing (19 Oct). */
export const previewFrom = (hash: string): string => new URLSearchParams(hash.replace(/^#/, '')).get('p') ?? '';

const PIN_KEPT = 'df26-screen-pin';

/** The screens' PIN this machine has: the app's own, from its setup, or the one typed on this page in a browser. */
export function storedPin(): string {
  const app = (globalThis as { df26?: { pin?: string } }).df26?.pin;
  if (app) return app;
  try { return localStorage.getItem(PIN_KEPT) ?? ''; } catch { return ''; }
}

/** Keep a PIN typed on this page, so a reload does not ask again. */
export function keepPin(pin: string): void {
  try { localStorage.setItem(PIN_KEPT, pin); } catch { /* private: it asks again next time */ }
}

/** What a refusal from AMS means here; null for one worth trying again (a wait after a wrong try, AMS blinking). */
export function refusalFrom(message: string): Refusal | null {
  if (message === 'wrong-pin') return 'pin';
  if (message === 'no-pin') return 'no-pin';
  if (message === 'unauthorised') return 'refused';
  return null;
}

/** AMS's clock minus this machine's, when a view arrived. */
export const offsetFrom = (viewNow: string, arrived: number): number => Date.parse(viewNow) - arrived;

/**
 * Whether a view should replace the one held.
 *
 * A reconnect can deliver the first-paint fetch after a newer socket message.
 * The same version is accepted: a settings change resends the stage as it is.
 *
 * The order counts only between views from this connection (`settled`). A view
 * kept on disk, or held from before a reconnect, gives way to the first one
 * AMS sends, whatever its number (22 Oct): an AMS whose stage was reset counts
 * from 1 again, and a screen holding version 140 froze on an old talk, still
 * connected, until AMS counted past it.
 */
export const newer = (held: ScreenView | null, next: ScreenView, settled = true): boolean => !held || !settled || next.version >= held.version;

/**
 * A view with every field of the stage there: one kept on this machine, or
 * sent by an AMS older than these screens, may lack the ones added since (the
 * TVs' hold, the scenery), and a screen must not fall over reading them.
 */
export function whole(v: ScreenView | null): ScreenView | null {
  if (!v) return null;
  const st = v.stage ?? INITIAL_STAGE;
  return {
    ...v,
    stage: {
      ...INITIAL_STAGE, ...st,
      ring: st.ring ?? INITIAL_STAGE.ring, tv: st.tv ?? INITIAL_STAGE.tv,
      scenery: { ...INITIAL_STAGE.scenery, ...st.scenery },
    },
  };
}

const KEPT = (screen: ScreenId) => `df26-screen:${screen}`;

/**
 * Where AMS's socket is. In a browser, the page's own address: nginx puts AMS
 * under it (deploy/nginx-screens.conf). In the screens app (screens-app/) the
 * page comes off the machine's own disk, and the app says where AMS is.
 */
/**
 * AMS's address from a copy's own link, after the #: the console in the
 * screens app puts it there (22 Oct), because its small copies are app://
 * pages in frames, where the app's preload does not run. Only inside the app:
 * on the screens' website a link could otherwise send a screen, and its PIN,
 * to somebody else's server.
 */
export function amsFromHash(hash: string, protocol: string): string {
  if (protocol !== 'app:') return '';
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get('ams') ?? '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : '';
  } catch { return ''; }
}

export const amsBase = (): string | undefined =>
  (globalThis as { df26?: { ams?: string } }).df26?.ams
  || (typeof location === 'undefined' ? '' : amsFromHash(location.hash, location.protocol))
  || undefined;

/** The clicker's keys: what its receiver types into the machine that holds it (the event-day design, Part 3). A held button repeats its key: that is one click. */
export function slideKey(key: string, repeat = false): 'next' | 'prev' | null {
  if (repeat) return null;
  if (key === 'PageDown' || key === 'ArrowRight' || key === ' ') return 'next';
  if (key === 'PageUp' || key === 'ArrowLeft') return 'prev';
  return null;
}

type ScreenSocket = {
  emit: (event: string, ...args: unknown[]) => unknown;
  on: (event: string, fn: (...args: any[]) => void) => unknown;
  off: (event: string, fn: (...args: any[]) => void) => unknown;
  connected?: boolean;
};

/** The socket a screen holds, for the clicker and capture-card relay. */
let current: ScreenSocket | null = null;
const socketListeners = new Set<(s: ScreenSocket | null) => void>();

export function getScreenSocket(): ScreenSocket | null { return current; }
export function onScreenSocket(fn: (s: ScreenSocket | null) => void): () => void {
  socketListeners.add(fn);
  fn(current);
  return () => { socketListeners.delete(fn); };
}

/** Send the speaker's click to AMS, which moves the slide on every screen. */
export function sendClicker(dir: 'next' | 'prev'): void {
  current?.emit('clicker', dir);
}

/** The last good stage and board, kept on this machine for a reload with no internet. */
function kept(screen: ScreenId): Pick<Feed, 'view' | 'board'> {
  try {
    const j = JSON.parse(localStorage.getItem(KEPT(screen)) ?? 'null');
    return { view: whole(j?.view ?? null), board: j?.board ?? null };
  } catch { return { view: null, board: null }; }
}

export type Pass = { pin: string; preview: string };

/** How a screen says who it is (19 Oct): its name and the screens' PIN; the Stage screen's preview, its name and its pass. */
export const who = (screen: ScreenId, pass: Pass): { headers: Record<string, string>; auth: Record<string, string> } => {
  const label = (globalThis as { df26?: { label?: string } }).df26?.label;
  return pass.preview
    ? { headers: { 'x-screen': screen, 'x-screen-preview': pass.preview }, auth: { preview: pass.preview, ...(label ? { label } : {}) } }
    : { headers: { 'x-screen': screen, 'x-screen-pin': pass.pin }, auth: { screen, pin: pass.pin, ...(label ? { label } : {}) } };
};

export function useFeed(screen: ScreenId, pass: Pass, off = false): Feed {
  const [feed, setFeed] = useState<Feed>(() => ({ ...kept(screen), online: false, offset: 0, refused: null, settled: false }));
  const { pin, preview } = pass;

  useEffect(() => {
    if (off) return;
    const id = who(screen, { pin, preview });
    setFeed((f) => ({ ...f, refused: null, headers: id.headers }));
    let live = true;
    const take = (raw: ScreenView | null, board: Board | null) => setFeed((f) => {
      const view = whole(raw);
      const taken = !!view && newer(f.view, view, f.settled);
      const next: Feed = {
        ...f,
        view: taken ? view : f.view,
        settled: f.settled || taken,
        board: board ?? f.board,
        offset: view ? offsetFrom(view.now, Date.now()) : f.offset,
      };
      try { localStorage.setItem(KEPT(screen), JSON.stringify({ view: next.view, board: next.board })); } catch { /* full or private: it still draws */ }
      return next;
    });

    // The first paint, over plain HTTP, while the socket is still opening.
    fetch('/api/ams/screen/state', { headers: id.headers, cache: 'no-store' })
      .then((r) => {
        if (r.status === 404) {
          void r.json().catch(() => ({})).then((b: { error?: string }) => { if (live) setFeed((f) => ({ ...f, refused: b.error === 'no-pin' ? 'no-pin' : 'pin' })); });
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((s: { view: ScreenView; board?: Board } | null) => { if (live && s) take(s.view, s.board ?? null); })
      .catch(() => { /* offline: the kept stage is already drawn */ });

    const base = amsBase();
    const options = { path: '/api/ams/socket.io', auth: id.auth, transports: ['websocket', 'polling'] };
    const socket = base ? io(base, options) : io(options);
    current = socket;
    socketListeners.forEach((fn) => fn(socket));
    // A new connection: the first view it brings is AMS as it is now (newer, above).
    socket.on('connect', () => setFeed((f) => ({ ...f, online: true, refused: null, settled: false })));
    socket.on('disconnect', (reason: string) => {
      setFeed((f) => ({ ...f, online: false, settled: false }));
      // Dropped by AMS: ask again; a pass that ran out is then refused, and the screen says so rather than freezing.
      const wait = retryAfter(reason);
      if (wait !== null) setTimeout(() => { if (live) socket.connect(); }, wait);
    });
    socket.on('connect_error', (e: Error) => {
      const refused = refusalFrom(e.message);
      setFeed((f) => ({ ...f, online: false, refused }));
      // A refusal in AMS's handshake is not retried by the client on its own.
      // A wait, or AMS blinking, is tried again soon; no PIN set yet, every
      // ten seconds, so the screen comes up once the organiser sets it. A
      // wrong PIN waits for the right one.
      if (refused === null) setTimeout(() => { if (live) socket.connect(); }, 3000);
      else if (refused === 'no-pin') setTimeout(() => { if (live) socket.connect(); }, 10_000);
    });
    socket.on('connection-status', (info: { status?: string }) => {
      if (info?.status === 'pending') setFeed((f) => ({ ...f, refused: 'pending' }));
      else if (info?.status === 'rejected') setFeed((f) => ({ ...f, online: false, refused: 'rejected' }));
      else if (info?.status === 'approved') setFeed((f) => ({ ...f, refused: null }));
    });
    socket.on('view', (v: ScreenView) => take(v, null));
    socket.on('board', (b: Board) => take(null, b));
    const beat = setInterval(() => socket.emit('beat'), 20_000);
    return () => { live = false; clearInterval(beat); if (current === socket) { current = null; socketListeners.forEach((fn) => fn(null)); } socket.close(); };
  }, [screen, pin, preview, off]);

  return feed;
}
