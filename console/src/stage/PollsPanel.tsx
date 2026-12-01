// The speaker's polls: this talk's first, a form for a new one, and the
// presses that run one -- Open, Close, Show result, Take down. The counts on
// the poll that is up move with every `view`, without asking AMS again.
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type StagePoll } from '@/api';
import { POLL_OPTION_MAX, POLL_QUESTION_MAX, validatePoll } from '../../../poll-rules.ts';
import type { Cue, PollView, Press, Stage } from '../../../stage-rules.ts';
import { Button, Field, Input, Panel } from '@/components/ui/primitives';
import { pollsFor } from '@/lib/stage';

const STATE: Record<StagePoll['state'], string> = { draft: 'Ready', open: 'Open', closed: 'Closed', shown: 'Result shown' };

export function PollsPanel({ stage, cues, live, send }: {
  stage: Stage; cues: Cue[]; live: PollView | null; send: (p: Press) => Promise<boolean>;
}) {
  const [polls, setPolls] = useState<StagePoll[]>([]);
  const [editing, setEditing] = useState<StagePoll | null>(null);
  const [others, setOthers] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => { api.polls().then((r) => setPolls(r.polls)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);

  const all = polls.map((p) => (live && p.id === live.id ? { ...p, ...live } : p));
  const { mine, rest } = pollsFor(stage, all);
  const up = stage.overlay?.kind === 'poll' ? stage.overlay.id : null;
  const onTalk = stage.scene === 'talk';
  const act = async (p: Press) => { if (await send(p)) load(); };
  const remove = async (id: number) => {
    try { await api.deletePoll(id); load(); } catch (e) { setNote(e instanceof ApiError ? e.message : 'It was not removed.'); }
  };

  const row = (p: StagePoll) => (
    <div key={p.id} className="grid gap-2 border-b px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold">{p.question}</span>
        <span className="text-[12px] text-[var(--ink-2)]">{STATE[p.state]}{p.votes ? `, ${p.votes} vote${p.votes === 1 ? '' : 's'}` : ''}</span>
      </div>
      <ul className="grid gap-1 text-[13px]">
        {p.options.map((o, i) => <li key={i} className="flex justify-between gap-3"><span>{o}</span><span className="fig">{p.totals[i] ?? 0}</span></li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        {p.state !== 'open' && <Button size="sm" disabled={!onTalk} onClick={() => void act({ do: 'open-poll', id: p.id })}>{p.state === 'draft' ? 'Open' : 'Open again'}</Button>}
        {p.state === 'open' && <Button size="sm" onClick={() => void act({ do: 'close-poll' })}>Close</Button>}
        {p.id === up && p.state !== 'shown' && <Button size="sm" variant="outline" onClick={() => void act({ do: 'show-result' })}>Show result</Button>}
        {p.id === up && <Button size="sm" onClick={() => void act({ do: 'take-down' })}>Take down</Button>}
        {p.state === 'draft' && <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Edit</Button>}
        {p.state === 'draft' && <Button size="sm" variant="ghost" onClick={() => void remove(p.id)}>Remove</Button>}
      </div>
    </div>
  );

  return (
    <Panel title="Polls" count={mine.length}
      help={onTalk ? 'This talk\'s polls. Open one, and phones get a card to vote on.' : 'A poll opens only over a talk.'}>
      {mine.length ? mine.map(row) : <p className="t-help px-4 py-3">No poll for this talk yet.</p>}
      {note && <p className="px-4 pb-2 text-[12px]" role="status">{note}</p>}
      <PollForm key={editing?.id ?? 'new'} cues={cues} slug={stage.slug} editing={editing}
        onDone={(id, openNow) => {
          setEditing(null);
          load();
          if (openNow && id) void act({ do: 'open-poll', id });
        }} />
      {rest.length > 0 && (
        <>
          <button type="button" className="w-full border-t px-4 py-2 text-left text-[13px] text-[var(--ink-2)]" onClick={() => setOthers(!others)}>
            {others ? 'Hide' : 'Show'} the other talks' polls ({rest.length})
          </button>
          {others && rest.map(row)}
        </>
      )}
    </Panel>
  );
}

/** A new poll, or a ready one being changed: a talk, a question, two to four answers. */
function PollForm({ cues, slug, editing, onDone }: {
  cues: Cue[]; slug: string | null; editing: StagePoll | null; onDone: (id: number | null, openNow: boolean) => void;
}) {
  const talks = cues.filter((c) => c.scene === 'talk' && c.slug);
  const [talk, setTalk] = useState(editing?.session_slug ?? slug ?? '');
  const [question, setQuestion] = useState(editing?.question ?? '');
  const [options, setOptions] = useState<string[]>(editing ? [...editing.options, '', '', ''].slice(0, 4) : ['', '', '', '']);
  const [error, setError] = useState('');
  const save = async (openNow: boolean) => {
    setError('');
    const body = { session_slug: talk || null, question, options };
    const checked = validatePoll(body);
    if (!checked.ok) return setError(checked.error);
    try {
      const id = editing ? (await api.editPoll(editing.id, checked.poll), editing.id) : (await api.createPoll(checked.poll)).id;
      if (!editing) { setQuestion(''); setOptions(['', '', '', '']); }
      onDone(id, openNow);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'That did not save.');
    }
  };
  return (
    <div className="grid gap-2 border-t px-4 py-3">
      <span className="lbl">{editing ? 'Change this poll' : 'A new poll'}</span>
      <Field label="Talk">
        <select className="h-[38px] w-full rounded-md border bg-[var(--panel)] px-2" value={talk} onChange={(e) => setTalk(e.target.value)}>
          <option value="">No particular talk</option>
          {talks.map((c) => <option key={c.key} value={c.slug!}>{c.label}</option>)}
        </select>
      </Field>
      <Field label="Question"><Input value={question} maxLength={POLL_QUESTION_MAX} onChange={(e) => setQuestion(e.target.value)} /></Field>
      {options.map((o, i) => (
        <Field key={i} label={`Answer ${i + 1}${i >= 2 ? ' (if wanted)' : ''}`}>
          <Input value={o} maxLength={POLL_OPTION_MAX} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
        </Field>
      ))}
      {error && <p className="text-[12px] text-[var(--broken)]" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save(false)}>{editing ? 'Save changes' : 'Save for later'}</Button>
        {!editing && <Button variant="outline" onClick={() => void save(true)}>Save and open now</Button>}
        {editing && <Button variant="ghost" onClick={() => onDone(null, false)}>Cancel</Button>}
      </div>
    </div>
  );
}
