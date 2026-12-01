// node --test test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amsFor, pageFor, settle, BUILT_IN_AMS, CONSOLE_PAGE, cardChoices, consoleRoute, mayUseCamera, replaceWindow, switchAct } from './config.mjs';

const PIN = '482913';

test('local built-in AMS needs no PIN, while remote AMS requires a 6-digit PIN', () => {
  const local = settle({ screen: 'tv' });
  assert.equal(local.ok, true);
  assert.equal(local.pin, '000000');
  assert.equal(settle({ screen: 'tv', ams: 'https://ams.example.com' }).ok, false);
  assert.match(settle({ screen: 'tv', ams: 'https://ams.example.com' }).why, /PIN/);
  assert.equal(settle({ screen: 'tv', ams: 'https://ams.example.com', pin: '12' }).ok, false);
  assert.equal(settle({ screen: 'tv', ams: 'https://ams.example.com', pin: '12ab' }).ok, false);
  assert.equal(settle({ screen: 'tv', ams: 'https://ams.example.com', pin: '1234' }).ok, false);
  assert.equal(settle({ screen: 'tv', ams: 'https://ams.example.com', pin: '1234567' }).ok, false);
  assert.equal(settle({ pin: PIN }).why, 'Pick which screen this machine is.');
});

test('the PIN and the screen are the whole set-up, and AMS is built in', () => {
  const s = settle({ screen: 'tv', pin: ` ${PIN} ` });
  assert.equal(s.ok, true);
  assert.equal(s.pin, PIN);
  assert.equal(s.ams, BUILT_IN_AMS);
  assert.equal(s.controls, 'http://127.0.0.1:4314');
  assert.equal(s.dualConsole, true);
  assert.equal(settle({ screen: 'tv', pin: PIN, dualConsole: false }).dualConsole, false);
  assert.equal(settle({ screen: 'lobby', pin: PIN }).ok, false);
  assert.equal(settle({}).ok, false);
});

test('the page carries nothing: no key, and never the PIN; silent in preview', () => {
  const live = settle({ screen: 'speaker', pin: PIN, calm: true, mode: 'live' });
  assert.equal(pageFor(live), 'app://screens/speaker?calm=1');
  assert.equal(pageFor(settle({ screen: 'speaker', pin: PIN })), 'app://screens/speaker?preview=1');
});

test('an old set-up, with a key in its link, asks to be set up again', () => {
  assert.equal(settle({ link: 'https://screens.gdggandhinagar.dev/wall#k=AbCdEfGhIjKlMnOpQrStUvWx' }).ok, false);
});

test('it starts in preview unless set up live', () => {
  assert.equal(settle({ screen: 'tv', pin: PIN }).mode, 'preview');
  assert.equal(settle({ screen: 'tv', pin: PIN, mode: 'live' }).mode, 'live');
  assert.equal(settle({ screen: 'tv', pin: PIN, mode: 'party' }).mode, 'preview');
});

test('a typed AMS address wins, and its console is worked out from it', () => {
  const s = settle({ screen: 'wall', pin: PIN, ams: 'http://127.0.0.1:4314' });
  assert.equal(s.ams, 'http://127.0.0.1:4314');
  assert.equal(s.controls, 'http://127.0.0.1:4314');
  assert.equal(amsFor('http://10.0.0.5:4314/x', null), 'http://10.0.0.5:4314');
  assert.equal(amsFor('nope', null), null);
  assert.equal(settle({ screen: 'wall', pin: PIN, ams: 'nope' }).ok, false);
});

test('the controls are where the console is, unless typed', () => {
  assert.equal(settle({ screen: 'tv', pin: PIN, ams: 'http://localhost:4330', controls: 'http://10.0.0.5:4314/stage' }).controls, 'http://10.0.0.5:4314');
  assert.equal(settle({ screen: 'tv', pin: PIN, controls: 'nope' }).ok, false);
});

test('the podium is a screen the app can be set up as (18 Oct)', () => {
  const s = settle({ screen: 'podium', pin: PIN });
  assert.equal(s.ok, true);
  assert.equal(pageFor(s), 'app://screens/podium?preview=1');
});

test('the welcome screen is a screen the app can be set up as', () => {
  const s = settle({ screen: 'welcome', pin: PIN });
  assert.equal(s.ok, true);
  assert.equal(pageFor(s), 'app://screens/welcome?preview=1');
});

