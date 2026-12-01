// Drawing one page of a loaded deck onto a canvas. Apart from deckRender.ts,
// which loads pdf.js, so the drawing is tested without it.
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

/**
 * Draw page `n` to fit `w` x `h`; the task, so a newer draw can cancel it.
 * Null when the slide stopped being wanted while its page loaded: the canvas
 * is left alone, because pdf.js refuses a second render on a canvas still
 * drawing the first, and the old slide would win.
 */
export async function drawPage(doc: PDFDocumentProxy, n: number, canvas: HTMLCanvasElement, w: number, h: number, wanted: () => boolean): Promise<RenderTask | null> {
  const page = await doc.getPage(n);
  if (!wanted()) return null;
  const one = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: Math.min(w / one.width, h / one.height) });
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  return page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp });
}
