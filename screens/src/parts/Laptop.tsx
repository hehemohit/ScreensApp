// The presentation laptop in the wall's slide window (the organiser, 22 Oct):
// the capture card's picture, fitted whole, never stretched or cropped.
//
// When the laptop is not coming through, the window says so in words and
// shows nothing else: never a broken-video icon, never a frozen last frame.
import { useEffect, useRef } from 'react';
import type { Signal } from '../capture.ts';

function Said({ text, floor }: { text: string; floor: number }) {
  return (
    <div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center', padding: floor }}>
      <div className="eyebrow" style={{ fontSize: Math.round(floor * 0.8), color: 'rgba(255, 255, 255, 0.72)', textAlign: 'center' }}>{text}</div>
    </div>
  );
}

export function LaptopFeed({ stream, signal, floor }: { stream: MediaStream | null; signal: Signal; floor: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.srcObject = stream;
    if (stream) void v.play().catch(() => { /* muted video: autoplay is allowed; a refusal shows as no signal */ });
  }, [stream]);
  const live = signal === 'live' && !!stream;
  return (
    <div className="abs" style={{ inset: 0, background: 'var(--dark)' }}>
      <video ref={ref} muted autoPlay playsInline disablePictureInPicture
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', transform: 'scale(1.09)', transformOrigin: 'center center', visibility: live ? 'visible' : 'hidden' }} />
      {!live && <Said text="No signal from the presentation laptop" floor={floor} />}
    </div>
  );
}

/** The window in a copy of the wall that opens no card -- the console's preview, the demo loop: what is up there, named. */
export function LaptopPanel({ floor }: { floor: number }) {
  return (
    <div className="abs" style={{ inset: 0, background: 'var(--dark)' }}>
      <Said text="Presentation laptop" floor={floor} />
    </div>
  );
}
