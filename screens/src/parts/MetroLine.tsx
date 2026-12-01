// The day as a stretch of railway along the foot of the wall (the organiser,
// 17 Oct): the overhead wires on their masts and the track, from the DevFest
// name board to the far edge, and the DevFest Express itself -- the whole
// train, pantographs on the wire -- standing where the day is along it, each
// session a stop at its place on the line. The train is the only marker: no
// line in the day's colours, no dots.
// Below the slide window, where the speaker stands, so it carries nothing that
// must be read.
import type { CSSProperties } from 'react';
import type { Board } from '@ams/stage-rules.ts';
import { sessionsOf } from '../plan.ts';
import { brandBox, type Geometry } from '../Wall.tsx';
import { at as at_ } from './Motion.tsx';
import { Rail, railLayout } from './Rail.tsx';
import { trainEast } from './Train.tsx';

/** The train comes on from this far in. */
const DRAW_FROM = 300;

/**
 * The DevFest Express on the line: waiting at the first stop before the day,
 * pulling in to the stop the day is at (and stopping), or in a break running
 * on to the next one, over and over.
 */
export type TrainOnLine = 'wait' | 'arrive' | 'run';

/**
 * Where it all goes, for a wall `g` and a day of `n` stops: the line's ends,
 * each stop, the rail band and the train on it. The train's nose stands at
 * its stop, or as near as the line's start lets it. Exported for the test.
 */
export function lineLayout(g: Geometry, n: number) {
  const top = g.S.y + g.S.h;
  const brand = brandBox(g);
  // The line starts where the DevFest name board ends.
  const x0 = brand.x + brand.w + g.pad * 2, x1 = g.W - g.pad * 2;
  const band = Math.round((g.H - top) * 0.92);
  const foot = g.H - Math.round((g.H - top - band) / 2);
  const rail = railLayout(band);
  const railY = foot - band + rail.wiresH;
  const step = n > 1 ? (x1 - x0) / (n - 1) : 0;
  const stopX = (i: number) => x0 + i * step;
  const trainW = Math.round(rail.trainW), trainH = Math.round(rail.trainH);
  const park = (i: number) => Math.max(x0, stopX(i) - trainW);
  return { x0, x1, band, foot, rail, railY, stopX, trainW, trainH, park };
}

export function MetroLine({ g, board, slug, train }: { g: Geometry; board: Board | null; slug: string | null; train?: TrainOnLine }) {
  if (!board?.agenda.length) return null;
  const day = sessionsOf(board);
  const L = lineLayout(g, day.length);
  const at = day.findIndex((s) => s.slug === slug);
  const stop = train === 'wait' ? 0 : at;
  const showTrain = !!train && stop !== -1 && (train !== 'run' || stop + 1 < day.length);
  // The rail runs a little past the first and last stops, so the train has track to stand on at either end.
  const left = L.x0 - g.pad, width = L.x1 - L.x0 + g.pad * 2;
  return (
    <div className="abs" style={{ left, top: 0, width, height: g.H, pointerEvents: 'none' }} aria-hidden>
      <Rail W={width} band={L.band} bottom={L.foot} train={false} />
      {/* The whole Express, on the rail under the wires, its nose at the stop the day is at. */}
      {showTrain && (
        <img src={trainEast} alt="" width={L.trainW} height={L.trainH} className={train === 'run' ? 'tr-run' : 'tr-arrive'}
          style={{
            position: 'absolute', left: L.park(stop) - left, top: L.railY - L.trainH,
            ...at_(DRAW_FROM + 200),
            ['--from' as string]: `${stop > 0 ? L.park(stop - 1) - L.park(stop) : -L.trainW}px`,
            ['--run' as string]: `${train === 'run' ? L.park(stop + 1) - L.park(stop) : 0}px`,
          } as CSSProperties} />
      )}
    </div>
  );
}
