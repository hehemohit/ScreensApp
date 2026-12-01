// The Stage screen's left column (Claude Design, 21 Oct): the five screens,
// live, each with a plain sentence of what it shows. A tap on the 360° or the
// TVs opens a drawer to hold it on something else; the wall follows the day,
// and the podium never shows partners.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLive } from '@/live';
import { api, type StageRead } from '@/api';
import { holdModeAt, wallSceneAt, type Hold, type Press, type RingMode, type ScreenId, type Stage } from '../../../stage-rules.ts';
import { LOOP_LABEL, pagesOf, type DayInfo, type DayRow } from '@/lib/stage';
import { Scaled } from '@/stage/Panels';

type Send = (p: Press) => Promise<boolean>;
export type Holdable = 'tv';

const LABEL: Record<ScreenId, string> = { wall: 'The wall', ring: 'The 360°', tv: 'The TVs', speaker: 'Speaker', podium: 'Podium' };

/** What a held board shows, as the drawer and the preview's label say it. */
export const HOLD_LABEL: Record<RingMode, string> = {
  auto: 'Follow the wall', sponsors: 'Partners', 'sponsors-countdown': 'Partners and countdown', 'talk-sponsors': 'Speaker and partners',
  countdown: 'Countdown', poll: 'Poll result', leaderboard: 'Hidden Stops board', networking: 'Networking',
};

function wallSays(stage: Stage, row: DayRow | undefined, info: DayInfo): string {
  if (stage.blackout) return 'Black';
  if (stage.scene === 'talk') {
    const pages = pagesOf(info, stage.slug);
    return `${row?.title ?? stage.manual?.title ?? 'A talk'}${stage.laptop ? ' · laptop' : pages ? ` · slide ${stage.slide} of ${pages}` : ''}`;
  }
  if (stage.loop?.length) {
    const scene = wallSceneAt(stage, Date.now());
    return `${row?.title ?? 'The'} loop · scene ${stage.loop.indexOf(scene) + 1} of ${stage.loop.length}`;
  }
  return row?.title ?? LOOP_LABEL[stage.scene];
}

function boardSays(hold: Hold, blackout: boolean): { text: string; held: boolean } {
  if (blackout) return { text: 'Black', held: false };
  const m = holdModeAt(hold, Date.now());
  return m === 'auto' ? { text: 'Follows the wall', held: false } : { text: `Holding: ${HOLD_LABEL[m].toLowerCase()}`, held: true };
}

export function ScreensNow({ read, stage, rows, info, onHold }: {
  read: StageRead; stage: Stage; rows: DayRow[]; info: DayInfo; onHold: (s: Holdable) => void;
}) {
  const [urls, setUrls] = useState<Record<ScreenId, string> | null>(null);
  const [failed, setFailed] = useState(false);
  // Fresh passes now, on every reconnect, and every six hours: a pass lasts twelve, and a preview whose pass ran out would freeze (21 Oct).
  const renew = useCallback(() => { api.previews().then((u) => { setUrls(u); setFailed(false); }).catch(() => setFailed(true)); }, []);
  useEffect(() => {
    renew();
    const t = setInterval(renew, 6 * 60 * 60_000);
    return () => clearInterval(t);
  }, [renew]);
  useLive('connect', renew);
  // A preview whose pass was refused says so from its frame; fresh passes, at most once a minute.
  const asked = useRef(0);
  useEffect(() => {
    const from = (() => { try { return new URL(read.screens_url).origin; } catch { return ''; } })();
    const heard = (e: MessageEvent) => {
      if (e.origin !== from || (e.data as { df26?: string } | null)?.df26 !== 'preview-refused') return;
      if (Date.now() - asked.current < 60_000) return;
      asked.current = Date.now();
      renew();
    };
    addEventListener('message', heard);
    return () => removeEventListener('message', heard);
  }, [read.screens_url, renew]);
  const row = rows.find((r) => r.state === 'now');
  const talkRow = stage.scene === 'talk' ? row : undefined;
  const session = stage.slug ? info.agenda?.find((a) => a.slug === stage.slug) : undefined;
  // Minutes left only near the talk's end: a talk put up a day early (a rehearsal) says the time.
  const left0 = stage.scene === 'talk' && session ? Math.round((Date.parse(session.end_at) - Date.now()) / 60_000) : null;
  const left = left0 !== null && Math.abs(left0) <= 180 ? left0 : null;
  const says: Record<ScreenId, { text: string; held?: boolean }> = {
    wall: { text: wallSays(stage, row, info) },
    ring: boardSays(stage.ring, stage.blackout),
    tv: boardSays(stage.tv, stage.blackout),
    speaker: { text: stage.blackout ? 'Black' : left !== null ? (left >= 0 ? `${left} min left` : `${-left} min over`) : 'The time' },
    podium: { text: stage.blackout ? 'Black' : talkRow?.who || stage.manual?.speaker || (stage.scene === 'talk' ? 'The talk' : 'Logo') },
  };
  const shot = (id: ScreenId) => {
    const s = read.screens[id];
    if (!s) return null;
    const tap = id === 'tv';
    const inner = (
      <>
        <span className="sg-shot-frame">
          {urls?.[id] ? <Scaled url={urls[id]} width={s.width} height={s.height} label={LABEL[id]} bare /> : <span className="sg-shot-none" style={{ aspectRatio: `${s.width} / ${s.height}` }} />}
        </span>
        <span className="sg-shot-say">
          <b>{LABEL[id]}</b>
          <span data-held={says[id].held ? '' : undefined}>{says[id].text}</span>
        </span>
      </>
    );
    return tap
      ? <button key={id} type="button" className="sg-shot" data-id={id} onClick={() => onHold(id as Holdable)} aria-label={`${LABEL[id]}: ${says[id].text}. Hold it on something else`}>{inner}</button>
      : <div key={id} className="sg-shot" data-id={id}>{inner}</div>;
  };
  return (
    <div className="sg-screens">
      <h2 className="sg-label">{stage.blackout ? 'Every screen is black' : 'On the screens now'}</h2>
      {failed && <p className="sg-help">The previews did not load. The screens themselves are not affected.</p>}
      {shot('wall')}
      <div className="sg-shot-pair">{shot('tv')}{shot('speaker')}</div>
      <div className="sg-shot-pair" data-podium="">{shot('podium')}<p className="sg-help">Tap a screen to hold it on something else. The podium never shows partners.</p></div>
    </div>
  );
}

