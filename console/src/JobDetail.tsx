import { useCallback, useEffect, useState } from 'react';
import { api, type Job, type JobMail } from '@/api';
import { Button, ErrorNote, Input, Panel, Pill, Skeleton, type Tone } from '@/components/ui/primitives';
import { EXPERIENCE, FIELD_LABELS, JOB_TYPES, WORK_MODES, type Field } from '../../job-rules.ts';
import { Arrow } from '@/stage/Arrow';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (iso: string | null) => {
  if (!iso) return 'Not yet';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

export const JOB_STATE: Record<Job['status'], { tone: Tone; word: string }> = {
  pending: { tone: 'moving', word: 'Waiting' },
  approved: { tone: 'through', word: 'Live' },
  rejected: { tone: 'broken', word: 'Rejected' },
  removed: { tone: 'held', word: 'Taken down' },
  changes: { tone: 'held', word: 'Asked for a change' },
};
const MAIL_NAME: Record<string, string> = {
  job_received: 'We have your listing', job_live: 'Your listing is live',
  job_rejected: 'We did not publish it', job_edited: 'We made a change', job_changes: 'One thing before it goes up',
};
const ENUMS: Partial<Record<Field, Record<string, string>>> = {
  work_mode: WORK_MODES, job_type: JOB_TYPES, experience: EXPERIENCE,
};
const ROLE: Field[] = ['job_type', 'experience', 'location', 'work_mode', 'salary', 'apply_url'];
const COMPANY: Field[] = ['company', 'company_url', 'company_linkedin', 'hr_name', 'hr_email', 'hr_phone'];
const EDIT_GROUPS: [string, Field[]][] = [
  ['The role', ['title', 'job_type', 'experience', 'location', 'work_mode', 'salary', 'apply_url', 'description']],
  ['The company, and who to call', ['company', 'company_url', 'company_linkedin', 'company_logo', 'hr_name', 'hr_email', 'hr_phone']],
];
const LABEL: Partial<Record<Field, string>> = { job_type: 'Type', hr_name: 'HR contact', hr_email: 'Email', hr_phone: 'Phone', company: 'Company' };
const fieldCls = 'ams-input w-full rounded-[var(--r)] border border-[var(--line-strong)] bg-[var(--panel)] px-3 py-2 text-[14px] text-[var(--ink)]';

/** A link shown as its host and path, not the whole URL. */
const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/**
 * One listing, all of it, and the decision about it.
 *
 * Edits go through the same rules as the public form -- the server checks,
 * and its per-field messages land next to the field. Editing a live listing
 * mails the HR the names of the fields that changed, so the screen says so
 * before you save rather than after.
 */
export function JobDetail({ id, onChange }: { id: number; onChange: () => void }) {
  const [data, setData] = useState<{ job: Job; mails: JobMail[] } | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<Field, string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    api.jobDetail(id).then((d) => { setData(d); setMissing(false); }).catch(() => setMissing(true));
  }, [id]);
  useEffect(() => { setEditing(false); setRejecting(false); setAsking(false); setRemoving(false); setNotice(''); load(); }, [load]);

  if (missing) return <ErrorNote title={`There is no listing #${id}`}>It may have been removed. Pick another from the list.</ErrorNote>;
  if (!data) return <Skeleton rows={6} />;
  const { job, mails } = data;
  const st = JOB_STATE[job.status];

  function startEdit() {
    setDraft(Object.fromEntries(Object.keys(FIELD_LABELS).map((f) => [f, String(job[f as Field] ?? '')])) as Record<Field, string>);
    setErrors({}); setNotice(''); setEditing(true);
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    try {
      const { status, body } = await api.editJob(job.id, draft);
      if (status === 200) {
        const changed = (body.changed ?? []).map((f) => FIELD_LABELS[f as Field] ?? f);
        setNotice(!changed.length ? 'Nothing changed.'
          : job.status === 'approved' ? `Saved. ${job.hr_name} has been emailed that ${changed.join(', ')} changed.`
          : `Saved: ${changed.join(', ')}.`);
        setEditing(false); load(); onChange();
      } else if (status === 422 && body.fields) {
        setErrors(body.fields);
      } else {
        setErrors({ _: body.error ?? `That did not save (http ${status}).` });
      }
    } finally { setBusy(false); }
  }

  async function act(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    try {
      const r = await fn();
      setNotice(r.ok ? '' : `That did not go through (${r.error ?? 'unknown'}). Someone may have decided it already.`);
      setRejecting(false); setAsking(false); setRemoving(false); setReason('');
      load(); onChange();
    } finally { setBusy(false); }
  }

  const show = (f: Field) => {
    const v = String(job[f] ?? '');
    if (!v) return <span className="text-[var(--ink-3)]">{f === 'salary' ? 'Not given' : 'None'}</span>;
    if (ENUMS[f]) return ENUMS[f]![v] ?? v;
    if (f === 'apply_url' || f === 'company_url' || f === 'company_linkedin') {
      return <a className="break-all" href={v} target="_blank" rel="noopener noreferrer">{short(v)} <Arrow kind="out" size={12} /></a>;
    }
    if (f === 'hr_email') return <a className="fig" href={`mailto:${v}`}>{v}</a>;
    if (f === 'hr_phone') return <a className="fig" href={`tel:${v}`}>{v}</a>;
    if (f === 'salary') return <span className="fig">{v}</span>;
    return v;
  };

  const input = (f: Field) => {
    const v = draft?.[f] ?? '';
    const set = (value: string) => setDraft((d) => (d ? { ...d, [f]: value } : d));
    const invalid = errors[f] ? { 'aria-invalid': true as const } : {};
    if (ENUMS[f]) {
      return (
        <select className={`${fieldCls} h-10 py-0`} value={v} onChange={(e) => set(e.target.value)} {...invalid}>
          {Object.entries(ENUMS[f]!).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      );
    }
    if (f === 'description') {
      return <textarea className={`${fieldCls} min-h-[120px]`} maxLength={1000} value={v} onChange={(e) => set(e.target.value)} {...invalid} />;
    }
    return <Input value={v} onChange={(e) => set(e.target.value)} {...invalid} />;
  };

  const rows = (fields: Field[]) => (
    <dl className="grid gap-y-1.5 text-[13.5px]">
      {fields.map((f) => (
        <div key={f} className="flex justify-between gap-4">
          <dt className="flex-none text-[var(--ink-2)]">{LABEL[f] ?? FIELD_LABELS[f]}</dt>
          <dd className="m-0 min-w-0 text-right [overflow-wrap:anywhere]">{show(f)}</dd>
        </div>
      ))}
    </dl>
  );

  // The mail that has not gone yet, so the reviewer sees what approving does.
  const pendingLive = job.status === 'pending' && !mails.some((m) => m.template === 'job_live');

  return (
    <div className="grid gap-4">
      <section className="panel overflow-hidden">
        <header className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 className="t-subject [overflow-wrap:anywhere]">{job.title}</h2>
            <p className="mt-0.5 text-[13px] text-[var(--ink-2)] [overflow-wrap:anywhere]">{job.company} · submitted {when(job.created_at)}</p>
          </div>
          <Pill state={st.tone}>{st.word}</Pill>
        </header>

        {notice && <p role="status" className="border-b bg-[var(--panel-2)] px-5 py-2.5 text-[13px]">{notice}</p>}
        {errors._ && <p role="alert" className="border-b px-5 py-2.5 text-[13px] text-[var(--broken)]">{errors._}</p>}

        {editing ? (
          <div className="grid gap-6 p-5 md:grid-cols-2">
            {EDIT_GROUPS.map(([name, fields]) => (
              <section key={name} className="grid content-start gap-3">
                <h3 className="lbl">{name}</h3>
                {fields.map((f) => (
                  <label key={f} className="grid gap-1.5">
                    <span className="text-[12.5px] font-medium text-[var(--ink-2)]">{FIELD_LABELS[f]}</span>
                    {input(f)}
                    {errors[f] && <span className="text-[12px] text-[var(--broken)]">{errors[f]}</span>}
                  </label>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 md:divide-x">
            {/* min-w-0 on both columns, and text that breaks anywhere: a posting typed as one long unbroken string (a URL pasted over and over) ran out of its column and across the next. */}
            <section className="grid min-w-0 content-start gap-3 p-5">
              <h3 className="lbl">The role</h3>
              {rows(ROLE)}
              <p className="min-w-0 border-t pt-3 text-[13.5px] leading-[1.6] [overflow-wrap:anywhere]" style={{ whiteSpace: 'pre-line' }}>{job.description}</p>
            </section>
            <section className="grid min-w-0 content-start gap-3 p-5">
              <h3 className="lbl">The company, and who to call</h3>
              {rows(COMPANY)}
              <div className="flex items-center gap-3 rounded-[var(--r)] border px-3 py-2.5">
                {job.company_logo
                  ? <img src={job.company_logo} alt="" referrerPolicy="no-referrer" className="size-10 flex-none rounded-[var(--r)] border bg-white object-contain p-1" />
                  : <span aria-hidden className="size-10 flex-none rounded-[var(--r)] border bg-[var(--panel-2)]" />}
                <span className="text-[12.5px] leading-[1.45] text-[var(--ink-2)]">
                  {job.company_logo ? 'Logo loads from an external link. Check it renders before approving.'
                    : 'No logo given. The board shows the company’s initials instead.'}
                </span>
              </div>
              <p className="flex gap-2 rounded-[var(--r)] bg-[var(--accent-bg)] px-3 py-2.5 text-[12.5px] leading-[1.45]"
                style={{ border: '1px solid color-mix(in srgb, var(--accent) 22%, transparent)' }}>
                <span aria-hidden className="grid size-4 flex-none place-items-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--on-accent)]">i</span>
                The name and phone are shown only here, so you can ring to check the listing is real. They are never published.
              </p>
            </section>
          </div>
        )}

        <footer className="grid gap-3 border-t bg-[var(--panel-2)] px-5 py-4">
          {editing ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={busy} onClick={save}>Save changes</Button>
              <Button variant="ghost" onClick={() => { setEditing(false); setErrors({}); }}>Cancel</Button>
              {job.status === 'approved' && <span className="t-help">This listing is live. Saving emails {job.hr_name} the names of the fields you changed.</span>}
            </div>
          ) : rejecting ? (
            <div className="grid gap-2">
              <label className="lbl" htmlFor={`reason-${job.id}`}>Reason for {job.hr_name}</label>
              <textarea id={`reason-${job.id}`} className={`${fieldCls} min-h-[70px]`} maxLength={300}
                placeholder="Optional. Sent in the email; leave it empty for a polite default."
                value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="danger" disabled={busy} onClick={() => act(() => api.rejectJob(job.id, reason))}>Reject and email</Button>
                <Button variant="ghost" onClick={() => { setRejecting(false); setReason(''); }}>Cancel</Button>
              </div>
            </div>
          ) : asking ? (
            <div className="grid gap-2">
              <label className="lbl" htmlFor={`ask-${job.id}`}>What needs to change, for {job.hr_name}</label>
              <textarea id={`ask-${job.id}`} className={`${fieldCls} min-h-[70px]`} maxLength={300}
                placeholder="One thing, in plain words. It goes in the email and on their status page; they edit by their link and it comes back here."
                value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="primary" disabled={busy || !reason.trim()} onClick={() => act(() => api.askJob(job.id, reason))}>Ask and email</Button>
                <Button variant="ghost" onClick={() => { setAsking(false); setReason(''); }}>Cancel</Button>
              </div>
            </div>
          ) : removing ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">Take it off the board? {job.hr_name} is not emailed.</span>
              <Button variant="danger" disabled={busy} onClick={() => act(() => api.removeJob(job.id))}>Yes, take down</Button>
              <Button variant="ghost" onClick={() => setRemoving(false)}>Cancel</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {job.status === 'pending' && (
                <>
                  <Button disabled={busy} onClick={() => act(() => api.approveJob(job.id))} className="border-[var(--through)] bg-[var(--through)] text-[var(--panel)] hover:opacity-90">
                    Approve and publish
                  </Button>
                  <Button onClick={() => setAsking(true)}>Ask for a change…</Button>
                  <Button onClick={() => setRejecting(true)}>Reject…</Button>
                  <Button onClick={startEdit}>Edit before publishing</Button>
                  <span className="t-help sm:ml-auto">Approving emails {job.hr_name} that the listing is live.</span>
                </>
              )}
              {job.status === 'approved' && (
                <>
                  <Button onClick={startEdit}>Edit</Button>
                  <span className="sm:ml-auto" />
                  <Button variant="danger" onClick={() => setRemoving(true)}>Take down…</Button>
                </>
              )}
              {job.status === 'rejected' && <Button onClick={startEdit}>Edit</Button>}
              {job.status === 'changes' && <span className="t-help">Waiting on {job.hr_name}: “{job.change_note}”. It comes back to Waiting when they send it again.</span>}
              {job.status === 'removed' && <span className="t-help">Taken down. It is no longer on the board.</span>}
            </div>
          )}
        </footer>
      </section>

      <Panel title="Mail to the HR contact">
        {mails.length || pendingLive ? (
          <div className="scroll-x">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b">
                  <th className="lbl px-4 py-2 text-left">Mail</th>
                  <th className="lbl px-4 py-2 text-left">State</th>
                  <th className="lbl px-4 py-2 text-right">Sent</th>
                </tr>
              </thead>
              <tbody>
                {mails.map((m) => (
                  <tr key={m.tag} className="border-b last:border-0">
                    <td className="px-4 py-2.5">
                      {MAIL_NAME[m.template] ?? m.template}
                      {m.error && <div className="text-[12px] text-[var(--broken)]">{m.error}</div>}
                    </td>
                    <td className="px-4 py-2.5"><Pill state={m.state} /></td>
                    <td className="fig px-4 py-2.5 text-right text-[var(--ink-2)]">{when(m.sent_at)}</td>
                  </tr>
                ))}
                {pendingLive && (
                  <tr>
                    <td className="px-4 py-2.5">{MAIL_NAME.job_live}</td>
                    <td className="px-4 py-2.5"><Pill state="held">Goes when you approve</Pill></td>
                    <td className="px-4 py-2.5 text-right text-[var(--ink-3)]">Not yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : <p className="px-4 py-4 text-[13px] text-[var(--ink-2)]">No mail yet. A blocked HR address is never mailed.</p>}
        <ul className="t-help grid gap-1 border-t px-4 py-3">
          <li>Submitted {when(job.created_at)}{job.submitter_ip ? ` from ${job.submitter_ip}` : ''}.</li>
          {job.decided_by && (
            <li>{job.status === 'approved' ? 'Approved' : job.status === 'rejected' ? 'Rejected' : job.status === 'removed' ? 'Taken down' : job.status === 'changes' ? 'Asked for a change' : 'Decided'} by {job.decided_by}, {when(job.decided_at)}.{job.reject_reason && <> Reason: “{job.reject_reason}”</>}</li>
          )}
          {job.edited_by && <li>Edited by {job.edited_by}, {when(job.edited_at)}{job.edit_count > 1 ? ` (${job.edit_count} edits in all)` : ''}.</li>}
        </ul>
      </Panel>
    </div>
  );
}
