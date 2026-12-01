import { useCallback, useEffect, useState } from 'react';
import { api, type ModeratorQuestion, type TalkRating } from '@/api';
import { Button, ErrorNote, Panel, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';

const NO_TALK = 'No talk given';

/**
 * The screen somebody reads from while holding a microphone.
 *
 * Grouped by talk, newest talk first, and it updates itself -- a moderator
 * cannot be reloading a page between questions. Two actions and no third:
 * "asked" crosses one off, "hide" removes a bad one from the screen. Nothing
 * here is public, so there is nothing to approve.
 */
/**
 * How each talk was rated as it ended. Totals only: who rated what is never
 * shown, here or anywhere. Read again every minute while the screen is open.
 */
function Ratings() {
  const [rows, setRows] = useState<TalkRating[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => api.ratings().then((r) => { if (live) setRows(r); }).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => { live = false; clearInterval(t); };
  }, []);
  const rated = (rows ?? []).filter((r) => r.total > 0);
  if (!rated.length) return null;
  return (
    <Panel>
      <div className="px-4 py-3 border-b border-[var(--line)] text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-2)]">RATED AS THEY ENDED</div>
      {rated.map((r) => (
        <div key={r.slug} className="px-4 py-3 border-b border-[var(--line)] last:border-0 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] items-center">
          <span className="text-[14px] font-semibold">{r.title}</span>
          <span className="flex gap-4 text-[13px] text-[var(--ink-2)]">
            <span><b className="text-[var(--ink)]">{r.great}</b> great</span>
            <span><b className="text-[var(--ink)]">{r.good}</b> good</span>
            <span><b className="text-[var(--ink)]">{r.not_for_me}</b> not for me</span>
          </span>
        </div>
      ))}
    </Panel>
  );
}

