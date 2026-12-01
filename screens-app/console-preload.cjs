// What the console's page needs from the app (22 Oct): where AMS is, for its
// socket (ams/ui/src/live.ts), and that it is inside the app, so its small
// copies of the screens are the app's own (ams/ui/src/lib/stage.ts). The
// token is not here: the app keeps it and adds it on the way out.
const { contextBridge } = require('electron');

const arg = (name) => process.argv.find((a) => a.startsWith(`--df26-${name}=`))?.slice(`--df26-${name}=`.length) ?? '';
contextBridge.exposeInMainWorld('df26', { ams: arg('ams'), app: true });
