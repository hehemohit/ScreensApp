// The questions the stage manager can put on the wall: this talk's first,
// then those filed with no talk, and the talks either side folded away -- an
// overrunning talk's questions land under the next one by the clock.

import { useCallback, useEffect, useState } from 'react';
import { api, type ModeratorQuestion } from '@/api';
import { NOT_ON_A_TALK, type Cue, type Press, type Stage } from '../../../stage-rules.ts';
import { Button, Panel } from '@/components/ui/primitives';
import { useLive } from '@/live';

export function QuestionsPanel({ stage, cues, send }: { stage: Stage; cues: Cue[]; send: (p: Press) => Promise<boolean> }) {
  const [rows, setRows] = useState<ModeratorQuestion[]>([]);
  const [either, setEither] = useState(false);
  const load = useCallback(() => { api.stageQuestions().then((r) => setRows(r.questions)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  useLive('connect', () => load());
  useLive('question', (d: { items: ModeratorQuestion[] }) => {
    setRows((cur) => {
      const have = new Set(cur.map((q) => q.id));
      const added = (d.items ?? []).filter((q) => !have.has(q.id));
      return added.length ? [...added.reverse(), ...cur] : cur;
    });
  });

  const talks = cues.filter((c) => c.scene === 'talk');
  const at = talks.findIndex((c) => c.slug === stage.slug);
  const sides = new Set([talks[at - 1]?.slug, talks[at + 1]?.slug].filter((s): s is string => !!s));
  const onTalk = stage.scene === 'talk';
  const up = stage.overlay?.kind === 'question' ? stage.overlay.id : null;
  const mine = rows.filter((q) => (stage.slug !== null && q.session_slug === stage.slug) || q.session_slug === null);
  const near = rows.filter((q) => q.session_slug !== null && sides.has(q.session_slug));

  const show = async (q: ModeratorQuestion) => {
    if (await send({ do: 'show-question', id: q.id })) setRows((cur) => cur.map((x) => (x.id === q.id ? { ...x, state: 'asked' } : x)));
  };
  const row = (q: ModeratorQuestion) => (
    <div key={q.id} className="grid gap-2 border-b px-4 py-3 last:border-b-0" style={{ opacity: q.state === 'asked' && q.id !== up ? 0.55 : 1 }}>
      <p className="text-[15px] leading-snug">{q.body}</p>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[12px] text-[var(--ink-3)]">
          {q.anonymous ? 'Asked without a name' : `${q.name}${q.organisation ? `, ${q.organisation}` : ''}`}
          {q.session_title ? `. ${q.session_title}` : ''}
        </span>
        <span className="ml-auto">
          {q.id === up
            ? <Button size="sm" variant="outline" onClick={() => void send({ do: 'take-down' })}>On the wall: take down</Button>
            : <Button size="sm" disabled={!onTalk} onClick={() => void show(q)}>Show on screen</Button>}
        </span>
      </div>
    </div>
  );

  return (
    <Panel title="Questions" count={mine.length}
      help={onTalk ? 'This talk first, then any with no talk. Shown exactly as written.' : `${NOT_ON_A_TALK}. A question goes up only over a talk.`}
      action={<Button size="sm" variant="ghost" onClick={load}>Refresh</Button>}>
      {mine.length ? mine.map(row) : <p className="t-help px-4 py-3">None yet for this talk.</p>}
      {near.length > 0 && (
        <>
          <button type="button" className="w-full border-t px-4 py-2 text-left text-[13px] text-[var(--ink-2)]" onClick={() => setEither(!either)}>
            {either ? 'Hide' : 'Show'} the talks either side ({near.length})
          </button>
          {either && near.map(row)}
        </>
      )}
    </Panel>
  );
}
