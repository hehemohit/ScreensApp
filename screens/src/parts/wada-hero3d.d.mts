export type WadaColorway = 'classic' | 'four' | 'blue' | 'white' | 'charcoal' | 'green' | 'red' | 'yellow' | 'sandstone';
export type WadaView = 'low' | 'front' | 'frontlow' | 'left' | 'right' | 'high' | 'bird' | 'worm' | 'gate' | 'scenery';

export function createHeroScene(
  container: HTMLElement,
  opts?: {
    view?: WadaView;
    colors?: WadaColorway;
    dropIn?: boolean;
    focus?: HTMLElement;
    isHeld?: () => boolean;
    onReady?: () => void;
  },
): { setView: (v: WadaView) => void; triggerSweep: () => void; dispose: () => void } | null;
