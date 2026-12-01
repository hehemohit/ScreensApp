// The Sound page (the organiser, 23 Oct: "add sound panel as a separate page
// in ams where we can directly generate things as we like"). The pads, every
// announcement -- the 26 recorded, and those made here -- and Make an
// announcement: a template from the organiser's PA tool or English of their
// own, Gemini's Gujarati and Hindi to check, then a recording put together as
// the tool does, saved in AMS for every console.
import { useState } from 'react';
import { api, ApiError } from '@/api';
import { mixAnnouncement } from '@/lib/pa-mix';
import { scriptsFor, TPL as TEMPLATES } from '@/lib/pa-templates';

/** The PA tool's templates, by key (copied as they are, so typed loosely here). */
const TPL: Record<string, any> = TEMPLATES;
import type { Send } from '@/lib/sound-engine';
import { recordProblem, soundWhy } from '@/lib/sound';
import type { PaPart } from '../../stage-rules.ts';
import { Controls, PaLine, Pads, useAnnouncements, useDue, useEngine, useSoundKeys } from '@/stage/SoundCard';
import { engine } from '@/lib/sound-engine';

const LANGS = [['en', 'English'], ['gu', 'Gujarati'], ['hi', 'Hindi']] as const;
type Texts = Record<'en' | 'gu' | 'hi', string>;
type Made = { wav: ArrayBuffer; url: string; parts: PaPart[]; length: number };

// nginx answers a long upload or a slow Gemini in HTML; the page says what happened in words (the final review, 23 Oct).
const why = (e: unknown) => (e instanceof ApiError ? soundWhy(e.status, e.message) : soundWhy(0, ''));
/** The most a recording may be when it is kept (ams/sound.ts). */
const WAV_MAX = 20 * 1024 * 1024;
function base64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function Sound({ send, onBack }: { send: Send; onBack?: () => void }) {
  useSoundKeys();
  const { rows, ready, hasShipped, reload } = useAnnouncements();
  const due = useDue(rows);
  return (
    <div className="snd-page">
      <header className="snd-head">
        <h1 className="t-title">Sound</h1>
        <span className="t-help">Keys 1 to 9, 0, Q and W play the pads; Shift and the key picks the next track; F fades the music; Shift+Esc stops everything.</span>
        {onBack && <button type="button" className="sg-pill" data-line="" data-small="" onClick={onBack}>Back to the stage</button>}
      </header>
      <section className="sg-card">
        <header><h3>Pads</h3>{ready && !hasShipped && <span>This console has no music: the screens app carries it.</span>}</header>
        <Pads />
        <Controls />
      </section>
      <section className="sg-card">
        <header><h3>Announcements</h3><Captions /></header>
        <div className="snd-list" aria-label="Announcements">
          {rows.map((r) => (
            <PaLine key={r.id} row={r} due={r.id === due} send={send}
              onDelete={r.made ? () => { if (confirm(`Delete "${r.title}" for every console?`)) void api.soundDelete(r.made!).then(reload).catch((e) => alert(why(e))); } : undefined} />
          ))}
        </div>
      </section>
      <Make onSaved={reload} />
    </div>
  );
}

/** Whether an announcement's words go up on the screens: off unless turned on (the organiser, 23 Oct). */
function Captions() {
  const st = useEngine();
  return (
    <label className="snd-captions">
      <input type="checkbox" checked={st.captions} onChange={(e) => engine.setCaptions(e.target.checked)} />
      Words on the screens while one plays
    </label>
  );
}

