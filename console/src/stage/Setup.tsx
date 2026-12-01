// Setup, before the day (Claude Design, 21 Oct): a mode of its own behind a
// lock, with a beige bar. The screens' PIN in big type so it can be read out,
// each screen's link, size and whether it is connected, the wall's slide
// window, and every talk's deck. Nothing here touches a screen.

import { useEffect, useState } from 'react';
import { api, ApiError, type Decks, type ScreenPinState, type StageRead } from '@/api';
import { SCREEN_IDS, type AgendaRow, type ScreenId, type ScreenSettings } from '../../../stage-rules.ts';
import { clock } from '@/lib/stage';
import { Arrow } from '@/stage/Arrow';
import { PinRow, ScreenRow } from '@/stage/Panels';

const NAME: Record<ScreenId, string> = { wall: 'The LED wall', ring: 'The 360° ring', tv: 'The LED TVs', speaker: 'The speaker’s screen', podium: 'The podium' };

function heard(s: ScreenSettings, now: number): { text: string; tone: 'ok' | 'wait' | 'no' } {
  if (!s.last_seen) return { text: 'Never connected', tone: 'no' };
  const ago = Math.round((now - Date.parse(s.last_seen)) / 1000);
  return ago < 30 ? { text: 'Connected', tone: 'ok' } : { text: `Last heard ${ago < 120 ? `${ago} s` : `${Math.round(ago / 60)} min`} ago`, tone: 'wait' };
}

