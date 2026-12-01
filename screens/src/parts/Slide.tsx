// A deck's page, drawn to fit its box on black (the event-day design, Part 3).
import { useCallback, useEffect, useRef, useState } from 'react';
import { drawPage, loadDeck } from '../deckRender.ts';

/** Decks this machine could not load: the window goes back to the laptop, and they are tried again after twenty seconds. */
export function useFailedDecks(): [ReadonlySet<string>, (url: string) => void] {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (!failed.size) return;
    const t = setTimeout(() => setFailed(new Set()), 20_000);
    return () => clearTimeout(t);
  }, [failed]);
  const fail = useCallback((url: string) => setFailed((f) => (f.has(url) ? f : new Set([...f, url]))), []);
  return [failed, fail];
}

export function Slide({ url, page, width, height, onFail }: { url: string; page: number; width: number; height: number; onFail?: (url: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    let task: { cancel: () => void } | null = null;
    loadDeck(url)
      .then((doc) => (live && ref.current ? drawPage(doc, page, ref.current, width, height, () => live) : null))
      .then((t) => {
        // Moved on while this one started: stop it, so the newer slide has the canvas.
        if (!live) { t?.cancel(); return; }
        task = t;
        return t?.promise;
      })
      // Still wanted and it failed: the deck is not on this machine. A cancelled draw is no longer wanted.
      .catch(() => { if (live) onFail?.(url); });
    return () => { live = false; task?.cancel(); };
  }, [url, page, width, height, onFail]);
  return (
    <div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center', background: '#000' }}>
      <canvas ref={ref} style={{ maxWidth: '100%', maxHeight: '100%' }} />
    </div>
  );
}
