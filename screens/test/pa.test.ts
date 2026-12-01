import { describe, it, expect } from 'vitest';
import { paLine, LANG_LABEL } from '../src/pa.ts';
import type { PaOnStage } from '@ams/stage-rules.ts';

// A recorded announcement's words on the screens (the sound desk, 23 Oct):
// the language being spoken, found from when it started; down by itself at the end.
const started = '2026-11-01T13:00:00+05:30';
const T = (s: number) => Date.parse(started) + s * 1000;
const pa: PaOnStage = {
  title: 'Lunch is served', started, length: 44.8,
  parts: [{ at: 0, lang: '', text: '' }, { at: 3.45, lang: 'en', text: 'Lunch is now being served.' }, { at: 15.55, lang: 'gu', text: 'બપોરનું ભોજન.' }, { at: 29.93, lang: 'hi', text: 'दोपहर का भोजन।' }],
};

describe('the PA announcement on the screens', () => {
  it('during the chime, the title alone', () => {
    expect(paLine(pa, T(1))).toEqual({ title: 'Lunch is served', lang: '', text: '' });
  });
  it('then each language as it is spoken', () => {
    expect(paLine(pa, T(4))?.lang).toBe('en');
    expect(paLine(pa, T(20))).toEqual({ title: 'Lunch is served', lang: 'gu', text: 'બપોરનું ભોજન.' });
    expect(paLine(pa, T(40))?.lang).toBe('hi');
  });
  it('nothing before it starts or after it ends, so a closed console never leaves it up', () => {
    expect(paLine(pa, T(-1))).toBeNull();
    expect(paLine(pa, T(45))).toBeNull();
    expect(paLine(null, T(4))).toBeNull();
  });
  it('names each language in its own script', () => {
    expect(LANG_LABEL).toEqual({ en: 'English', gu: 'ગુજરાતી', hi: 'हिन्दी' });
  });
});