export function Setup({ read, agenda, lineup, mayPin, onBack, onSaved, onDecks }: {
  read: StageRead; agenda: AgendaRow[]; lineup: Record<string, { speakers: { name: string }[] }>; mayPin: boolean;
  onBack?: () => void; onSaved: (s: Record<ScreenId, ScreenSettings>) => void; onDecks: (d: Decks) => void;
}) {
  const [pin, setPin] = useState<ScreenPinState | null>(null);
  const [changing, setChanging] = useState(false);
  const [editing, setEditing] = useState<ScreenId | null>(null);
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [fetchSaid, setFetchSaid] = useState('');
  useEffect(() => { if (mayPin) api.screenPin().then(setPin).catch(() => setPin(null)); }, [mayPin]);
  const link = (id: ScreenId) => `${read.screens_url}/${id}`;
  const copy = (text: string, done: string) => void navigator.clipboard.writeText(text).then(() => setSaid(done)).catch(() => setSaid('The clipboard is not available here.'));
  const activeScreens = SCREEN_IDS.filter((id) => id !== 'ring');
  const copyAll = () => copy([...activeScreens.map((id) => `${NAME[id]}: ${link(id)}`), ...(pin?.pin ? [`PIN: ${pin.pin}`] : [])].join('\n'),
    pin?.pin ? 'Every link copied, one a line, with the PIN.' : 'Every link copied, one a line.');
  const now = Date.now();
  const wall = read.screens.wall;

  const talks = agenda.filter((a) => a.session_type !== 'break');
  const deckOf = (slug: string) => read.decks[slug];
  const ready = talks.filter((t) => { const d = deckOf(t.slug); return d && 'pages' in d; }).length;
  const fetched = Object.values(read.decks).map((d) => ('v' in d ? d.v : '')).filter(Boolean).sort().pop();
  const fetchAgain = async () => {
    setBusy(true); setFetchSaid('');
    try { const r = await api.fetchDecks(); onDecks(r.decks); } catch (e) { setFetchSaid(e instanceof ApiError ? `The fetch did not run (${e.status}).` : 'The fetch did not run.'); }
    setBusy(false);
  };

  return (
    <div className="sg-setup">
      <div className="sg-setup-bar">
        <span>Setup · before the day</span>
        <span>Organiser only · nothing here touches a screen</span>
        {onBack && <button type="button" onClick={onBack}>Back to the day <Arrow /></button>}
      </div>
      <div className="sg-setup-cols">
        <section>
          <h2>The screens</h2>
          {mayPin && (
            <div className="sg-pin">
              <div>
                <span className="sg-label">The screens’ PIN</span>
                <b className="fig">{pin?.pin ? pin.pin.split('').join(' ') : 'Not set'}</b>
              </div>
              <div className="sg-pin-side">
                <button type="button" className="sg-pill" data-call="" onClick={copyAll}>Copy all links and the PIN</button>
                <span>For the vendor. Typed once on each machine.</span>
                <button type="button" className="sg-link" onClick={() => setChanging(!changing)}>{pin?.pin ? 'Change the PIN' : 'Set the PIN'}</button>
              </div>
            </div>
          )}
          {mayPin && changing && <div className="sg-fold"><PinRow pin={pin} onSet={(p) => { setPin(p); setChanging(false); }} /></div>}
          {!mayPin && <button type="button" className="sg-pill" data-call="" onClick={copyAll}>Copy all links</button>}
          {said && <p className="sg-help" role="status">{said}</p>}
          <ul className="sg-setup-list">
            {SCREEN_IDS.filter((id) => id !== 'ring').map((id) => {
              const s = read.screens[id];
              if (!s) return null;
              const h = heard(s, now);
              return (
                <li key={id}>
                  <div className="sg-setup-row">
                    <span><b>{NAME[id]}</b><small>{s.width} × {s.height}</small></span>
                    <code>/{id}</code>
                    <span className="sg-heard" data-tone={h.tone}><i aria-hidden />{h.text}</span>
                    <span className="sg-row-acts">
                      <button type="button" className="sg-link" onClick={() => copy(link(id), `${NAME[id]}: link copied.`)}>Copy</button>
                      <button type="button" className="sg-link" onClick={() => setEditing(editing === id ? null : id)}>{editing === id ? 'Done' : 'Size'}</button>
                    </span>
                  </div>
                  {editing === id && <div className="sg-fold"><ScreenRow s={s} link={link(id)} onSaved={onSaved} /></div>}
                </li>
              );
            })}
          </ul>
          {wall && (
            <div className="sg-window">
              <div><span className="sg-label">The wall’s slide window</span><p className="sg-help">The four numbers the vendor needs. Scenes are designed around it.</p></div>
              <div className="sg-four">
                {(['x', 'y', 'w', 'h'] as const).map((k) => <span key={k}><small>{k.toUpperCase()}</small><b className="fig">{wall.slide[k]}</b></span>)}
              </div>
            </div>
          )}
        </section>
        <section>
          <div className="sg-decks-head">
            <h2>Decks</h2>
            <button type="button" className="sg-pill" data-ink="" disabled={busy} onClick={() => void fetchAgain()}>{busy ? 'Fetching the decks' : 'Fetch the decks again'}</button>
          </div>
          <p className="sg-decks-sum"><b className="fig">{ready} of {talks.length}</b> ready.{talks.length - ready ? ` ${talks.length - ready} need the speaker.` : ''}{fetched ? ` Fetched ${clock(fetched)}.` : ''}</p>
          {fetchSaid && <p className="sg-help" role="alert">{fetchSaid}</p>}
          <ul className="sg-decks">
            {talks.map((t) => {
              const d = deckOf(t.slug);
              const ok = !!d && 'pages' in d;
              const why = !d ? 'No link in the CMS' : 'error' in d ? d.error.charAt(0).toUpperCase() + d.error.slice(1) : '';
              return (
                <li key={t.slug} data-ok={ok ? '' : undefined}>
                  <i aria-hidden>{ok ? '✓' : '!'}</i>
                  <span><b>{t.title}</b><small>{(lineup[t.slug]?.speakers ?? []).map((s) => s.name).join(', ')}</small></span>
                  <em>{ok ? `${(d as { pages: number }).pages} slides` : why}</em>
                </li>
              );
            })}
          </ul>
          <p className="sg-help">A talk without a deck plays from the vendor’s laptop. The speaker’s screen says so; the wall never goes black.</p>
        </section>
      </div>
    </div>
  );
}
