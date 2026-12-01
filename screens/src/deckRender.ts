// Drawing a deck's page with pdf.js. A deck is fetched once by its versioned
// address and kept on the machine (Cache Storage where the page may use it,
// memory otherwise), so a slide still draws when the venue's internet is down.
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;
const CACHE = 'df26-decks';
const docs = new Map<string, Promise<PDFDocumentProxy>>();

async function bytes(url: string): Promise<ArrayBuffer> {
  try {
    const c = await caches.open(CACHE);
    const hit = await c.match(url);
    if (hit) return await hit.arrayBuffer();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`deck ${res.status}`);
    await c.put(url, res.clone());
    return await res.arrayBuffer();
  } catch (e) {
    // No Cache Storage here (an insecure page, or the app's own scheme): fetch, and keep it in memory below.
    if (typeof caches !== 'undefined' && !(e instanceof TypeError)) throw e;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`deck ${res.status}`);
    return await res.arrayBuffer();
  }
}

/** The deck at an address, loaded once and kept. */
export function loadDeck(url: string): Promise<PDFDocumentProxy> {
  let p = docs.get(url);
  if (!p) {
    p = bytes(url).then((b) => getDocument({ data: new Uint8Array(b) }).promise);
    p.catch(() => docs.delete(url));
    docs.set(url, p);
  }
  return p;
}

export { drawPage } from './deckDraw.ts';
