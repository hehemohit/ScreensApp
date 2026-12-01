import { useEffect, useState } from 'react';
import { api, type Campaign, type MailRow, type Progress } from '@/api';
import { Button, ErrorNote, Input, Panel, Skeleton } from '@/components/ui/primitives';
import { minutesToSend } from '@/lib/mail';

/**
 * The one door mail leaves by.
 *
 * Releasing is the only thing in this console that cannot be taken back. It
 * used to be a button on four screens -- the first of them the Overview, in
 * the primary colour, on the first thing anybody saw -- with a "Yes, release"
 * beside it. Two clicks in the same place is a habit, not a decision.
 *
 * So there is one screen for it, reached from everywhere that used to have a
 * button, and it asks for the one thing a reflex cannot supply: the number.
 * Typing "22" means having read that it is twenty-two people.
 *
 * test/nav.test.ts checks that no other screen calls api.release.
 */
export function Release({ tag, onBack, onDone }: { tag: string; onBack: () => void; onDone: () => void }) {
  const [p, setP] = useState<(Progress & Campaign) | null>(null);
  const [sample, setSample] = useState<MailRow[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [released, setReleased] = useState<number | null>(null);

  useEffect(() => {
    // An unknown tag answers 200 with nothing in it, which is truthy once
    // parsed. Drawing that as a campaign is a blank screen, not an error.
    api.campaign(tag).then((c) => { if (c?.tag) setP(c); setMissing(!c?.tag); }).catch(() => setMissing(true));
    // Three of the people it is about to go to, so the count has faces.
    api.mail({ tag, state: 'held', limit: 3 }).then((m) => setSample(m.rows)).catch(() => setSample([]));
  }, [tag]);

  if (missing) {
    return (
      <ErrorNote title={`There is no campaign called “${tag}”`} action={<Button size="sm" onClick={onBack}>Back to Mail</Button>}>
        It may have been named differently. The campaign list has every one.
      </ErrorNote>
    );
  }
  if (!p) return <Skeleton rows={5} />;

  const held = p.held;
  const minutes = minutesToSend(held, p.per_hour);
  const matches = typed.trim() === String(held);

  async function release() {
    setBusy(true); setError('');
    try {
      const o = await api.release(tag);
      setReleased(o.released);
      onDone();
    } catch (e) {
      setError((e as Error).message || 'That did not go through. Nothing was released.');
    }
    setBusy(false);
  }

  const crumb = (
    <nav className="flex items-center gap-2 text-[13px]" aria-label="Breadcrumb">
      <button type="button" className="text-[var(--accent)] hover:underline" onClick={onBack}>Mail</button>
      <span aria-hidden className="text-[var(--ink-3)]">/</span>
      <span className="fig text-[var(--ink)]">{tag}</span>
    </nav>
  );

  if (released !== null) {
    return (
      <div className="grid gap-4">
        {crumb}
        <div className="panel grid gap-2 px-4 py-4" style={{ borderColor: 'var(--through)', background: 'var(--through-bg)' }}>
          <p className="text-[16px] font-semibold" style={{ color: 'var(--through)' }}>
            {released.toLocaleString()} released.
          </p>
          <p className="text-[13px] text-[var(--ink-2)]">
            They go out at {p.per_hour.toLocaleString()} an hour, so the last leaves in about {minutes} minute{minutes === 1 ? '' : 's'}.
            Stopping the campaign holds whatever has not gone yet.
          </p>
          <div><Button onClick={onBack}>Back to the campaign</Button></div>
        </div>
      </div>
    );
  }

  if (held === 0) {
    return (
      <div className="grid gap-4">
        {crumb}
        <ErrorNote title="Nothing is held on this campaign" action={<Button size="sm" onClick={onBack}>Back</Button>}>
          There is nothing to release. It may already have gone, or nobody has been added yet.
        </ErrorNote>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {crumb}
      <h1 className="t-title">Release “{p.subject || p.tag}”</h1>

      {/* Where this mail is, and the step this screen takes it through. */}
      <ol className="release-track" aria-label="What happens to this mail">
        <li data-at="here"><span aria-hidden className="dot" />Held <span className="fig">{held.toLocaleString()}</span></li>
        <li data-at="next"><span aria-hidden className="dot" />Approved <span className="sub">you, now</span></li>
        <li data-at="later"><span aria-hidden className="dot" />Sent <span className="sub">~{minutes} min</span></li>
      </ol>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="panel grid gap-1 px-4 py-3">
          <span className="fig text-[32px] leading-none">{held.toLocaleString()}</span>
          <span className="text-[13px] font-semibold">real {held === 1 ? 'person' : 'people'}</span>
          <span className="text-[12.5px] text-[var(--ink-2)]">Blocked addresses were refused when this was queued, so none are in here.</span>
        </div>
        <div className="panel grid gap-1 px-4 py-3">
          <span className="fig text-[32px] leading-none">{p.per_hour.toLocaleString()}<span className="text-[14px]">/hr</span></span>
          <span className="text-[13px] font-semibold">sending rate</span>
          <span className="text-[12.5px] text-[var(--ink-2)]">About {minutes} minute{minutes === 1 ? '' : 's'} in all. Stopping holds whatever has not gone yet.</span>
        </div>
        <div className="panel grid gap-1 px-4 py-3">
          <span className="fig text-[32px] leading-none">0</span>
          <span className="text-[13px] font-semibold">can be recalled</span>
          <span className="text-[12.5px] text-[var(--ink-2)]">Once a mail is sent it is in their inbox for good.</span>
        </div>
      </div>

      <Panel title={`Who it goes to · ${Math.min(3, held)} of ${held.toLocaleString()}`}>
        {!sample ? <Skeleton rows={2} className="border-0" /> : sample.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-[var(--ink-2)]">The recipients could not be loaded. The count above is still right.</p>
        ) : (
          <div className="grid sm:grid-cols-3">
            {sample.map((r) => (
              <div key={r.id} className="grid gap-0.5 border-b px-4 py-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
                <span className="truncate text-[14px]">{r.name || 'No name on file'}</span>
                <span className="fig truncate text-[12.5px] text-[var(--ink-2)]">{r.email}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <div className="release-confirm">
        <div className="grid flex-1 gap-1" style={{ minWidth: 240 }}>
          <label htmlFor="release-count" className="lbl">
            Type {held.toLocaleString()} to release
          </label>
          <span className="why">
            Your name goes on the release and stays on it, even if your access is later removed.
          </span>
        </div>
        <Input id="release-count" inputMode="numeric" autoComplete="off" value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-describedby="release-why" />
        <Button variant="primary" disabled={!matches || busy} onClick={release}>
          {busy ? 'Releasing…' : `Release ${held.toLocaleString()} mail${held === 1 ? '' : 's'}`}
        </Button>
      </div>
      <p id="release-why" className="text-[12.5px] text-[var(--ink-3)]">
        {matches ? 'That is the number. The button is live.' : 'The button stays off until the number matches.'}
      </p>
      {error && <p role="alert" className="text-[13px] text-[var(--broken)]">{error}</p>}
    </div>
  );
}
