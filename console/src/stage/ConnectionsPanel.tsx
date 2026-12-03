import { useState } from 'react';
import { api, type ConnectionEntry, type ConnectionsSnapshot } from '@/api';
import { SCREEN_IDS, type ScreenId } from '../../../stage-rules.ts';

const SCREEN_LABEL: Record<string, string> = {
  wall: 'The LED wall',
  ring: 'The 360° ring',
  tv: 'The LED TVs',
  speaker: 'The speaker’s screen',
  podium: 'The podium',
  console: 'Console',
};

const STAGE_SLOTS: ScreenId[] = SCREEN_IDS.filter((id) => id !== 'ring');

export function ConnectionPrompt({
  pending,
  onUpdated,
  onOpenAll,
}: {
  pending: ConnectionEntry[];
  onUpdated: (snap: ConnectionsSnapshot) => void;
  onOpenAll: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  if (!pending.length) return null;
  const first = pending[0];

  const act = async (kind: 'approve' | 'reject') => {
    setBusyId(first.id);
    try {
      const snap = kind === 'approve'
        ? await api.approveConnection(first.id)
        : await api.rejectConnection(first.id);
      onUpdated(snap);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label="Incoming screen connection"
      className="fixed right-4 top-14 z-50 w-[380px] max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-600">
          <span className="size-2.5 animate-pulse rounded-full bg-amber-500" />
          Incoming connection {pending.length > 1 ? `(+${pending.length - 1} more)` : ''}
        </span>
        <button type="button" className="sg-link text-[12px]" onClick={onOpenAll}>
          View all
        </button>
      </div>
      <p className="mt-1.5 text-[15px] font-bold text-[var(--ink)]">
        {SCREEN_LABEL[first.screen] ?? first.screen} ({first.screen})
      </p>
      <p className="mt-0.5 text-[12px] text-[var(--ink-2)]">
        From <span className="font-mono font-semibold">{first.label}</span>
        {first.label !== first.ip ? ` · ${first.ip}` : ''}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          className="sg-pill"
          data-call=""
          disabled={busyId === first.id}
          onClick={() => void act('approve')}
        >
          {busyId === first.id ? 'Connecting…' : 'Connect screen'}
        </button>
        <button
          type="button"
          className="sg-pill"
          data-line=""
          disabled={busyId === first.id}
          onClick={() => void act('reject')}
        >
          Decline
        </button>
      </div>
    </div>
  );
}

export function ConnectionsModal({
  snapshot,
  onUpdated,
  onClose,
}: {
  snapshot: ConnectionsSnapshot | null;
  onUpdated: (snap: ConnectionsSnapshot) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const conns = snapshot?.connections ?? [];
  const pending = conns.filter((c) => c.status === 'pending');
  const onlineScreens = conns.filter((c) => c.status === 'approved' && c.kind === 'screen' && !c.preview);
  const onlineConsoles = conns.filter((c) => c.status === 'approved' && c.kind === 'console');

  const act = async (id: string, kind: 'approve' | 'reject' | 'disconnect') => {
    setBusyId(id);
    try {
      const snap = kind === 'approve'
        ? await api.approveConnection(id)
        : kind === 'reject'
          ? await api.rejectConnection(id)
          : await api.disconnectConnection(id);
      onUpdated(snap);
    } finally {
      setBusyId(null);
    }
  };

  const copyUrl = (url: string) => {
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(url);
      setTimeout(() => setCopied(''), 2000);
    });
  };

  return (
    <div className="sg-veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sg-box max-w-[640px]" role="dialog" aria-modal="true" aria-label="Head and connected screens">
        <div className="sg-box-head">
          <span>Network · Head &amp; Connected Screens</span>
          <button type="button" className="sg-link" onClick={onClose}>Close · Esc</button>
        </div>
        <div className="sg-box-body grid gap-4">
          {/* Head Node */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-emerald-500" />
                <b className="text-[14px]">Head (This Console &amp; Stage Server)</b>
              </div>
              <span className="font-mono text-[12px] text-[var(--ink-2)]">
                {snapshot?.head.host ?? 'localhost'}:{snapshot?.head.port ?? 4314}
              </span>
            </div>
            {snapshot?.head.pin && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-2)]">Pairing PIN for Outgoing Laptops</span>
                  <div className="font-mono text-[22px] font-bold tracking-[0.25em] text-[var(--ink)]">{snapshot.head.pin}</div>
                </div>
                <button
                  type="button"
                  className="sg-pill"
                  data-line=""
                  onClick={() => void api.setScreenPin().then(() => api.stageConnections().then(onUpdated)).catch(() => {})}
                >
                  New PIN
                </button>
              </div>
            )}
            {snapshot?.head.lanUrls.length ? (
              <div className="mt-2.5 grid gap-1.5">
                <span className="text-[12px] text-[var(--ink-2)]">
                  Enter one of these LAN URLs in Setup on other Windows/Linux laptops:
                </span>
                <div className="flex flex-wrap gap-2">
                  {snapshot.head.lanUrls.map((u) => (
                    <button
                      key={u}
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 font-mono text-[12px] hover:border-[var(--ink)]"
                      onClick={() => copyUrl(u)}
                      title="Click to copy LAN URL"
                    >
                      <span>{u}</span>
                      <span className="text-[11px] font-sans font-semibold text-emerald-600">
                        {copied === u ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-[12px] text-[var(--ink-2)]">
                No LAN network adapter detected (localhost only).
              </p>
            )}
          </div>

          {/* Pending Requests */}
          {pending.length > 0 && (
            <div className="grid gap-2">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-amber-600">
                Waiting for approval ({pending.length})
              </h3>
              {pending.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3">
                  <div>
                    <div className="text-[14px] font-semibold">
                      {SCREEN_LABEL[c.screen] ?? c.screen} <code className="text-[12px]">/{c.screen}</code>
                    </div>
                    <div className="text-[12px] text-[var(--ink-2)]">
                      {c.label}{c.label !== c.ip ? ` · ${c.ip}` : ''} · Waiting
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="sg-pill" data-call="" disabled={busyId === c.id} onClick={() => void act(c.id, 'approve')}>
                      Connect
                    </button>
                    <button type="button" className="sg-pill" data-line="" disabled={busyId === c.id} onClick={() => void act(c.id, 'reject')}>
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Connected Screens Tree */}
          <div className="grid gap-2">
            <h3 className="text-[12px] font-bold uppercase tracking-wider text-[var(--ink-2)]">
              Stage Screens ({onlineScreens.length} online)
            </h3>
            <div className="grid gap-1.5 border-l-2 border-[var(--line)] pl-3">
              {STAGE_SLOTS.map((slot) => {
                const active = onlineScreens.filter((c) => c.screen === slot);
                if (!active.length) {
                  return (
                    <div key={slot} className="flex items-center justify-between rounded-lg border border-dashed border-[var(--line)] px-3 py-2 text-[13px] text-[var(--ink-2)]">
                      <span>{SCREEN_LABEL[slot]} <code className="text-[11px]">/{slot}</code></span>
                      <span className="text-[12px]">Offline</span>
                    </div>
                  );
                }
                return active.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[13px]">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-emerald-500" />
                      <b>{SCREEN_LABEL[slot]}</b>
                      <code className="text-[11px]">/{slot}</code>
                      <span className="text-[12px] text-[var(--ink-2)]">
                        · {c.local ? 'Local (This PC)' : `LAN · ${c.label}${c.label !== c.ip ? ` (${c.ip})` : ''}`}
                      </span>
                    </div>
                    {!c.local && (
                      <button
                        type="button"
                        className="sg-link text-[12px]"
                        disabled={busyId === c.id}
                        onClick={() => void act(c.id, 'disconnect')}
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                ));
              })}
            </div>
          </div>

          {onlineConsoles.length > 0 && (
            <p className="text-[12px] text-[var(--ink-2)]">
              Active Console sessions connected to Head: <b>{onlineConsoles.length}</b>
            </p>
          )}

          {/* Debug Permission Requests */}
          <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-3 grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-[12px] uppercase tracking-wider text-[var(--ink-2)]">Debug · Permission Requests</b>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="sg-pill"
                  data-line=""
                  onClick={() => void api.stageConnections().then(onUpdated)}
                >
                  Refresh
                </button>
                <button
                  type="button"
                  className="sg-pill"
                  data-line=""
                  onClick={() => void api.testConnection().then(onUpdated)}
                >
                  Simulate pending request
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[var(--ink-2)]">
              DevTools command: <code>window.__stageDebug.refresh()</code> · <code>window.__stageDebug.testPending()</code> · <code>window.__stageDebug.approveAll()</code>
            </p>
            <div className="max-h-32 overflow-y-auto rounded-lg bg-[var(--paper)] p-2 font-mono text-[11px] text-[var(--ink-2)] grid gap-1">
              {snapshot?.debugEvents?.length ? snapshot.debugEvents.map((ev, idx) => (
                <div key={`${ev.at}-${idx}`}>
                  <span className="text-[var(--ink-3)]">{ev.at.slice(11, 19)}</span> {ev.msg}
                </div>
              )) : (
                <div>No connection events logged yet on this Hub.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
