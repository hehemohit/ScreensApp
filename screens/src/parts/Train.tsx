// The DevFest Express, the organisers' own train: their 2026 drawing (17 Oct),
// three cars with the pantographs up, facing east -- the way every train on
// these screens runs, so its GDG and DevFest lettering reads. The same train
// on the wall, the ring and the TVs. Imported, so a build names each file by
// its contents and the screens' cache never holds an old one.
import trainEast from '../art/express-east.svg';
import { useCalm } from './Motion.tsx';
import { EXPRESS_RATIO, LAP_MS, Rail, bandFor } from './Rail.tsx';

/** Width over height: the whole train. */
export const TRAIN_RATIO = EXPRESS_RATIO;

export { trainEast, LAP_MS };

/**
 * The whole train crossing a box `W` wide, nose first, left to right, once,
 * on its own stretch of line -- the wires over it and the track under it:
 * `height` tall with its wheels at `bottom`, starting `delay` ms in. Nothing
 * in calm.
 */
export function Express({ W, height, bottom, delay, ms = 7500 }: { W: number; height: number; bottom: number; delay: number; ms?: number }) {
  const calm = useCalm();
  if (calm) return null;
  return <Rail W={W} band={Math.round(bandFor(height))} bottom={bottom} train loop={false} delay={delay} ms={ms} />;
}

// The ring's lap is the Rail's own, round the whole canvas (Ring.tsx).