export function Questions({ gates }: { gates: string[] }) {
  const [rows, setRows] = useState<ModeratorQuestion[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(0);
  const [showHidden, setShowHidden] = useState(false);

  const load = useCallback(() => {
    api.questionsToModerate()
      .then((r) => { setRows(r.questions); setError(''); })
      .catch(() => setError('Could not load the questions.'));
  }, []);

  useEffect(() => { load(); }, [load]);

  /*
   * Reload whenever the socket comes back.
   *
   * Every other screen in here updates from events carrying numbers, so a
   * missed event costs a stale figure the next one corrects. This one carries
   * records: a moderator's laptop off the wifi for forty seconds loses those
   * questions from the screen for good, and the people who asked them are
   * simply never read out. That is the failure the spec calls worse than
   * having no question box at all.
   */
  useLive('connect', () => load());

  // Arrivals carry themselves, so nothing here asks the server again.
  useLive('question', (d: { items: ModeratorQuestion[] }) => {
    setRows((current) => {
      const have = new Set((current ?? []).map((q) => q.id));
      const added = (d.items ?? []).filter((q) => !have.has(q.id));
      return added.length ? [...added.reverse(), ...(current ?? [])] : current;
    });
  });

  /*
   * The file that goes to the speakers afterwards.
   *
   * Built from what is already on screen rather than a new route: these rows
   * have already had the names of anonymous askers removed by the server, so
   * the download cannot leak one by being written carelessly.
   */
  const download = () => {
    /*
     * Quoted, and anything a spreadsheet would execute is defused.
     *
     * The body is 300 characters an attendee typed, and this file's whole
     * purpose is to be opened in Sheets and forwarded. A body beginning `=`
     * is a live formula on open: IMPORTXML would send the neighbouring cells
     * -- other attendees' names and organisations -- to whoever wrote it.
     */
    const esc = (v: string) => {
      const text = String(v);
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [
      ['talk', 'question', 'asked by', 'organisation', 'at', 'state'].join(','),
      // Hidden means hidden from the speaker too. A moderator who pulled
      // something off the screen as abuse did not mean "send it on by file".
      ...(rows ?? []).filter((q) => q.state !== 'hidden').map((q) => [
        esc(q.session_title ?? NO_TALK), esc(q.body),
        esc(q.anonymous ? 'anonymous' : q.name), esc(q.organisation),
        esc(q.asked_at), esc(q.state),
      ].join(',')),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'devfest-questions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const decide = async (id: number, state: 'asked' | 'hidden' | 'new') => {
    setBusy(id);
    try {
      await api.setQuestionState(id, state);
      setRows((current) => (current ?? []).map((q) => (q.id === id ? { ...q, state } : q)));
    } catch {
      setError('That did not save. Check the connection.');
    } finally {
      setBusy(0);
    }
  };

  if (error && !rows) return <ErrorNote title="The questions did not load">{error}</ErrorNote>;
  if (!rows) return <Skeleton rows={5} />;

  const visible = rows.filter((q) => showHidden || q.state !== 'hidden');
  // Grouped by talk, in the order their questions arrived -- which on the day
  // puts the talk that is on at the top.
  const groups = new Map<string, ModeratorQuestion[]>();
  for (const q of visible) {
    const key = q.session_title ?? NO_TALK;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(q);
  }

  const waiting = rows.filter((q) => q.state === 'new').length;
  /*
   * Reading and deciding are different jobs, and the routes say so: the list
   * is open to `campaigns` as well, marking one asked is not. Rendering the
   * buttons for somebody who cannot use them turns a permission into "That
   * did not save. Check the connection." -- a lie about a permission, which
   * this console has made once before and written a comment about.
   */
  const mayDecide = gates.includes('qa');

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[10rem]">
          <h1 className="t-title">Questions</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            {waiting > 0 ? `${waiting} waiting to be asked.` : 'Nothing waiting.'}{' '}
            {mayDecide
              ? 'Attendees see only their own.'
              : 'Whoever holds Questions marks these asked; you are reading.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] text-[var(--ink-2)]">
            <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
            Show hidden
          </label>
          <Button onClick={download} disabled={!rows.length}>Download for the speakers</Button>
        </div>
      </div>

      {error && <ErrorNote title="Something did not save">{error}</ErrorNote>}

      {groups.size === 0 ? (
        <Panel title="Nothing yet">
          <p className="t-help px-4 py-3">
            Questions appear here as they are sent, during a talk. Nothing needs reloading.
          </p>
        </Panel>
      ) : (
        [...groups.entries()].map(([talk, qs]) => (
          <Panel key={talk} title={talk} help={`${qs.length} question${qs.length === 1 ? '' : 's'}`}>
            {qs.map((q) => (
              <div key={q.id} className="grid gap-2 border-b px-4 py-3 last:border-b-0"
                style={{ opacity: q.state === 'new' ? 1 : 0.55 }}>
                <p className="text-[15px] leading-snug text-[var(--ink)]">{q.body}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[12px] text-[var(--ink-3)]">
                    {q.anonymous ? 'Asked without a name' : `${q.name}${q.organisation ? ` · ${q.organisation}` : ''}`}
                  </span>
                  <span className="fig text-[12px] text-[var(--ink-3)]">
                    {new Date(q.asked_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                  <span className="ml-auto flex flex-wrap items-center gap-2">
                    {!mayDecide ? (
                      <span className="text-[12px] text-[var(--ink-3)]">
                        {q.state === 'new' ? 'Waiting' : q.state === 'asked' ? 'Asked' : 'Hidden'}
                      </span>
                    ) : q.state === 'new' ? (
                      <>
                        <Button onClick={() => decide(q.id, 'asked')} disabled={busy === q.id}>Asked</Button>
                        <Button onClick={() => decide(q.id, 'hidden')} disabled={busy === q.id}>Hide</Button>
                      </>
                    ) : (
                      <>
                        <span className="text-[12px] text-[var(--ink-3)]">
                          {q.state === 'asked' ? 'Asked' : 'Hidden'}
                        </span>
                        <Button onClick={() => decide(q.id, 'new')} disabled={busy === q.id}>Undo</Button>
                      </>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </Panel>
        ))
      )}
      <Ratings />
    </div>
  );
}
