// What the screen's page needs from the app: where AMS is, for its socket; the
// screens' PIN from the set-up (screens/src/feed.ts reads window.df26); and,
// on the wall, which capture card the presentation laptop comes in on
// (screens/src/capture.ts, 22 Oct). Nothing else crosses, and none of it
// rides in the page's address.
const { contextBridge } = require('electron');

const arg = (name) => process.argv.find((a) => a.startsWith(`--df26-${name}=`))?.slice(`--df26-${name}=`.length) ?? '';
contextBridge.exposeInMainWorld('df26', { ams: arg('ams'), pin: arg('pin'), capture: arg('capture'), label: arg('label'), app: true });
