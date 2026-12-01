import { describe, it, expect } from 'vitest';
import { previewFrom, offsetFrom, newer, who, refusalFrom, retryAfter } from '../src/feed.ts';
import { INITIAL_STAGE, type ScreenView } from '@ams/stage-rules.ts';

// Cast, not annotated: Task 10 adds `poll` to the view, and this fixture does not care about it.
const v = (version: number) => ({ stage: INITIAL_STAGE, version, screens: {}, question: null, poll: null, now: '2026-11-01T05:00:00.000Z' }) as unknown as ScreenView;

describe('the Stage screen\'s preview pass', () => {
  it('comes from the fragment, never the address', () => {
    expect(previewFrom('#p=abcDEF_123-xyz')).toBe('abcDEF_123-xyz');
    expect(previewFrom('')).toBe('');
  });
  it('and a screen\'s own link carries nothing', () => {
    expect(previewFrom('#k=OLDKEY')).toBe('');
  });
});

describe('the clock comes from AMS', () => {
  it('is AMS minus this machine, at arrival', () => {
    // The vendor's machine five minutes slow: every countdown must still end on time.
    expect(offsetFrom('2026-11-01T05:05:00.000Z', Date.parse('2026-11-01T05:00:00.000Z'))).toBe(300_000);
  });
});

describe('two messages that cross', () => {
  it('keep the newer stage', () => {
    expect(newer(null, v(3))).toBe(true);
    expect(newer(v(4), v(3))).toBe(false);
    // A settings change resends the same version: it must still land.
    expect(newer(v(4), v(4))).toBe(true);
  });
});

describe('a view kept from before, against AMS now (22 Oct)', () => {
  // The wall froze on an old talk: it held a view kept on disk at version 140, and AMS, its stage reset, counted from 1 again.
  it('the first view heard from AMS replaces a kept one, whatever its number', () => {
    expect(newer(v(140), v(3), false)).toBe(true);
  });
  it('once a view from this connection is held, the order of the messages counts again', () => {
    expect(newer(v(140), v(3), true)).toBe(false);
    expect(newer(v(4), v(5), true)).toBe(true);
  });
});

describe('who a screen says it is (19 Oct)', () => {
  it('its name and the screens\' PIN', () => {
    expect(who('wall', { pin: '482913', preview: '' })).toEqual({ headers: { 'x-screen': 'wall', 'x-screen-pin': '482913' }, auth: { screen: 'wall', pin: '482913' } });
  });
  it('or, as the Stage screen\'s preview, its name and its pass', () => {
    expect(who('ring', { pin: '', preview: 'PASS' })).toEqual({ headers: { 'x-screen': 'ring', 'x-screen-preview': 'PASS' }, auth: { preview: 'PASS' } });
  });
});

describe('what a refusal means for the screen', () => {
  it('a wrong PIN asks for the PIN again', () => { expect(refusalFrom('wrong-pin')).toBe('pin'); });
  it('no PIN set yet waits for the organiser', () => { expect(refusalFrom('no-pin')).toBe('no-pin'); });
  it('anything else AMS refused is said plainly', () => { expect(refusalFrom('unauthorised')).toBe('refused'); });
  it('a wait, or AMS blinking, is tried again', () => {
    expect(refusalFrom('wait')).toBeNull();
    expect(refusalFrom('unavailable')).toBeNull();
    expect(refusalFrom('xhr poll error')).toBeNull();
  });
});

// 21 Oct: a preview whose pass ran out was dropped by AMS, and socket.io does
// not reconnect after a server's disconnect, so it went on showing its last
// picture. A dropped screen tries again; if AMS refuses, it says so.
describe('after a disconnect', () => {
  it('AMS dropped it: try again in three seconds', () => {
    expect(retryAfter('io server disconnect')).toBe(3000);
  });
  it('the network blinked: socket.io tries again by itself', () => {
    expect(retryAfter('transport close')).toBeNull();
    expect(retryAfter('ping timeout')).toBeNull();
  });
  it('closed on purpose here: never', () => {
    expect(retryAfter('io client disconnect')).toBeNull();
  });
});

import { amsFromHash } from '../src/feed.ts';

describe('a copy of a screen in the app\'s console finds AMS from its own link (the final review, 22 Oct)', () => {
  it('reads the address the console put after the #', () => {
    expect(amsFromHash('#p=abc&ams=http%3A%2F%2F127.0.0.1%3A4314', 'app:')).toBe('http://127.0.0.1:4314');
    expect(amsFromHash('#p=abc&ams=https%3A%2F%2Fscreens.gdggandhinagar.dev%2F', 'app:')).toBe('https://screens.gdggandhinagar.dev');
  });
  it('only inside the app: a link to the screens site cannot point a screen at another AMS', () => {
    expect(amsFromHash('#p=abc&ams=https%3A%2F%2Fevil.example', 'https:')).toBe('');
  });
  it('nothing when there is none, or it is not an address', () => {
    expect(amsFromHash('#p=abc', 'app:')).toBe('');
    expect(amsFromHash('#ams=javascript%3Aalert(1)', 'app:')).toBe('');
  });
});
