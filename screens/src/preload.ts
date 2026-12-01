// Every drawing the screens use, fetched and decoded before it is wanted: the
// train, the rail, the DevFest shapes. A shape first needed in a confetti
// burst, or the train on its first lap, would otherwise arrive a frame late --
// or, with the venue's internet down and the screen reloaded, not at all. The
// service worker (public/sw.js) keeps the files; this keeps them decoded.
const ART = import.meta.glob('./art/**/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Held, so the decoded images are not collected while the screen runs. */
const held: HTMLImageElement[] = [];

const CCD_ART = ['/ccd/wada-line.png', '/ccd/wada-3d-fourcolor.jpg', '/ccd/wada-3d-classic.jpg', '/ccd/orchid-pune.jpg'];

/** The art's addresses, for the test and for anything that wants to wait on them. */
export const artUrls = (): string[] => [...new Set([...Object.values(ART), ...CCD_ART])];

/** Fetch and decode every drawing; resolves when all have, or have failed (a failure only means it loads when drawn). */
export function preloadArt(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(artUrls().map((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    held.push(img);
    return img.decode().catch(() => undefined);
  })).then(() => undefined);
}