const CHOICES: { mode: RingMode; note?: string }[] = [
  { mode: 'auto', note: 'the default' }, { mode: 'sponsors' }, { mode: 'sponsors-countdown', note: 'to the next talk' },
  { mode: 'talk-sponsors' }, { mode: 'countdown' }, { mode: 'poll', note: 'needs a closed poll' }, { mode: 'leaderboard' },
  { mode: 'networking', note: 'the game' },
];

/** One drawer per board: what it shows, held until Follow the wall is picked. */
export function HoldDrawer({ screen, stage, send, onClose }: { screen: Holdable; stage: Stage; send: Send; onClose: () => void }) {
  const hold = screen === 'tv' ? stage.tv : stage.ring;
  const mode = holdModeAt(hold, Date.now());
  const scenery = stage.scenery?.[screen] ?? true;
  const name = screen === 'tv' ? 'The TVs' : 'The 360°';
  // A click anywhere outside the drawer closes it; on another screen's preview, that screen's drawer opens instead.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (!el || box.current?.contains(el) || el.closest?.('button.sg-shot')) return;
      onClose();
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [onClose]);
  return (
    <div ref={box} className="sg-drawer" role="dialog" aria-modal="true" aria-label={name}>
      <header>
        <h2>{name}</h2>
        <button type="button" className="sg-link" onClick={onClose}>Close · Esc</button>
      </header>
      <p className="sg-help">{screen === 'tv'
        ? 'Seven TVs around the venue, outside the hall. They show the wall’s scene unless you hold them on something.'
        : 'The ring round the hall. It shows the wall’s scene unless you hold it on something.'}</p>
      <div className="sg-radios" role="radiogroup" aria-label={`${name}: what it shows`}>
        {CHOICES.map(({ mode: m, note }) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m}
            onClick={() => void send(screen === 'tv' ? { do: 'tv', mode: m } : { do: 'ring', mode: m })}>
            <i aria-hidden /><span>{HOLD_LABEL[m]}</span>{note && <small>{note}</small>}
          </button>
        ))}
      </div>
      {mode !== 'auto' && <p className="sg-held">Holding: {screen === 'tv' ? 'the TVs stay' : 'the 360° stays'} on {HOLD_LABEL[mode].toLowerCase()} until you pick Follow the wall. The bar says so.</p>}
      <label className="sg-check">
        <input type="checkbox" checked={scenery} onChange={() => void send({ do: 'scenery', screen, on: !scenery })} />
        The rail along the foot: the wires, the track and the train
      </label>
    </div>
  );
}
