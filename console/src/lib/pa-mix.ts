// An announcement made on the Sound page, put together the way the organiser's
// PA tool puts its own together (23 Oct): the station first, the chime, each
// language Gemini spoke, through the hall's PA echo, with the crowd and a horn
// down the platform. The sound itself is the tool's -- chimeBuf, impulse,
// paChain, ambience, hornBlast and wavBytes are its functions, typed -- so a
// new announcement sounds like the 26 already recorded. partsFor (sound.ts)
// says where each language starts, from the same timeline.
import { partsFor, PA_PREROLL } from './sound.ts';
import type { PaPart } from '../../../stage-rules.ts';

const SR = 48000;
/** The tool's levels, as the organiser left them: volume 90, PA 50, ambience 10, horn 52. */
const LEVEL = { vol: 0.9, pa: 0.5, amb: 0.1, horn: 0.52 };
const AMB_LVL = { roar: 0.27, babble: 0.27, rumble: 0.53, horn: 0.088 };

function rng(seed: number) {
  let x = (seed >>> 0) || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
const hash = (str: string) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(ac: BaseAudioContext): AudioBuffer {
  const had = noiseCache.get(ac);
  if (had) return had;
  const len = Math.floor(ac.sampleRate * 7), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0), r = rng(987654);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  noiseCache.set(ac, b);
  return b;
}

let builtinChime: AudioBuffer | null = null;
/** The four-note station chime, drawn rather than recorded. */
export async function chimeBuf(): Promise<AudioBuffer> {
  if (builtinChime) return builtinChime;
  const oc = new OfflineAudioContext(1, Math.ceil(SR * 2.6), SR);
  ([[523.25, 0], [659.25, 0.32], [783.99, 0.64], [1046.5, 0.96]] as const).forEach(([f, dt], i, a) => {
    const hold = i === a.length - 1 ? 1.5 : 0.85;
    ([[1, 1], [2.76, 0.25], [5.4, 0.08]] as const).forEach(([mul, amp]) => {
      const o = oc.createOscillator(), g = oc.createGain();
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, dt); g.gain.linearRampToValueAtTime(amp * 0.45, dt + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, dt + hold / (mul > 1 ? mul * 0.8 : 1));
      o.connect(g); g.connect(oc.destination); o.start(dt); o.stop(dt + hold + 0.1);
    });
  });
  builtinChime = await oc.startRendering();
  return builtinChime;
}

function impulse(ac: BaseAudioContext, secs: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * secs), ir = ac.createBuffer(2, len, ac.sampleRate);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = rnd() * Math.pow(1 - i / len, 2.6) * (i < ac.sampleRate * 0.012 ? 0.2 : 1); }
  return ir;
}

/** The hall's PA: band-limited, a presence lift, compressed, a room and a slap echo. */
function paChain(ac: BaseAudioContext, dest: AudioNode, amount: number): AudioNode {
  const input = ac.createGain();
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 150 + amount * 180;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 10000 - amount * 5000;
  const pk = ac.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2200; pk.Q.value = 0.9; pk.gain.value = amount * 4;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
  const dry = ac.createGain(); dry.gain.value = 1 - amount * 0.25;
  const conv = ac.createConvolver(); conv.buffer = impulse(ac, 1.3 + amount * 1.3); const wet = ac.createGain(); wet.gain.value = amount * 0.5;
  const dl = ac.createDelay(1); dl.delayTime.value = 0.13; const fb = ac.createGain(); fb.gain.value = amount * 0.25; const dlo = ac.createGain(); dlo.gain.value = amount * 0.3;
  input.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(comp);
  comp.connect(dry); dry.connect(dest); comp.connect(conv); conv.connect(wet); wet.connect(dest);
  comp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(dlo); dlo.connect(dest);
  return input;
}

function hornBlast(ac: BaseAudioContext, dest: AudioNode, at: number, r: () => number) {
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 200;
  const env = ac.createGain(); env.gain.setValueAtTime(0, at);
  const dl = ac.createDelay(1); dl.delayTime.value = 0.27; const dg = ac.createGain(); dg.gain.value = 0.3;
  lp.connect(hp); hp.connect(env); env.connect(dest); env.connect(dl); dl.connect(dg); dg.connect(dest);
  const pitch = 0.94 + r() * 0.12, blasts: [number, number][] = r() < 0.55 ? [[0, 0.5], [0.7, 1.6]] : [[0, 1.9]];
  const stopAt = at + blasts[blasts.length - 1][0] + blasts[blasts.length - 1][1] + 0.1;
  for (const [f, w] of [[311, 1], [370, 0.9], [466, 0.45]]) for (const det of [-5, 5]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f * pitch; o.detune.value = det; g.gain.value = w;
    o.connect(g); g.connect(lp); o.start(at); o.stop(stopAt);
  }
  for (const [s, len] of blasts) {
    env.gain.setValueAtTime(0, at + s); env.gain.linearRampToValueAtTime(AMB_LVL.horn, at + s + 0.08);
    env.gain.setValueAtTime(AMB_LVL.horn, at + s + len - 0.18); env.gain.linearRampToValueAtTime(0, at + s + len);
  }
}

