// Interactive Three.js 3D Shaniwar Wada canvas component.
import { useEffect, useRef, type CSSProperties } from 'react';
import { createHeroScene, type WadaColorway, type WadaView } from './wada-hero3d.mjs';

export function Wada3DCanvas({
  colors = 'four',
  view = 'low',
  dropIn = false,
  sweepKey,
  focusStyle,
  style,
}: {
  colors?: WadaColorway;
  view?: WadaView;
  dropIn?: boolean;
  sweepKey?: string | number;
  focusStyle?: CSSProperties;
  style?: CSSProperties;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ setView: (v: WadaView) => void; triggerSweep: () => void; dispose: () => void } | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    // Skip WebGL inside tiny Console iframe thumbnails to avoid GPU context-limit exhaustion
    const inIframe = (() => { try { return window.self !== window.top; } catch { return true; } })();
    if (inIframe && (el.clientWidth || 0) < 480) return;
    const ctrl = createHeroScene(el, { colors, view, dropIn, focus: focusStyle ? focusRef.current ?? undefined : undefined });
    sceneRef.current = ctrl;
    return () => {
      ctrl?.dispose();
      sceneRef.current = null;
    };
  }, [colors, dropIn, !!focusStyle]);

  useEffect(() => {
    sceneRef.current?.setView(view);
  }, [view, focusStyle?.left, focusStyle?.top, focusStyle?.width, focusStyle?.height]);

  useEffect(() => {
    if (sweepKey !== undefined) sceneRef.current?.triggerSweep();
  }, [sweepKey]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: 'transparent', ...style }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      {focusStyle && <div ref={focusRef} style={{ position: 'absolute', pointerEvents: 'none', ...focusStyle }} />}
    </div>
  );
}
