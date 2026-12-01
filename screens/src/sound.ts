// Whether this browser will play the opener's sound without a click.
//
// vMix's and OBS's browser inputs allow it; a plain Chrome window on the HDMI
// path does not until somebody clicks once (or Chrome is started with
// --autoplay-policy=no-user-gesture-required). An AudioContext starts
// "suspended" exactly when that click is still owed.
import { useEffect, useState } from 'react';

export function useArmed(enabled: boolean): [boolean, () => void] {
  const [armed, setArmed] = useState(!enabled);
  useEffect(() => {
    if (!enabled) return;
    try {
      const ctx = new AudioContext();
      setArmed(ctx.state === 'running');
      void ctx.close();
    } catch { setArmed(true); }
  }, [enabled]);
  const arm = () => {
    try {
      const ctx = new AudioContext();
      void ctx.resume().finally(() => { setArmed(true); void ctx.close(); });
    } catch { setArmed(true); }
  };
  return [armed, arm];
}
