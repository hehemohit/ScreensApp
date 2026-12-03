import { describe, it, expect } from 'vitest';
import { RETRY_MS, STALL_MS, captureWanted, pickDevice, retryDue, signal, type Device } from '../src/capture.ts';

const webcam: Device = { deviceId: 'cam', kind: 'videoinput', label: 'Integrated Camera' };
const card: Device = { deviceId: 'card', kind: 'videoinput', label: 'USB Video: HDMI Capture' };
const mic: Device = { deviceId: 'mic', kind: 'audioinput', label: 'USB Video: HDMI Capture' };

describe('which device is the capture card (the organiser, 22 Oct)', () => {
  it('is the one set up, by its exact name', () => {
    expect(pickDevice([webcam, card, mic], 'USB Video: HDMI Capture')).toBe('card');
  });
  it('is the only camera there is, when none was named', () => {
    expect(pickDevice([card, mic], '')).toBe('card');
  });
  it('is nothing when the one named has gone, even with a single camera left', () => {
    expect(pickDevice([card], 'Old card')).toBeNull();
  });
  it('is never the webcam left behind when the card is pulled out mid-talk', () => {
    expect(pickDevice([webcam], 'USB Video: HDMI Capture')).toBeNull();
  });
  it('is never a guess between two: the webcam is not the card', () => {
    expect(pickDevice([webcam, card], 'Old card')).toBeNull();
  });
  it('is nothing with no camera at all', () => {
    expect(pickDevice([mic], '')).toBeNull();
  });
  it('is never a microphone, whatever it is called', () => {
    expect(pickDevice([mic], 'USB Video: HDMI Capture')).toBeNull();
  });
});

describe('whether the laptop is coming through', () => {
  const now = 1_000_000;
  it('is live while frames arrive', () => {
    expect(signal({ track: 'live', lastFrameAt: now - 1000, now })).toBe('live');
  });
  it('is lost when the frames stop', () => {
    expect(STALL_MS).toBeLessThan(3000);
    expect(signal({ track: 'live', lastFrameAt: now - 3000, now })).toBe('no-signal');
  });
  it('is lost when the card goes', () => {
    expect(signal({ track: 'ended', lastFrameAt: now - 10, now })).toBe('no-signal');
  });
  it('is not live before the first frame', () => {
    expect(signal({ track: 'live', lastFrameAt: null, now })).toBe('no-signal');
    expect(signal({ track: 'none', lastFrameAt: null, now })).toBe('no-signal');
  });
});

describe('a lost card is tried again', () => {
  it('not while nothing has failed', () => {
    expect(retryDue(null, 5000)).toBe(false);
  });
  it('after three seconds, and not before', () => {
    expect(RETRY_MS).toBe(3000);
    expect(retryDue(1000, 1000 + 2999)).toBe(false);
    expect(retryDue(1000, 1000 + 3000)).toBe(true);
  });
});

describe('which screens open the card', () => {
  it('the wall, live or in the app\'s own preview window', () => {
    expect(captureWanted({ screen: 'wall', copy: false, demo: false })).toBe(true);
  });
  it('never the console\'s small copy: the console laptop has no card', () => {
    expect(captureWanted({ screen: 'wall', copy: true, demo: false })).toBe(false);
  });
  it('never the demo loop', () => {
    expect(captureWanted({ screen: 'wall', copy: false, demo: true })).toBe(false);
  });
  it('the TVs, live or in the app\'s own preview window', () => {
    expect(captureWanted({ screen: 'tv', copy: false, demo: false })).toBe(true);
  });
  it('never another screen', () => {
    expect(captureWanted({ screen: 'speaker', copy: false, demo: false })).toBe(false);
    expect(captureWanted({ screen: 'podium', copy: false, demo: false })).toBe(false);
  });
});
