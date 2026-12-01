// One socket per tab, shared by every screen.
//
// A screen says what it wants to hear with useLive('checkin', fn) and updates
// itself from the payload. Nothing here refetches: an event that arrives at
// fifty consoles must not become fifty requests, which is the whole reason the
// events carry their numbers.

import { createContext, useContext, useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';

export const SOCKET_PATH = '/api/ams/socket.io';

/** AMS's address when this console runs inside the screens app (22 Oct): its page is app://console, and the socket goes to AMS itself. */
const amsBase = (): string | undefined => (globalThis as { df26?: { ams?: string } }).df26?.ams || undefined;

export function openSocket(): Socket {
  const opts = {
    path: SOCKET_PATH,
    // Polling first, so the console works before nginx learns to upgrade.
    // Socket.IO moves to a websocket by itself the moment one is possible.
    transports: ['polling', 'websocket'],
    withCredentials: true,
  };
  const base = amsBase();
  return base ? io(base, opts) : io(opts);
}

export const LiveContext = createContext<Socket | null>(null);

/** Run `handler` whenever the server says `event` happened, on this socket. */
export function useLiveOn<T = any>(socket: Socket | null, event: string, handler: (data: T) => void) {
  // Kept in a ref so a handler that closes over state does not re-subscribe
  // on every render.
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (data: T) => latest.current(data);
    socket.on(event, fn);
    return () => { socket.off(event, fn); };
  }, [socket, event]);
}

/** The same, on the socket the shell opened. What screens use. */
export function useLive<T = any>(event: string, handler: (data: T) => void) {
  useLiveOn<T>(useContext(LiveContext), event, handler);
}
