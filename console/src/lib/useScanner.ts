import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/**
 * The camera and its read loop, shared by the Door and the ID card bunches.
 *
 * The camera runs from the moment the screen opens. The one permission
 * question is asked the first time, and after that yes it simply comes on: a
 * volunteer with a card in one hand has no spare one for a button. Each read
 * goes to `onRead`; while `paused` is set the camera keeps running but reads
 * nothing, so a card still in frame is not read twice behind somebody's back.
 * `viewKey` is whatever unmounts the video element when it changes (the
 * Door's full-screen result), so the stream is attached again when it is back.
 */
export function useScanner(onRead: (text: string) => Promise<void> | void, paused: { current: boolean }, viewKey: unknown) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const alive = useRef(true);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState(false);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setScanning(false);
  }, []);

  const start = useCallback(async () => {
    setCameraError(false);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      // The permission prompt can outlast the screen: somebody who has moved
      // on must not be left with a camera running that no button can stop.
      if (!alive.current) { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s;
      setScanning(true);
    } catch {
      setCameraError(true);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    if (!stream.current) void start();
    return () => { alive.current = false; };
  }, [start]);

  // The video element only exists once the camera view renders.
  useEffect(() => {
    if (scanning && video.current && stream.current && video.current.srcObject !== stream.current) {
      video.current.srcObject = stream.current;
      video.current.play().catch(() => {});
    }
  }, [scanning, viewKey]);

  useEffect(() => stop, [stop]);

  // The read loop: the browser's own detector where there is one (Chrome on
  // Android), jsQR on a canvas everywhere else (iPhones included).
  useEffect(() => {
    if (!scanning) return;
    const Detector = (window as any).BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null;
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      const v = video.current;
      if (v && v.readyState >= 2 && !paused.current) {
        try {
          if (detector) {
            const codes = await detector.detect(v);
            if (codes[0]?.rawValue) await onRead(codes[0].rawValue);
          } else if (canvas.current) {
            const c = canvas.current;
            const w = Math.min(640, v.videoWidth);
            const h = Math.round((v.videoHeight / v.videoWidth) * w);
            c.width = w; c.height = h;
            const ctx = c.getContext('2d', { willReadFrequently: true })!;
            ctx.drawImage(v, 0, 0, w, h);
            const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            if (hit?.data) await onRead(hit.data);
          }
        } catch { /* a frame that fails to decode is just the next frame */ }
      }
      setTimeout(tick, 200);
    };
    tick();
    return () => { cancelled = true; };
  }, [scanning, onRead, paused]);

  return { video, canvas, scanning, cameraError, start, stop };
}
