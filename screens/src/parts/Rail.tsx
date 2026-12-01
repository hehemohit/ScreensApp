// The rail scenery, from the organisers' three drawings (17 Oct): the overhead
// wires on their masts, the track, and the DevFest Express under them with its
// pantographs up. A band of it across a screen, the wires and track tiled so a
// whole number of tiles fills the width -- the ring's canvas is a loop, and a
// tile cut short would show as a seam where its ends meet.
import type { CSSProperties } from 'react';
import wires from '../art/rail-wires.svg';
import track from '../art/rail-track.svg';
import express from '../art/express-east.svg';
import { useCalm } from './Motion.tsx';

/** One lap of the ring takes this long: about the pace of the screensaver's crossing. */
export const LAP_MS = 9000;

// The drawings' own sizes, and where in each the train meets the line.
const WIRES_W = 3801, WIRES_H = 300.77;
/** The contact wire's height in the wires drawing: the pantographs touch it. */
const CONTACT_Y = 66;
const TRACK_W = 1970.63, TRACK_H = 13.693;
const TRAIN_W = 1459.438, TRAIN_H = 206.995;

/** Width over height of the new train. */
export const EXPRESS_RATIO = TRAIN_W / TRAIN_H;

/**
 * Where everything sits in a band `band` tall: the train is as tall as the gap
 * from the rails up to the contact wire, and the masts stand on the ground the
 * track is laid on. Exported for the test.
 */
export function railLayout(band: number) {
  // The band is the wires drawing from its top to its ground, then the track under it.
  // wiresH = WIRES_H * s and trainH = (WIRES_H - CONTACT_Y) * s; the track is drawn at the train's own scale.
  const per = WIRES_H + ((WIRES_H - CONTACT_Y) * TRACK_H) / TRAIN_H;
  const s = band / per;
  const wiresH = WIRES_H * s;
  const trainH = (WIRES_H - CONTACT_Y) * s;
  const trackH = (TRACK_H / TRAIN_H) * trainH;
  return { wiresH, trainH, trainW: trainH * EXPRESS_RATIO, trackH, wiresTileW: WIRES_W * s, trackTileW: (TRACK_W / TRAIN_H) * trainH };
}

/** The band a train `trainH` tall needs: railLayout turned round. */
export const bandFor = (trainH: number): number =>
  (trainH * (WIRES_H + ((WIRES_H - CONTACT_Y) * TRACK_H) / TRAIN_H)) / (WIRES_H - CONTACT_Y);

/** A tile width that goes a whole number of times into `W`. */
export const tileFor = (W: number, natural: number): number => W / Math.max(1, Math.round(W / natural));

/**
 * The band: wires and track across `W`, its foot at `bottom`, and -- when
 * `train` -- the Express running it eastwards. On a `loop` (the ring) it laps,
 * drawn twice a lap apart so it comes on at the start as it runs off the end;
 * on a flat screen (a TV) it crosses once, in from the left and out at the
 * right. In calm the train stands a third of the way along.
 */
export function Rail({ W, band, bottom, train, wired = true, loop = true, delay = 0, ms = LAP_MS }: {
  W: number; band: number; bottom: number; train: boolean; wired?: boolean; loop?: boolean;
  /** For a crossing: when it sets off, and how long it takes. */
  delay?: number; ms?: number;
}) {
  const calm = useCalm();
  const g = railLayout(band);
  const tiled = (src: string, tileW: number, h: number): CSSProperties => ({
    backgroundImage: `url(${src})`, backgroundRepeat: 'repeat-x', backgroundSize: `${tileFor(W, tileW)}px ${h}px`,
  });
  const run = { ['--lap' as string]: `${W}px`, ['--ms' as string]: `${LAP_MS}ms` } as CSSProperties;
  return (
    <div className="abs m-fade" style={{ left: 0, top: bottom - band, width: W, height: band, overflow: 'hidden', pointerEvents: 'none' }}>
      {wired && <div className="abs" style={{ left: 0, top: 0, width: W, height: g.wiresH, ...tiled(wires, g.wiresTileW, g.wiresH) }} />}
      {train && (loop || calm) && [0, -W].map((x) => (
        <img key={x} src={express} alt="" width={Math.round(g.trainW)} height={Math.round(g.trainH)} className={calm ? undefined : 'tr-lap'}
          style={{ position: 'absolute', left: x + (calm ? W / 3 : 0), top: g.wiresH - g.trainH, ...run }} />
      ))}
      {train && !loop && !calm && (
        <img src={express} alt="" width={Math.round(g.trainW)} height={Math.round(g.trainH)} className="tr-cross"
          style={{ position: 'absolute', left: 0, top: g.wiresH - g.trainH, ['--from' as string]: `${-Math.round(g.trainW)}px`, ['--to' as string]: `${W}px`, ['--ms' as string]: `${ms}ms`, ['--d' as string]: `${delay}ms` } as CSSProperties} />
      )}
      <div className="abs" style={{ left: 0, top: g.wiresH, width: W, height: g.trackH, ...tiled(track, g.trackTileW, g.trackH) }} />
    </div>
  );
}