test('a console needs no PIN, only where AMS is (22 Oct)', () => {
  const s = settle({ screen: 'console' });
  assert.equal(s.ok, true);
  assert.equal(s.role, 'console');
  assert.equal(s.ams, BUILT_IN_AMS);
  assert.equal(s.controls, 'http://127.0.0.1:4314');
  assert.equal(s.pin, '');
  assert.equal(settle({ screen: 'console', ams: 'http://127.0.0.1:4314' }).ams, 'http://127.0.0.1:4314');
  assert.equal(settle({ screen: 'tv', pin: PIN }).role, 'screen');
  assert.equal(CONSOLE_PAGE, 'app://console/');
});

test('the wall keeps the capture card it was set up with; other screens carry none', () => {
  assert.equal(settle({ screen: 'wall', pin: PIN, capture: ' USB Video: HDMI Capture ' }).capture, 'USB Video: HDMI Capture');
  assert.equal(settle({ screen: 'wall', pin: PIN }).capture, '');
  assert.equal(settle({ screen: 'tv', pin: PIN, capture: 'USB Video' }).capture, '');
  assert.equal(settle({ screen: 'console', capture: 'USB Video' }).capture, '');
});

test('the console signs in and out inside the app; the rest of /api goes to AMS', () => {
  assert.equal(consoleRoute('POST', '/api/ams/auth/app'), 'sign-in');
  assert.equal(consoleRoute('POST', '/api/ams/auth/app/pin'), 'sign-in');
  assert.equal(consoleRoute('POST', '/api/ams/auth/app/out'), 'sign-out');
  assert.equal(consoleRoute('GET', '/api/ams/auth/app'), 'api');
  assert.equal(consoleRoute('GET', '/api/ams/stage'), 'api');
  assert.equal(consoleRoute('POST', '/api/ams/stage/press'), 'api');
  assert.equal(consoleRoute('GET', '/assets/index-abc.js'), 'file');
  assert.equal(consoleRoute('GET', '/'), 'file');
});

test('only the wall\'s own page may use a camera', () => {
  const wall = settle({ screen: 'wall', pin: PIN });
  assert.equal(mayUseCamera(wall, 'app://screens/wall'), true);
  assert.equal(mayUseCamera(wall, 'app://screens/wall?calm=1'), true);
  assert.equal(mayUseCamera(wall, 'https://evil.example/'), false);
  assert.equal(mayUseCamera(wall, 'app://console/'), false);
  assert.equal(mayUseCamera(settle({ screen: 'console' }), 'app://screens/wall?preview=1'), false);
  assert.equal(mayUseCamera(settle({ screen: 'tv', pin: PIN }), 'app://screens/tv'), false);
  assert.equal(mayUseCamera(null, 'app://screens/wall'), false);
});

test('set-up never picks the webcam for the card by itself (the final review, 22 Oct)', () => {
  const picked = (list) => list.filter((o) => o.selected).map((o) => o.value);
  const two = cardChoices(['Integrated Camera', 'USB Video: HDMI Capture'], '');
  assert.deepEqual(picked(two), ['']);
  assert.equal(two[0].text, 'Pick the capture card');
  assert.equal(two.length, 3);
  assert.deepEqual(picked(cardChoices(['USB Video: HDMI Capture'], '')), ['USB Video: HDMI Capture']);
  assert.deepEqual(picked(cardChoices(['Integrated Camera', 'USB Video: HDMI Capture'], 'USB Video: HDMI Capture')), ['USB Video: HDMI Capture']);
  const gone = cardChoices(['Integrated Camera'], 'USB Video: HDMI Capture');
  assert.deepEqual(picked(gone), ['USB Video: HDMI Capture']);
  assert.equal(gone.find((o) => o.selected).text, 'USB Video: HDMI Capture (not plugged in)');
  const none = cardChoices([], '');
  assert.deepEqual(picked(none), ['']);
  assert.match(none[0].text, /plug the card in/);
});

test('a window is replaced only once the new one stands: going live quit the app (22 Oct)', () => {
  const said = [];
  const old = { isDestroyed: () => false, destroy: () => said.push('old goes') };
  const next = replaceWindow(old, () => { said.push('new stands'); return { id: 2 }; });
  assert.deepEqual(said, ['new stands', 'old goes']);
  assert.equal(next.id, 2);
  assert.equal(replaceWindow(null, () => 'first'), 'first');
  const gone = { isDestroyed: () => true, destroy: () => { throw new Error('destroyed twice'); } };
  assert.equal(replaceWindow(gone, () => 'again'), 'again');
});

