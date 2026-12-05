// The sound desk's one engine (23 Oct): every pad and every announcement on
// this console goes through it, so moving between the Stage page and the
// Sound page never stops the music. One per page, made on the first press:
// the browser lets sound start only from a press.
//
// The music plays on its own bus under the master; an announcement on
// another. While an announcement plays the music dips to a fifth and comes
// back after; the stage is told its words as it starts and when it ends, so
// the screens show the language being spoken (the organiser, 23 Oct).
import { PADS, tracksFor, type Track } from './sound.ts';
import type { PaPart, Press } from '../../../stage-rules.ts';

/** How far the music dips under an announcement. */
export const DUCK = 0.2;

/**
 * What the stage is told when an announcement starts: its words, which replace
 * any up -- one press, so an old one's words can never land after a new one's
 * (the final review, 23 Oct).
 */
export const paPresses = (_onePlaying: boolean, captions: boolean): 'pa'[] => (captions ? ['pa'] : []);

/** The words on the screens start off (the organiser, 23 Oct: "can we stop showing captions"); the Sound page has the switch. */
export const CAPTIONS_FIRST = false;

/** The track a pad plays after this one, by its mode; null when it stops. */
export function nextIndex(mode: 'once' | 'playlist' | 'repeat', i: number, count: number): number | null {
  if (count <= 0 || mode === 'once') return null;
  return mode === 'repeat' ? i : (i + 1) % count;
}

export type PaToPlay = { id: string; title: string; src: string; parts: PaPart[]; length: number };
export type Send = (p: Press) => Promise<boolean> | Promise<unknown> | void;
export type EngineState = {
  /** The pads sounding now (one, or two for the moment one fades under the next). */
  playing: number[];
  /** Each pad's chosen track, by its place in the pad's list. */
  chosen: Record<number, number>;
  /** Per-pad continuous loop override (defaults to true for Break Bed 4 and Lunch Bed 6). */
  loop: Record<number, boolean>;
  /** Per-pad volume 0..100 (defaults to pad.vol). */
  padVol: Record<number, number>;
  /** The announcement playing, by id. */
  pa: string | null;
  master: number;
  /** The pad the stage's last move suggests: lit, never played. */
  suggested: number | null;
  music: Track[];
  /** Whether an announcement's words go up on the screens while it plays. */
  captions: boolean;
};

type Sounding = { n: number; idx: number; el: HTMLAudioElement; gain: GainNode };
const KEY = 'df26-sound';
const DEFAULT_LOOP: Record<number, boolean> = { 4: true, 6: true };

function saved(): { master: number; chosen: Record<number, number>; loop: Record<number, boolean>; padVol: Record<number, number>; captions: boolean } {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      master: typeof o.master === 'number' ? Math.min(1, Math.max(0, o.master)) : 0.85,
      chosen: o.chosen && typeof o.chosen === 'object' ? o.chosen : {},
      loop: { ...DEFAULT_LOOP, ...(o.loop && typeof o.loop === 'object' ? o.loop : {}) },
      padVol: o.padVol && typeof o.padVol === 'object' ? o.padVol : {},
      captions: typeof o.captions === 'boolean' ? o.captions : CAPTIONS_FIRST,
    };
  } catch { return { master: 0.85, chosen: {}, loop: { ...DEFAULT_LOOP }, padVol: {}, captions: CAPTIONS_FIRST }; }
}

const first = saved();
let state: EngineState = { playing: [], chosen: first.chosen, loop: first.loop, padVol: first.padVol, pa: null, master: first.master, suggested: null, music: [], captions: first.captions };
const listeners = new Set<() => void>();
const set = (next: Partial<EngineState>) => { state = { ...state, ...next }; listeners.forEach((f) => f()); };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ master: state.master, chosen: state.chosen, loop: state.loop, padVol: state.padVol, captions: state.captions })); } catch { /* the page still plays */ } };

let ac: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, paBus: GainNode;
const sounding = new Map<number, Sounding>();
let pa: { id: string; el: HTMLAudioElement; send: Send; shown: boolean } | null = null;
/** The stage hears the announcements' presses in the order they were made. */
let said: Promise<unknown> = Promise.resolve();
const tell = (send: Send, p: Press) => { said = said.then(() => send(p)).catch(() => {}); };

function ctx(): AudioContext {
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain(); master.gain.value = state.master; master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.connect(master);
    paBus = ac.createGain(); paBus.connect(master);
  }
  void ac.resume();
  return ac;
}

function ramp(g: GainNode, to: number, ms: number) {
  const a = ctx(), now = a.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(g.gain.value, now);
  if (ms <= 0) g.gain.setValueAtTime(to, now); else g.gain.linearRampToValueAtTime(to, now + ms / 1000);
}

/** A sound, wired into its bus. The bus is named, not passed: the buses exist only once the context does. */
function route(src: string, to: 'music' | 'pa', level: number): { el: HTMLAudioElement; gain: GainNode } {
  const a = ctx();
  const bus = to === 'music' ? musicBus : paBus;
  const el = new Audio(src);
  el.preload = 'auto';
  const gain = a.createGain(); gain.gain.value = level;
  a.createMediaElementSource(el).connect(gain); gain.connect(bus);
  return { el, gain };
}

function stopPad(n: number, ms: number) {
  const s = sounding.get(n);
  if (!s) return;
  sounding.delete(n);
  set({ playing: [...sounding.keys()] });
  ramp(s.gain, 0, ms);
  setTimeout(() => { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); }, ms + 50);
}

