// The sound desk's pieces (23 Oct): the pads, the announcements, the keys,
// and the shipped sound -- shared by the Sound page and the Sound card on the
// Stage page. The engine is one per page (lib/sound-engine.ts), so either can
// start a pad and the other shows it playing.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api, type PaMade } from '@/api';
import { engine, type Send } from '@/lib/sound-engine';
import { PADS, dueId, inRunningOrder, soundKey, suggestPad, tracksFor, upNext, type Track } from '@/lib/sound';
import type { PaPart, Stage } from '../../../stage-rules.ts';
import { Card } from '@/stage/Context';

export const useEngine = () => useSyncExternalStore(engine.subscribe, engine.state, engine.state);

/** An announcement as the list shows it: shipped with the app, or made on the page and kept in AMS. */
export type PaRow = { id: string; title: string; at: string; cat: string; src: string | null; parts: PaPart[]; length: number; made?: number };

type Shipped = { music: Track[]; pa: { id: string; title: string; at: string; cat: string; file: string | null; length: number; parts: PaPart[] }[] };
let shipped: Promise<Shipped | null> | null = null;
/** The shipped music and announcements (/sound/sound.json), once per page; null when this console has none. */
function loadShipped(): Promise<Shipped | null> {
  shipped ??= fetch('/sound/sound.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: Shipped | null) => { if (j?.music) engine.setMusic(j.music); return j; })
    .catch(() => null);
  return shipped;
}

/** Every announcement: the shipped ones in running order, then the ones made here. `reload` after a save or a delete. */
export function useAnnouncements(): { rows: PaRow[]; ready: boolean; hasShipped: boolean; reload: () => void } {
  const [ship, setShip] = useState<Shipped | null>(null);
  const [made, setMade] = useState<PaMade[]>([]);
  const [ready, setReady] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => { void loadShipped().then((s) => { setShip(s); setReady(true); }); }, []);
  useEffect(() => { api.soundPa().then((r) => setMade(r.items)).catch(() => setMade([])); }, [n]);
  const rows: PaRow[] = inRunningOrder([
    ...(ship?.pa ?? []).map((x) => ({ id: `s:${x.id}`, title: x.title, at: x.at, cat: x.cat, src: x.file ? `/sound/${x.file}` : null, parts: x.parts, length: x.length })),
    ...made.map((x) => ({ id: `m:${x.id}`, title: x.title, at: x.at, cat: x.cat, src: `/api/ams/sound/pa/${x.id}/audio`, parts: x.parts, length: x.length, made: x.id })),
  ]);
  return { rows, ready, hasShipped: !!ship, reload: () => setN((k) => k + 1) };
}

/** The desk's keys, on whichever page holds the desk: the pads, F, Shift+Esc and the volume. Never the console's own, never while typing. */
export function useSoundKeys(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    // The music the keys play, loaded with them: a narrow console has no card open to load it (the final review, 23 Oct).
    void loadShipped();
    const on = (e: KeyboardEvent) => {
      const k = soundKey({ key: e.key, code: e.code, repeat: e.repeat, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, target: e.target as HTMLElement | null });
      if (!k) return;
      e.preventDefault();
      if ('pad' in k) engine.pad(k.pad, { next: k.next });
      else if ('fadeAll' in k) engine.fadeAll();
      else if ('stopAll' in k) engine.stopAll();
      else engine.volume(k.volume);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [enabled]);
}