/** The station under it all: the hall's roar, a murmur of voices, a train passing, a horn or two. */
function ambience(ac: BaseAudioContext, dest: AudioNode, t0: number, dur: number, crowd: number, horn: number, seed: number) {
  const r = rng(seed), out = ac.createGain(), end = t0 + dur;
  out.connect(dest);
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(1, t0 + 0.9); out.gain.setValueAtTime(1, Math.max(t0 + 0.9, end - 1.4)); out.gain.linearRampToValueAtTime(0, end);
  const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf(ac); s.loop = true; s.start(t0, r() * 6); s.stop(end + 0.1); return s; };
  const filt = (type: BiquadFilterType, f: number, q?: number) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const crowdG = ac.createGain(); crowdG.gain.value = crowd; crowdG.connect(out);
  { const g = ac.createGain(); g.gain.value = AMB_LVL.roar; noise().connect(filt('lowpass', 420)).connect(g).connect(crowdG); }
  for (const [f, q, lvl] of [[480, 1.1, 1], [1200, 1.5, 0.7], [2500, 2, 0.35]]) {
    const g = ac.createGain(); g.gain.setValueAtTime(0, t0);
    let t = t0;
    while (t < end) { g.gain.linearRampToValueAtTime(AMB_LVL.babble * lvl * (0.35 + 0.65 * r()), t); t += 0.1 + r() * 0.32; }
    noise().connect(filt('bandpass', f, q)).connect(g).connect(crowdG);
  }
  {
    const g = ac.createGain(), peak = t0 + dur * (0.3 + 0.4 * r());
    g.gain.setValueAtTime(AMB_LVL.rumble * 0.25, t0); g.gain.linearRampToValueAtTime(AMB_LVL.rumble, peak); g.gain.linearRampToValueAtTime(AMB_LVL.rumble * 0.3, end);
    noise().connect(filt('lowpass', 120)).connect(g).connect(crowdG);
  }
  const hornG = ac.createGain(); hornG.gain.value = horn; hornG.connect(out);
  if (dur > 5) { const times = dur > 28 ? [0.12 + 0.18 * r(), 0.58 + 0.2 * r()] : [0.2 + 0.45 * r()]; times.forEach((f) => hornBlast(ac, hornG, t0 + dur * f, r)); }
}

/** A rendered buffer as a 16-bit WAV file. */
export function wavBytes(buf: AudioBuffer): ArrayBuffer {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const d = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, d[c][i])); out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2; }
  return out.buffer;
}

/** Gemini's audio as a buffer: a WAV or MP3 decodes as it is; raw PCM (audio/L16;rate=24000) is 16-bit little-endian. */
async function decodeClip(ac: BaseAudioContext, audio: string, mime: string): Promise<AudioBuffer> {
  const bin = atob(audio), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const riff = bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70;
  if (riff || /wav|mpeg|mp3|ogg/i.test(mime)) {
    try { return await ac.decodeAudioData(bytes.buffer.slice(0)); } catch { /* raw PCM after all */ }
  }
  const rate = +((/rate=(\d+)/.exec(mime) ?? [])[1] ?? 24000), n = bytes.length >> 1;
  const buf = ac.createBuffer(1, n, rate), chan = buf.getChannelData(0), dv = new DataView(bytes.buffer);
  for (let i = 0; i < n; i++) chan[i] = dv.getInt16(i * 2, true) / 32768;
  return buf;
}

export type Clip = { lang: 'en' | 'gu' | 'hi'; audio: string; mime: string; text: string };

/** The clips Gemini spoke, put together as one announcement: the WAV, and where each language starts in it. */
export async function mixAnnouncement(clips: Clip[], seed = 'announcement'): Promise<{ wav: ArrayBuffer; parts: PaPart[]; length: number }> {
  const scratch = new OfflineAudioContext(1, 1, SR);
  const bufs = await Promise.all(clips.map((c) => decodeClip(scratch, c.audio, c.mime)));
  const chime = await chimeBuf();
  const { parts, length } = partsFor(clips.map((c, i) => ({ lang: c.lang, seconds: bufs[i].duration, text: c.text })), chime.duration);
  const oc = new OfflineAudioContext(2, Math.ceil(SR * length), SR);
  const m = oc.createGain(); m.gain.value = LEVEL.vol; m.connect(oc.destination);
  const input = paChain(oc, m, LEVEL.pa);
  ambience(oc, m, 0, length - 0.3, LEVEL.amb, LEVEL.horn, hash(seed));
  const at = [0, ...parts.slice(1).map((p) => p.at)];
  [chime, ...bufs].forEach((b, i) => {
    const s = oc.createBufferSource(); s.buffer = b; s.connect(input);
    s.start(i === 0 ? PA_PREROLL + 0.05 : at[i]);
  });
  return { wav: wavBytes(await oc.startRendering()), parts, length };
}
