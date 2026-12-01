import { useEffect, useState } from 'react';
import { api, type Campaign, type TagRow, type Template } from '@/api';
import { Button, Empty, Field, Input, ListRow, Panel, Pill, Skeleton, type Tone } from '@/components/ui/primitives';

/** A campaign's state in words, and the colour that goes with it. */
export const STATUS: Record<string, { tone: Tone; word: string }> = {
  draft: { tone: 'held', word: 'Draft' },
  running: { tone: 'moving', word: 'Sending' },
  paused: { tone: 'held', word: 'Paused' },
  done: { tone: 'through', word: 'All sent' },
};
export const statusOf = (s: string) => STATUS[s] ?? { tone: 'held' as Tone, word: s };

/** "kids-workshop-test" and a real send to 446 people are one word apart. */
const isTest = (tag: string) => /(^|-)test\d*$/.test(tag) || tag.includes('-test-');

/* ---- making one ----------------------------------------------------------

  The form asks for the template's placeholders by name, because it knows them:
  the server reads them out of the file rather than being told. That is what
  stops a campaign existing with a hole in it — the failure that nearly sent
  1,299 people a mail titled "tickets open {{open_date}}".                    */

function NewCampaign({ templates, onMade, onCancel }: { templates: Template[]; onMade: () => void; onCancel: () => void }) {
  const [tag, setTag] = useState('');
  const [key, setKey] = useState('');
  const [merge, setMerge] = useState<Record<string, string>>({});
  const [rate, setRate] = useState(700);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const chosen = templates.find((t) => t.key === key);
  const needed = chosen?.placeholders ?? [];
  const missing = needed.filter((n) => !(merge[n] ?? '').trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const out = await api.createCampaign({ tag, template: key, merge, per_hour: rate });
    setBusy(false);
    if (!out.ok) { setError(out.error ?? 'That did not work.'); return; }
    onMade();
  }

  return (
    <Panel title="New campaign">
      <form onSubmit={submit} className="grid gap-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" help="Lower case and dashes. It is how the campaign is filed, not what anyone reads.">
            <Input required placeholder="tickets-live" value={tag} onChange={(e) => setTag(e.target.value)} className="fig" />
          </Field>
          <Field label="Template" help={chosen ? <>Subject: <span className="text-[var(--ink-2)]">{chosen.subject}</span></> : undefined}>
            <select required value={key} onChange={(e) => { setKey(e.target.value); setMerge({}); }}
              className="ams-input h-10 w-full rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-2 text-[14px] text-[var(--ink)]">
              <option value="">Choose a template</option>
              {templates.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
            </select>
          </Field>
        </div>

        {needed.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {needed.map((n) => (
              <Field key={n} label={n.replace(/_/g, ' ')} error={!(merge[n] ?? '').trim() ? 'Needed before this can be created.' : undefined}>
                <Input value={merge[n] ?? ''} onChange={(e) => setMerge({ ...merge, [n]: e.target.value })} />
              </Field>
            ))}
          </div>
        )}

        <Field label="Per hour" className="max-w-[220px]"
          help="This domain is warmed for about 1,000 an hour. Faster produced 3,859 deferrals on 17 August.">
          <Input type="number" min={1} max={1000} className="fig" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        </Field>

        {error && <p role="alert" className="text-[13px] text-[var(--broken)]">{error}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary" disabled={busy || !key || missing.length > 0}>
            {busy ? 'Creating…' : 'Create, held'}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
          <span className="t-help">It starts held: nothing leaves until you release it.</span>
        </div>
      </form>
    </Panel>
  );
}

/* ---- the list ------------------------------------------------------------- */

export function Campaigns({ tags, onChange, onOpen, embedded = false, only, extra }: {
  tags: TagRow[]; onChange: () => void; onOpen: (tag: string) => void;
  /** Inside the mail desk, which supplies the heading. */
  embedded?: boolean;
  /** Which campaigns belong in this list; the mail desk keeps system mail out. */
  only?: (c: Campaign) => boolean;
  /** A second action beside "New campaign". */
  extra?: React.ReactNode;
}) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [rows, setRows] = useState<Campaign[] | null>(null);
  const [making, setMaking] = useState(false);
  const [showTests, setShowTests] = useState(false);
  const load = () => {
    api.templates().then(setTemplates).catch(() => {});
    api.campaigns().then((c) => setRows(c.campaigns)).catch(() => setRows([]));
  };
  useEffect(load, []);

  const counts = Object.fromEntries(tags.map((t) => [t.tag, t]));
  const mine = (rows ?? []).filter((c) => !only || only(c));
  const tests = mine.filter((c) => isTest(c.tag)).length;
  const shown = mine.filter((c) => showTests || !isTest(c.tag));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {embedded ? <span /> : (
          <div>
            <h1 className="t-title">Campaigns</h1>
            <p className="mt-1 text-[13px] text-[var(--ink-2)]">Every campaign starts held. Nothing leaves until you release it.</p>
          </div>
        )}
        {!making && (
          <span className="flex flex-wrap gap-2">
            {extra}
            <Button variant="primary" onClick={() => setMaking(true)}>New campaign</Button>
          </span>
        )}
      </div>

      {making && <NewCampaign templates={templates}
        onMade={() => { setMaking(false); load(); onChange(); }} onCancel={() => setMaking(false)} />}

      <Panel title="Campaigns" count={shown.length}
        action={tests > 0 ? (
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--ink-2)]">
            <input type="checkbox" checked={showTests} onChange={(e) => setShowTests(e.target.checked)} />
            Show test sends <span className="fig">({tests})</span>
          </label>
        ) : undefined}>
        {!rows ? <Skeleton rows={4} className="border-0" /> : shown.length === 0 ? (
          <Empty title="No campaigns yet" action={<Button onClick={() => setMaking(true)}>New campaign</Button>}>
            A campaign is a template, a list of people and a sending rate.
          </Empty>
        ) : shown.map((c) => {
          const n = counts[c.tag];
          const st = statusOf(c.status);
          return (
            <ListRow key={c.tag} onClick={() => onOpen(c.tag)}
              title={c.subject || c.tag}
              detail={<span className="fig">{c.tag}{n ? ` · ${n.sent.toLocaleString()} sent` : ''}{n?.held ? ` · ${n.held.toLocaleString()} held` : ''}</span>}
              end={<Pill state={st.tone}>{st.word}</Pill>} />
          );
        })}
      </Panel>
    </div>
  );
}
