import { describe, it, expect } from 'vitest';
import { countdownText, clockText } from '../src/clock.ts';

describe('the countdown', () => {
  it('reads like a departure board', () => {
    expect(countdownText(4 * 60_000 + 59_000)).toBe('04:59');
    expect(countdownText(65 * 60_000)).toBe('1:05:00');
    expect(countdownText(500)).toBe('00:01');
    expect(countdownText(0)).toBe('00:00');
    expect(countdownText(-30_000)).toBe('00:00');
  });
  it('prints times on the 24-hour clock in Gandhinagar', () => {
    expect(clockText('2026-11-01T09:00:00Z')).toBe('14:30');
  });
});
