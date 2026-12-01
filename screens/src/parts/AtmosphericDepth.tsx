// Atmospheric Parallax Depth Shapes (DevFest 2026)
// A modular, high-finish atmospheric background layer.
// Renders authentic Google / DevFest vector SVG brand shapes with multi-layer
// depth-of-field blur and subtle parallax drift.
// Designed for seamless rollback via ENABLE_ATMOSPHERIC_DEPTH toggle.
import type { CSSProperties } from 'react';
import { Depth } from './Depth.tsx';
import type { Box } from '../shapes.ts';

/**
 * Global feature flag for instant rollback:
 * Set to false to instantly turn off the atmospheric depth shapes without touching any other code.
 */
export const ENABLE_ATMOSPHERIC_DEPTH = true;

export interface AtmosphericDepthProps {
  W: number;
  H: number;
  keep?: Box[];
  opacity?: number;
  seed?: number;
  style?: CSSProperties;
}

/**
 * AtmosphericDepth renders a soft, ambient field of DevFest geometric shapes
 * that float with depth-of-field blur behind the primary screen content.
 * Strictly maintains 100% text legibility and avoids kept areas (e.g. rail tracks).
 */
export function AtmosphericDepth({
  W,
  H,
  keep = [],
  opacity = 0.5,
  seed = 42,
  style,
}: AtmosphericDepthProps) {
  if (!ENABLE_ATMOSPHERIC_DEPTH) return null;

  return (
    <div
      className="abs atmospheric-depth"
      aria-hidden
      style={{
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        opacity,
        overflow: 'hidden',
        ...style,
      }}
    >
      <Depth W={W} H={H} seed={seed} quiet keep={keep} />
    </div>
  );
}
