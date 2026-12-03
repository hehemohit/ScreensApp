// The presentation laptop, through the wall's capture card (the organiser,
// 22 Oct). Every talk runs from one laptop; its HDMI goes into a USB capture
// card on the wall's machine, and the wall draws that card in the slide
// window. The rules are pure, so they are tested; useCapture is the camera.
//
// The card is opened once and kept open for as long as the wall runs, so
// going from our slides back to the laptop is instant rather than a camera
// starting. Only the wall itself opens it, live or in the app's own preview
// window on its machine: never the console's small copy of it -- the console
// laptop has no card -- and never the demo loop.
import { useEffect, useState } from 'react';

/** No frame for this long and the window says so, rather than holding a frozen picture. */
export const STALL_MS = 2500;
/** A card that could not be opened, or went, is tried again this soon. */
export const RETRY_MS = 3000;

export type Device = { deviceId: string; kind: string; label: string };
export type Signal = 'live' | 'no-signal';
type Track = 'none' | 'live' | 'ended';

/**
 * The capture card among the machine's devices: the one set up, by its name,
 * and nothing else. Only with no name set up is the only camera there is
 * taken. A card pulled out mid-talk leaves a laptop's own webcam as the only
 * camera, and that webcam on a fifty-foot wall is far worse than the window
 * saying there is no signal (the final review, 22 Oct).
 */
export function pickDevice(devices: Device[], wanted: string): string | null {
  const cams = devices.filter((d) => d.kind === 'videoinput');
  if (wanted) return cams.find((d) => d.label === wanted)?.deviceId ?? null;
  return cams.length === 1 ? cams[0].deviceId : null;
}

/** Live only while the card is open and its frames keep coming. */
export function signal(s: { track: Track; lastFrameAt: number | null; now: number }): Signal {
  return s.track === 'live' && s.lastFrameAt !== null && s.now - s.lastFrameAt <= STALL_MS ? 'live' : 'no-signal';
}

export const retryDue = (failedAt: number | null, now: number): boolean => failedAt !== null && now - failedAt >= RETRY_MS;

/** The wall and the TVs open the card; `copy` is the console's small copy, which comes with a pass. */
export const captureWanted = (o: { screen: string; copy: boolean; demo: boolean }): boolean =>
  (o.screen === 'wall' || o.screen === 'tv') && !o.copy && !o.demo;

/** The card this machine was set up with, by name, from the screens app; empty in a browser. */
export const appCapture = (): string => (globalThis as { df26?: { capture?: string } }).df26?.capture ?? '';

type FrameReader = { readable: ReadableStream<{ close(): void }> };
type FrameReaderCtor = new (o: { track: MediaStreamTrack }) => FrameReader;

/**
 * The card, open while `on`. Frames are counted off a clone of its track, so
 * the count goes on while our slides are up and nothing draws the feed.
 *
 * Frames that stop leave the card open -- a laptop asleep comes back on its
 * own -- and only say so. A card that goes (unplugged), or would not open,
 * is let go and tried again every RETRY_MS, and at once when a device
 * arrives.
 */
export function useCapture(on: boolean, wanted: string): { stream: MediaStream | null; signal: Signal } {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [sig, setSig] = useState<Signal>('no-signal');
  useEffect(() => {
    const media = globalThis.navigator?.mediaDevices;
    if (!on || !media?.getUserMedia) return;
    let gone = false, opening = false;
    let current: MediaStream | null = null, counter: MediaStreamTrack | null = null;
    let track: Track = 'none', lastFrameAt: number | null = null, failedAt: number | null = null;
    // Without a frame reader (not Chromium), a card that is open counts as coming through.
    let counted = false;

    const drop = () => {
      counter?.stop(); counter = null;
      current?.getTracks().forEach((t) => t.stop()); current = null;
      lastFrameAt = null;
      setStream(null);
    };
    const count = (t: MediaStreamTrack) => {
      const Reader = (globalThis as { MediaStreamTrackProcessor?: FrameReaderCtor }).MediaStreamTrackProcessor;
      counted = !!Reader;
      if (!Reader) return;
      const c = t.clone();
      counter = c;
      const frames = new Reader({ track: c }).readable.getReader();
      void (async () => {
        try {
          for (;;) {
            const { value, done } = await frames.read();
            if (done) return;
            lastFrameAt = Date.now();
            value.close();
          }
        } catch { /* the clone was stopped */ }
      })();
    };
    const open = async () => {
      if (gone || current || opening) return;
      opening = true;
      try {
        const id = pickDevice(await media.enumerateDevices(), wanted);
        if (!id) throw new Error('no capture card');
        const s = await media.getUserMedia({
          video: { deviceId: { exact: id }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (gone) { s.getTracks().forEach((t) => t.stop()); return; }
        const t = s.getVideoTracks()[0];
        current = s; track = 'live'; failedAt = null;
        t.addEventListener('ended', () => { track = 'ended'; failedAt = Date.now(); drop(); });
        count(t);
        setStream(s);
      } catch {
        track = 'none'; failedAt = Date.now();
      } finally {
        opening = false;
      }
    };
    const tick = () => {
      const now = Date.now();
      if (!current && !opening && (failedAt === null || retryDue(failedAt, now))) void open();
      if (current && !counted) lastFrameAt = now;
      setSig(signal({ track: current ? track : 'none', lastFrameAt, now }));
    };
    const arrived = () => { if (!current) { failedAt = null; void open(); } };
    media.addEventListener('devicechange', arrived);
    void open();
    const timer = setInterval(tick, 500);
    return () => {
      gone = true;
      clearInterval(timer);
      media.removeEventListener('devicechange', arrived);
      drop();
      setSig('no-signal');
    };
  }, [on, wanted]);
  return { stream, signal: sig };
}
