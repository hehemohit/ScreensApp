import { describe, it, expect } from 'vitest';
import { slideKey } from '../src/feed.ts';

// The speaker's clicker types Page Down and Page Up into whatever holds its receiver.
describe('the clicker\'s keys', () => {
  it('forward', () => { for (const k of ['PageDown', 'ArrowRight', ' ']) expect(slideKey(k)).toBe('next'); });
  it('back', () => { for (const k of ['PageUp', 'ArrowLeft']) expect(slideKey(k)).toBe('prev'); });
  it('nothing else', () => { for (const k of ['Enter', 'a', 'Escape', 'b', 'F5']) expect(slideKey(k)).toBeNull(); });
  it('a held button is one click, not a run through the deck', () => {
    expect(slideKey('PageDown', true)).toBeNull();
    expect(slideKey('PageUp', true)).toBeNull();
    expect(slideKey('PageDown', false)).toBe('next');
  });
});
