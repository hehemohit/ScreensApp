import { createRoot } from 'react-dom/client';
// The site's mono face, bundled rather than fetched: the vendor's machine may lose the venue's internet.
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import './styles.css';
import { Screen } from './Screen.tsx';
import { TrainWelcomeAnimation } from './TrainWelcomeAnimation.tsx';
import { preloadArt } from './preload.ts';

// Every drawing decoded up front, so none pops in late the first time it is wanted.
void preloadArt();

const path = location.pathname.replace(/\/+$/, '');
const isWelcome = path.endsWith('/welcome') || path.endsWith('/train-welcome') || path.endsWith('/demo-animation');
const screen = path.endsWith('/wall') ? 'wall' : path.endsWith('/speaker') ? 'speaker' : path.endsWith('/tv') ? 'tv' : path.endsWith('/podium') ? 'podium' : null;

createRoot(document.getElementById('root')!).render(
  isWelcome ? <TrainWelcomeAnimation /> : screen ? <Screen screen={screen} /> : <p className="notice">This address shows nothing. The screens are at /wall, /speaker, /tv, /podium and /welcome.</p>,
);

// Production only: in development the worker would serve yesterday's code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* the page still works, it just cannot reload offline */ });
}
