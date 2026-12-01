import { describe, it, expect } from 'vitest';
import { drawPage } from '../src/deckDraw.ts';

// A slide that changes while its page is still loading must not be drawn
// over the newer one: pdf.js refuses two renders on one canvas, and the wall
// would keep the old slide (the slides' final review, 18 Oct).
const fake = () => {
  let rendered = 0;
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({ width: 1600 * scale, height: 900 * scale }),
    render: () => { rendered += 1; return { promise: Promise.resolve(), cancel() {} }; },
  };
  const doc = { getPage: async () => page };
  const canvas = { width: 0, height: 0, getContext: () => ({}) };
  return { doc, canvas, rendered: () => rendered };
};

describe('drawing a slide', () => {
  it('draws a wanted slide to fit its box', async () => {
    const f = fake();
    const task = await drawPage(f.doc as never, 2, f.canvas as never, 800, 600, () => true);
    expect(task).not.toBeNull();
    expect(f.rendered()).toBe(1);
    expect([f.canvas.width, f.canvas.height]).toEqual([800, 450]);
  });
  it('draws nothing once the slide is no longer wanted', async () => {
    const f = fake();
    let live = true;
    const p = drawPage(f.doc as never, 2, f.canvas as never, 800, 600, () => live);
    live = false;
    expect(await p).toBeNull();
    expect(f.rendered()).toBe(0);
    expect(f.canvas.width).toBe(0);
  });
});