// ---- the day's sound, packed (the sound desk, 23 Oct) ----------------------
import { padOf, trackName, readPaManifest, soundRel } from './sound.mjs';
import { existsSync as _exists, readFileSync as _read } from 'node:fs';

test('a music file belongs to the pad its number names', () => {
  assert.equal(padOf('10-scratchonix-drum-roll.mp3'), 10);
  assert.equal(padOf('6-ornave-chill-lamp.mp3'), 6);
  assert.equal(padOf('devfest-soundboard.html'), null);
  assert.equal(padOf('x.mp3'), null);
  assert.equal(trackName('6-ornave-chill-lamp.mp3'), 'ornave chill lamp');
  assert.equal(trackName('8-the_mountain-epic-ending.mp3'), 'the mountain epic ending');
});

test('the PA manifest: each announcement with its parts, the chime kept, the languages in their places', () => {
  const text = 'window.DEVFEST_PA_PACK=' + JSON.stringify({ items: [
    { id: 'a', title: 'Lunch is served', cat: 'food', at: '1:00 PM', file: '13-lunch-is-served.wav', duration: 44.78,
      segments: [{ t: 0, tag: 'PLATFORM', txt: 'Station ambience' }, { t: 1.25, tag: 'CHIME', txt: '♪' }, { t: 3.45, tag: 'EN', txt: 'Lunch.' }, { t: 15.55, tag: 'GU', txt: 'ભોજન.' }, { t: 29.93, tag: 'HI', txt: 'भोजन।' }] },
    { id: 'b', title: 'Found: black backpack', cat: 'general', at: '', file: null, duration: 0, segments: [] },
  ] }) + ';';
  const m = readPaManifest(text);
  assert.equal(m.items.length, 2);
  assert.deepEqual(m.items[0].parts, [{ at: 0, lang: '', text: '' }, { at: 3.45, lang: 'en', text: 'Lunch.' }, { at: 15.55, lang: 'gu', text: 'ભોજન.' }, { at: 29.93, lang: 'hi', text: 'भोजन।' }]);
  assert.equal(m.items[0].length, 44.78);
  assert.equal(m.items[1].file, null);
});

const REAL = '/home/parth/Downloads/DevFest/Sound/Announcements/devfest-pa-audio/manifest.js';
test('the organiser\'s own manifest: 28, of which 26 recorded', { skip: !_exists(REAL) }, () => {
  const m = readPaManifest(_read(REAL, 'utf8'));
  assert.equal(m.items.length, 28);
  assert.equal(m.items.filter((x) => x.file).length, 26);
  const lunch = m.items.find((x) => x.title === 'Lunch is served');
  assert.equal(lunch.parts.length, 4);
  assert.deepEqual(lunch.parts[1], { at: 3.45, lang: 'en', text: lunch.parts[1].text });
  assert.equal(lunch.length, 44.78);
});

test('only what is under /sound/ is served from it, and never a way out', () => {
  assert.equal(soundRel('/sound/pa/01.mp3'), 'pa/01.mp3');
  assert.equal(soundRel('/sound/sound.json'), 'sound.json');
  assert.equal(soundRel('/sound/../x'), null);
  assert.equal(soundRel('/sound/%2e%2e/x'), null);
  assert.equal(soundRel('/stage'), null);
  assert.equal(soundRel('/sound/'), null);
});

test('Back to preview brings a closed preview back, and only raises an open one (24 Oct)', () => {
  const screen = settle({ screen: 'tv', pin: PIN });
  // With only the console left, Ctrl+Shift+P did nothing: the screen was "already" in preview.
  assert.equal(switchAct(screen, 'preview', false), 'open');
  assert.equal(switchAct(screen, 'preview', true), 'focus');
  assert.equal(switchAct(screen, 'live', true), 'open');
  assert.equal(switchAct({ ...screen, mode: 'live' }, 'live', false), 'open');
  // A console machine has no screen of its own to bring back; nothing set up, nothing to open.
  assert.equal(switchAct(settle({ screen: 'console' }), 'preview', false), 'none');
  assert.equal(switchAct(null, 'preview', false), 'none');
});