/** A clock that moves once a minute, for what is due. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** The twelve pads: the key, the label, the track it will play, and what is playing or suggested. */
export function Pads({ compact = false }: { compact?: boolean }) {
  const st = useEngine();
  return (
    <div className="snd-pads" data-compact={compact ? '' : undefined}>
      {PADS.map((p) => {
        const list = tracksFor(p.n, st.music);
        const idx = (st.chosen[p.n] ?? 0) % Math.max(1, list.length);
        const isLoopPad = p.n === 4 || p.n === 6;
        const loopOn = st.loop[p.n] ?? (isLoopPad || p.mode === 'repeat');
        return (
          <div key={p.n} className="snd-pad" data-pad={p.n} data-playing={st.playing.includes(p.n) ? '' : undefined}
            data-suggested={st.suggested === p.n ? '' : undefined} data-empty={list.length ? undefined : ''}>
            <button type="button" disabled={!list.length} onClick={() => engine.pad(p.n)} title={p.hint}>
              <kbd>{p.key}</kbd><b>{p.label}</b>
              <small>{list.length ? `${list[idx].name}${loopOn ? ' · loop' : p.mode === 'once' ? '' : ` · ${p.mode}`}` : 'No tracks'}</small>
            </button>
            {!compact && list.length > 1 && (
              <select aria-label={`${p.label}: the track`} value={idx} onChange={(e) => { engine.choose(p.n, Number(e.target.value)); e.target.blur(); }}>
                {list.map((t, i) => <option key={t.file} value={i}>{t.name}</option>)}
              </select>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Loop toggle and volume sliders for Break Bed (4) and Lunch Bed (6) right inside the Sound section. */
export function BedControls() {
  const st = useEngine();
  const beds = [4, 6].map((n) => PADS.find((p) => p.n === n)!).filter(Boolean);
  return (
    <div className="snd-beds">
      {beds.map((p) => {
        const hasTracks = tracksFor(p.n, st.music).length > 0;
        const loopOn = st.loop[p.n] ?? true;
        const vol = st.padVol[p.n] ?? p.vol;
        const playing = st.playing.includes(p.n);
        return (
          <div key={p.n} className="snd-bed" data-playing={playing ? '' : undefined}>
            <button type="button" className="sg-pill" data-small="" data-ink={playing ? '' : undefined} data-line={playing ? undefined : ''} disabled={!hasTracks} onClick={() => engine.pad(p.n)}>
              {p.label}{playing ? ' · Playing' : ''}
            </button>
            <label className="snd-bed-loop">
              <input type="checkbox" checked={loopOn} onChange={(e) => engine.setPadLoop(p.n, e.target.checked)} />
              <span>Loop</span>
            </label>
            <label className="snd-bed-vol" aria-label={`${p.label} volume`}>
              <input type="range" min={0} max={100} step={5} value={vol} onChange={(e) => engine.setPadVol(p.n, Number(e.target.value))} onPointerUp={(e) => e.currentTarget.blur()} />
              <span>{vol}%</span>
            </label>
          </div>
        );
      })}
    </div>
  );
}

/** The master volume, Fade all and Stop. */
export function Controls() {
  const st = useEngine();
  return (
    <>
      <BedControls />
      <div className="snd-controls">
        <label className="snd-vol">Master <input type="range" min={0} max={1} step={0.05} value={st.master} onChange={(e) => engine.setMaster(Number(e.target.value))} onPointerUp={(e) => e.currentTarget.blur()} /> <span>{Math.round(st.master * 100)}</span></label>
        <button type="button" className="sg-pill" data-line="" data-small="" onClick={() => engine.fadeAll()}>Fade all <kbd>F</kbd></button>
        <button type="button" className="sg-pill" data-line="" data-small="" onClick={() => engine.stopAll()}>Stop <kbd>Shift+Esc</kbd></button>
      </div>
    </>
  );
}

/** One announcement: its time, title and length, whether it is due, Play or Stop. */
export function PaLine({ row, due, send, onDelete }: { row: PaRow; due: boolean; send: Send; onDelete?: () => void }) {
  const st = useEngine();
  const playing = st.pa === row.id;
  return (
    <div className="snd-pa" data-pa={row.id} data-due={due ? '' : undefined} data-playing={playing ? '' : undefined}>
      <span className="snd-at">{row.at || '—'}</span>
      <b>{row.title}</b>
      <span className="snd-len">{row.src ? mmss(row.length) : 'No recording'}</span>
      {due && <span className="snd-due">Due</span>}
      {row.src && (playing
        ? <button type="button" className="sg-pill" data-red="" data-small="" onClick={() => engine.stopPa()}>Stop</button>
        : <button type="button" className="sg-pill" data-ink="" data-small="" onClick={() => engine.playPa({ id: row.id, title: row.title, src: row.src!, parts: row.parts, length: row.length }, send)}>Play</button>)}
      {onDelete && <button type="button" className="sg-link" onClick={onDelete}>Delete</button>}
    </div>
  );
}

export function useDue(rows: PaRow[]): string | null {
  const now = useMinute();
  return dueId(rows.filter((r) => r.src), now);
}

/**
 * The pad the stage's moves suggest (the organiser: "Suggest, I press"), from
 * the page that holds the stage at any width. It starts from the stage as it
 * finds it, so coming back to the page never lights a pad for a move already
 * made (the final review, 23 Oct).
 */
export function useSuggestions(stage: Stage | null) {
  const before = useRef<Stage | null>(stage);
  useEffect(() => {
    if (!stage) return;
    const n = before.current ? suggestPad(before.current, stage) : null;
    if (n !== null) engine.suggest(n);
    before.current = stage;
  }, [stage]);
}

/** The Stage page's Sound card: the pads small, the next two announcements from the one due, and the way to the Sound page. */
export function SoundCard({ send, onOpen }: { stage?: Stage; send: Send; onOpen?: () => void }) {
  const { rows, ready } = useAnnouncements();
  const due = useDue(rows);
  const next = upNext(rows, due);
  return (
    <Card title="Sound" aside={onOpen ? <button type="button" className="sg-link" onClick={onOpen}>Open Sound</button> : undefined}>
      <Pads compact />
      {ready && next.length > 0 && <div className="snd-list">{next.map((r) => <PaLine key={r.id} row={r} due={r.id === due} send={send} />)}</div>}
      <Controls />
    </Card>
  );
}