/** Make an announcement: written once, drafted in three languages, recorded, checked, kept. */
function Make({ onSaved }: { onSaved: () => void }) {
  const [tpl, setTpl] = useState('custom');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [texts, setTexts] = useState<Texts>({ en: '', gu: '', hi: '' });
  const [title, setTitle] = useState('');
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [made, setMade] = useState<Made | null>(null);
  const t = TPL[tpl];

  const fromTemplate = (key: string, f: Record<string, string>) => {
    const s = scriptsFor(key, f);
    if (s) { setTexts({ en: s.en, gu: s.gu, hi: s.hi }); setTitle(s.title); }
    setMade(null);
  };
  const pick = (key: string) => {
    setTpl(key);
    const f: Record<string, string> = {};
    (TPL[key]?.fields ?? []).forEach(([k, , d]: [string, string, string]) => { f[k] = d; });
    setFields(f);
    if (key === 'custom') { setTexts({ en: '', gu: '', hi: '' }); setTitle(''); setMade(null); } else fromTemplate(key, f);
  };
  const setText = (l: keyof Texts, v: string) => { setTexts((x) => ({ ...x, [l]: v })); setMade(null); };

  async function draft() {
    setError(''); setBusy('Drafting…');
    try {
      const d = await api.soundDraft(texts.en);
      setTexts({ en: d.en, gu: d.gu, hi: d.hi });
      if (!title) setTitle(texts.en.split(/[.!?]/)[0].slice(0, 60));
      setMade(null);
    } catch (e) { setError(why(e)); } finally { setBusy(''); }
  }

  async function record() {
    setError('');
    // Caught before Gemini is asked three times: a language missing, or longer than the screens show.
    const problem = recordProblem(texts);
    if (problem) { setError(problem); return; }
    let clips;
    try {
      clips = [];
      for (const [l, name] of LANGS) {
        setBusy(`Recording the ${name}…`);
        const s = await api.soundSpeak(texts[l], l);
        clips.push({ lang: l, audio: s.audio, mime: s.mime, text: texts[l] });
      }
    } catch (e) { setError(why(e)); setBusy(''); return; }
    try {
      setBusy('Putting it together…');
      const m = await mixAnnouncement(clips, title || 'announcement');
      if (m.wav.byteLength > WAV_MAX) { setError(`It runs ${Math.round(m.length)} seconds; keep it under 100, so the server will keep it.`); return; }
      if (made) URL.revokeObjectURL(made.url);
      setMade({ ...m, url: URL.createObjectURL(new Blob([m.wav], { type: 'audio/wav' })) });
    } catch (e) {
      setError(`Gemini's recording could not be put together (${(e as Error)?.message ?? 'unknown'}). Record again.`);
    } finally { setBusy(''); }
  }

  async function save() {
    if (!made) return;
    setError(''); setBusy('Saving…');
    try {
      await api.soundSave({ title: title.trim(), at: at.trim(), cat: t?.cat ?? 'general', parts: made.parts, length: made.length, wav: base64(made.wav) });
      URL.revokeObjectURL(made.url);
      setMade(null); setTexts({ en: '', gu: '', hi: '' }); setTitle(''); setAt(''); setTpl('custom'); setFields({});
      onSaved();
    } catch (e) { setError(why(e)); } finally { setBusy(''); }
  }

  const all = LANGS.every(([l]) => texts[l].trim());
  const count = (l: keyof Texts) => texts[l].trim().length;
  return (
    <section className="sg-card">
      <header><h3>Make an announcement</h3><span>Written once; Gemini drafts the Gujarati and the Hindi, and speaks all three.</span></header>
      <div className="snd-make">
        <label className="snd-field">Start from
          <select value={tpl} onChange={(e) => pick(e.target.value)}>
            {Object.entries(TPL).map(([k, v]: [string, any]) => <option key={k} value={k}>{v.name}</option>)}
          </select>
        </label>
        {(t?.fields ?? []).map(([k, label]: [string, string]) => (
          <label key={k} className="snd-field">{label}
            <input value={fields[k] ?? ''} onChange={(e) => { const f = { ...fields, [k]: e.target.value }; setFields(f); fromTemplate(tpl, f); }} />
          </label>
        ))}
        {LANGS.map(([l, name]) => (
          <label key={l} className="snd-field snd-wide"><span>{name} <small className="snd-count" data-over={count(l) > 400 ? '' : undefined}>{count(l)} of 400</small></span>
            <textarea rows={3} aria-label={`Announcement in ${name}`} value={texts[l]} onChange={(e) => setText(l, e.target.value)}
              placeholder={l === 'en' ? 'Passengers, your kind attention please. A blue water bottle has been found near Hall 12A.' : 'Draft it from the English, or write it here.'} />
          </label>
        ))}
        <div className="snd-row">
          <button type="button" className="sg-pill" data-line="" disabled={!!busy || !texts.en.trim()} onClick={() => void draft()}>Draft in Gujarati and Hindi</button>
          <button type="button" className="sg-pill" data-ink="" disabled={!!busy || !all} onClick={() => void record()}>Record</button>
          {busy && <span className="t-help" role="status">{busy}</span>}
        </div>
        {made && (
          <div className="snd-row">
            <audio aria-label="Preview" controls src={made.url} />
            <label className="snd-field">Title <input aria-label="Title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
            <label className="snd-field">Time <input aria-label="Time" value={at} placeholder="4:30 PM" maxLength={10} onChange={(e) => setAt(e.target.value)} /></label>
            <button type="button" className="sg-pill" data-call="" disabled={!!busy || !title.trim()} onClick={() => void save()}>Save</button>
          </div>
        )}
        {error && <p className="snd-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