function padVolume(n: number): number {
  const pad = PADS.find((p) => p.n === n);
  const v = state.padVol[n];
  return (typeof v === 'number' ? Math.min(100, Math.max(0, v)) : (pad?.vol ?? 100)) / 100;
}

function padLoop(n: number): boolean {
  const pad = PADS.find((p) => p.n === n);
  return state.loop[n] ?? pad?.mode === 'repeat';
}

function startPad(n: number, idx: number, fadeIn: boolean) {
  const pad = PADS.find((p) => p.n === n);
  const list = tracksFor(n, state.music);
  if (!pad || !list.length) return;
  const track = list[idx % list.length];
  const vol = padVolume(n);
  const { el, gain } = route(`/sound/${track.file}`, 'music', fadeIn && pad.fadeIn ? 0 : vol);
  el.loop = padLoop(n);
  const s: Sounding = { n, idx: idx % list.length, el, gain };
  sounding.set(n, s);
  set({ playing: [...sounding.keys()] });
  el.onended = () => {
    if (sounding.get(n) !== s) return;
    sounding.delete(n);
    const next = nextIndex(pad.mode, s.idx, list.length);
    if (next === null) set({ playing: [...sounding.keys()] }); else startPad(n, next, false);
  };
  void el.play().catch(() => { if (sounding.get(n) === s) stopPad(n, 0); });
  if (fadeIn && pad.fadeIn) ramp(gain, vol, pad.fadeIn);
}

function finishPa() {
  const was = pa;
  pa = null;
  set({ pa: null });
  if (musicBus) ramp(musicBus, 1, 1000);
  if (was?.shown) tell(was.send, { do: 'clear-pa' });
}

export const engine = {
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  state: () => state,
  setMusic(music: Track[]) { set({ music }); },
  suggest(n: number | null) { if (n !== state.suggested) set({ suggested: n }); },

  /** A pad pressed: it starts and the others fade, or, playing, it fades; with `next`, its next track is chosen. */
  pad(n: number, opts: { next?: boolean } = {}) {
    const list = tracksFor(n, state.music);
    if (!list.length) return;
    if (opts.next) {
      set({ chosen: { ...state.chosen, [n]: ((state.chosen[n] ?? 0) + 1) % list.length } });
      keep();
      return;
    }
    const pad = PADS.find((p) => p.n === n);
    if (sounding.has(n)) { stopPad(n, pad?.fadeOut ?? 1500); return; }
    for (const other of [...sounding.keys()]) stopPad(other, PADS.find((p) => p.n === other)?.fadeOut ?? 1500);
    startPad(n, state.chosen[n] ?? 0, true);
    if (state.suggested === n) set({ suggested: null });
  },
  /** Whether an announcement's words go up on the screens (off unless turned on, the organiser, 23 Oct). */
  setCaptions(on: boolean) { set({ captions: on }); keep(); },
  /** A pad's track chosen from its list; used the next time it is pressed. */
  choose(n: number, idx: number) { set({ chosen: { ...state.chosen, [n]: idx } }); keep(); },
  /** Toggle continuous looping for a pad (live-updates if currently playing). */
  setPadLoop(n: number, on: boolean) {
    const s = sounding.get(n);
    if (s) s.el.loop = on;
    set({ loop: { ...state.loop, [n]: on } });
    keep();
  },
  /** Set a pad's individual volume 0..100 (live-ramps if currently playing). */
  setPadVol(n: number, vol: number) {
    const clamped = Math.round(Math.min(100, Math.max(0, vol)));
    set({ padVol: { ...state.padVol, [n]: clamped } });
    const s = sounding.get(n);
    if (s) ramp(s.gain, clamped / 100, 100);
    keep();
  },
  setMaster(v: number) {
    const m = Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    if (master) ramp(master, m, 100);
    set({ master: m });
    keep();
  },
  /** The music fades out; an announcement keeps going (it has its own Stop). */
  fadeAll() { for (const n of [...sounding.keys()]) stopPad(n, PADS.find((p) => p.n === n)?.fadeOut ?? 1500); },
  /** Everything stops at once, the announcement's words with it. */
  stopAll() {
    for (const n of [...sounding.keys()]) stopPad(n, 0);
    if (pa) { pa.el.pause(); finishPa(); }
  },
  volume(step: 1 | -1) {
    const m = Math.round(Math.min(1, Math.max(0, state.master + step * 0.05)) * 100) / 100;
    if (master) ramp(master, m, 100);
    set({ master: m });
    keep();
  },

  /** An announcement: the one playing stops, the music dips, the screens are told its words. */
  playPa(item: PaToPlay, send: Send) {
    ctx();
    // The one playing just stops: the new one's words replace its own on the stage.
    if (pa) { pa.el.pause(); pa = null; }
    const { el } = route(item.src, 'pa', 1);
    const me = { id: item.id, el, send, shown: false };
    pa = me;
    set({ pa: item.id });
    ramp(musicBus, DUCK, 300);
    el.onended = () => { if (pa === me) finishPa(); };
    void el.play().then(() => {
      // Its words go up only if it is still the one playing when its sound starts.
      if (pa === me) for (const p of paPresses(false, state.captions)) { me.shown = true; tell(send, { do: p, title: item.title, parts: item.parts, length: item.length }); }
    }).catch(() => { if (pa === me) finishPa(); });
  },
  stopPa() { if (pa) { pa.el.pause(); finishPa(); } },
};
