import { useEffect, useState } from 'react';
import { api, type MedicalNote, type PrefsSummary } from '@/api';
import { Button, Empty, ErrorNote, Figure, Panel, Skeleton } from '@/components/ui/primitives';
import { useLive } from '@/live';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const FOODS: [string, string][] = [['regular', 'Regular'], ['jain', 'Jain']];
const GENDERS: [string, string][] = [
  ['woman', 'Woman'], ['man', 'Man'], ['non_binary', 'Non-binary'],
  ['self_described', 'Self-described'], ['undisclosed', 'Prefer not to say'],
];
const AGE_BANDS: [string, string][] = [
  ['under_18', '18 and under'], ['19_21', '19-21'], ['22_25', '22-25'],
  ['26_30', '26-30'], ['31_40', '31-40'], ['41_plus', '41 and over'],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (ms: number) => { const d = new Date(ms); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

/** Quote a CSV cell only when it needs it; names carry commas. */
const cell = (v: string | null) => {
  const s = v ?? '';
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** A share that never says 0% for something that happened: one answer of 689 is "<1%". */
const pct = (n: number, of: number) => {
  if (!of || !n) return '0%';
  const p = Math.round((n / of) * 100);
  return p === 0 ? '<1%' : `${p}%`;
};

/**
 * The notes attendees left for the first-aid team.
 *
 * Rendered only for somebody holding `medical`, and it asks the server rather
 * than reading a field off the preferences summary: the screen every organiser
 * opens should not carry health data even when it is not drawn.
 *
 * The deletion date is on screen because a promise made on the form — "we
 * delete it a week after DevFest" — is only kept if the people who can see it
 * know when that is.
 */
function MedicalNotes() {
  const [data, setData] = useState<{ notes: MedicalNote[]; delete_after: number } | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => api.medicalNotes().then(setData).catch(() => setError('The notes did not load.'));
  useEffect(() => { load(); }, []);

  function download() {
    if (!data) return;
    const head = 'booking_id,name,ticket,note';
    const lines = data.notes.map((n) => [n.booking_id, n.name, n.ticket_name, n.medical_note].map(cell).join(','));
    const warning = 'For the first-aid team on the day. Destroy this file after the event.';
    const blob = new Blob([`\ufeff${[`# ${warning}`, head, ...lines].join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'devfest-medical-notes.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function wipe() {
    setBusy(true);
    try { await api.deleteMedicalNotes(); await load(); } finally { setBusy(false); setConfirming(false); }
  }

  if (error) return <ErrorNote title={error}>Reload the page to try again.</ErrorNote>;
  if (!data) return <Skeleton rows={3} />;

  return (
    <Panel title="Medical notes" count={data.notes.length}
      help={<>What attendees asked the first-aid team to know. Deleted automatically on <strong>{dayOf(data.delete_after)}</strong>, and on no other screen.</>}
      action={data.notes.length > 0 ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" onClick={download}>Download for first aid</Button>
          {confirming ? (
            <span className="flex items-center gap-1.5">
              <span className="text-[12px] text-[var(--ink-2)]">Delete all {data.notes.length}?</span>
              <Button size="sm" variant="danger" disabled={busy} onClick={wipe}>Yes, delete</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
            </span>
          ) : <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>Delete them now…</Button>}
        </div>
      ) : undefined}>
      {data.notes.length === 0
        ? <Empty title="Nobody has left a note">The question is optional, and most people have nothing to tell us.</Empty>
        : data.notes.map((n) => (
          <div key={n.booking_id} className="grid gap-1 border-b px-4 py-3 last:border-b-0">
            <p className="t-identity">{n.name} <span className="fig ml-1 text-[12px] font-normal text-[var(--ink-3)]">{n.booking_id}</span></p>
            <p className="text-[13.5px] leading-[1.55]" style={{ whiteSpace: 'pre-line' }}>{n.medical_note}</p>
          </div>
        ))}
    </Panel>
  );
}

/**
 * What to order and what to cater for, from attendees' "me" pages.
 *
 * The shirt order is the screen's subject, so it gets the chart; food is two
 * bars; and what is still unanswered is said as a count, because that is what
 * the reminder campaign goes to.
 */
export function Preferences({ gates = [] }: { gates?: string[] }) {
  const [s, setS] = useState<PrefsSummary | null>(null);
  const [error, setError] = useState(false);

  // Answers arrive in a wave the hour after the mail goes out, and this is the
  // screen somebody leaves open to watch them.
  useLive('prefs', (d: PrefsSummary) => setS(d));
  // The shirt and food counts need `campaigns`. Somebody who holds only
  // `medical` is here for the notes, and asking for a summary they may not
  // have would show them a failure instead.
  const counts = gates.includes('campaigns');
  useEffect(() => {
    if (!counts) return;
    api.prefs().then(setS).catch(() => setError(true));
  }, [counts]);

  if (!counts) {
    return (
      <div className="grid gap-4">
        <div>
          <h1 className="t-title">Preferences</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">The notes attendees left for the first-aid team.</p>
        </div>
        <MedicalNotes />
      </div>
    );
  }

  if (error) return <ErrorNote title="Preferences did not load">Check the connection and reload the page.</ErrorNote>;
  if (!s) return <Skeleton rows={6} />;

  function download() {
    // "Not answered" is its own value, so the printer and the caterer see a
    // gap as a gap rather than an empty cell that reads like a mistake.
    const na = (v: string | null) => v ?? 'Not answered';
    const head = 'booking_id,name,organisation,ticket,tshirt_size,food,size_from,answered_at';
    const lines = s!.rows.map((r) => [r.booking_id, r.name, r.organisation, r.ticket_name, na(r.tshirt_size),
      na(r.food), r.size_from, r.answered_at].map(cell).join(','));
    const blob = new Blob([`﻿${[head, ...lines].join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'devfest-preferences.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadDemographics() {
    // Counts, not people: this file cannot identify anybody, which is the
    // whole reason it exists separately from the printer's one.
    const lines = [
      'question,answer,count,share_of_answered',
      ...GENDERS.map(([k, label]) => `gender,${cell(label)},${s!.genders[k] ?? 0},${pct(s!.genders[k] ?? 0, s!.answered)}`),
      ...AGE_BANDS.map(([k, label]) => `age,${cell(label)},${s!.age_bands[k] ?? 0},${pct(s!.age_bands[k] ?? 0, s!.answered)}`),
      `answered,total,${s!.answered},100%`,
    ];
    const blob = new Blob([`\ufeff${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a2 = document.createElement('a');
    a2.href = URL.createObjectURL(blob);
    a2.download = 'devfest-demographics.csv';
    a2.click();
    URL.revokeObjectURL(a2.href);
  }

  const withSize = s.attendees - s.no_size;
  const withFood = s.attendees - s.no_food;
  const top = Math.max(1, ...SIZES.map((z) => s.sizes[z] ?? 0));
  const most = SIZES.reduce((a, z) => ((s.sizes[z] ?? 0) > (s.sizes[a] ?? 0) ? z : a), SIZES[0]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="t-title">Preferences</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">
            What to order and cater for. Counts cover the <span className="fig">{s.attendees.toLocaleString()}</span> bookings that are not cancelled.
          </p>
        </div>
        <Button variant="primary" onClick={download}>Download CSV</Button>
      </div>

      <Panel title="T-shirt sizes"
        action={<span className="fig text-[12px] text-[var(--ink-2)]">{withSize.toLocaleString()} with a size · {pct(withSize, s.attendees)}</span>}
        help={s.from_konfhub > 0 ? `${s.from_konfhub.toLocaleString()} of these came from KonfHub and have not been confirmed on the attendee’s page yet.` : undefined}>
        <div className="grid grid-cols-7 items-end gap-2 px-4 pb-3 pt-5 sm:gap-4" role="img"
          aria-label={SIZES.map((z) => `${z}: ${s.sizes[z] ?? 0}`).join(', ')}>
          {SIZES.map((z) => {
            const n = s.sizes[z] ?? 0;
            return (
              <div key={z} className="grid justify-items-stretch gap-1.5">
                <span className="fig text-center text-[14px] font-semibold">{n.toLocaleString()}</span>
                <span className="block rounded-t-[3px]" style={{
                  height: `${Math.max(4, (n / top) * 150)}px`,
                  background: z === most && n > 0 ? 'var(--ink)' : 'color-mix(in srgb, var(--ink) 18%, var(--panel))',
                }} />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-7 gap-2 border-t px-4 py-2.5 sm:gap-4">
          {SIZES.map((z) => <span key={z} className="text-center text-[13px] font-semibold">{z}</span>)}
        </div>
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Food"
          action={<span className="fig text-[12px] text-[var(--ink-2)]">{withFood.toLocaleString()} answered · {pct(withFood, s.attendees)}</span>}>
          <div className="grid">
            {FOODS.map(([k, label], i) => {
              const n = s.foods[k] ?? 0;
              return (
                <div key={k} className="grid grid-cols-[80px_1fr_auto] items-center gap-3 border-b px-4 py-3.5 last:border-b-0">
                  <span className="text-[14px]">{label}</span>
                  <span className="h-2.5 rounded-full bg-[var(--line)]">
                    <span className="block h-2.5 rounded-full" style={{
                      width: `${(n / Math.max(1, withFood)) * 100}%`,
                      background: i === 0 ? 'var(--ink)' : 'color-mix(in srgb, var(--ink) 45%, var(--panel))',
                    }} />
                  </span>
                  <span className="fig text-right text-[14px] font-semibold">{n.toLocaleString()} <span className="text-[12px] font-normal text-[var(--ink-3)]">{pct(n, withFood)}</span></span>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Who is coming" count={`${s.answered.toLocaleString()} answered`}
          help="Counts only. Gender and age were asked for the report, so this screen never lists them against a name.">
          <div className="grid gap-0 sm:grid-cols-2">
            <div className="border-b sm:border-b-0 sm:border-r">
              <div className="lbl px-4 pt-3">Gender</div>
              {GENDERS.map(([k, label]) => {
                const n = s.genders[k] ?? 0;
                return (
                  <div key={k} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2">
                    <span className="truncate text-[13.5px]">{label}</span>
                    <span className="fig text-[13.5px] font-semibold">{n.toLocaleString()}
                      <span className="ml-1.5 text-[12px] font-normal text-[var(--ink-3)]">{pct(n, s.answered)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div>
              <div className="lbl px-4 pt-3">Age</div>
              {AGE_BANDS.map(([k, label]) => {
                const n = s.age_bands[k] ?? 0;
                return (
                  <div key={k} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2">
                    <span className="truncate text-[13.5px]">{label}</span>
                    <span className="fig text-[13.5px] font-semibold">{n.toLocaleString()}
                      <span className="ml-1.5 text-[12px] font-normal text-[var(--ink-3)]">{pct(n, s.answered)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="border-t px-4 py-2.5">
            <Button size="sm" onClick={downloadDemographics}>Download the counts</Button>
            <span className="t-help ml-3">No names, no booking ids.</span>
          </div>
        </Panel>

        {gates.includes('medical') && <MedicalNotes />}

        <Panel title="Still to answer">
          <div className="grid grid-cols-2 divide-x">
            <Figure n={s.no_size.toLocaleString()} label="No shirt size" state={s.no_size ? 'moving' : undefined}
              hint="No size from KonfHub or their page" />
            <Figure n={s.no_food.toLocaleString()} label="No food choice" state={s.no_food ? 'moving' : undefined}
              hint="Nobody has been asked before this" />
          </div>
          <p className="t-help border-t px-4 py-2.5">
            The reminder campaign (“Ticket-holders who have not answered preferences”) mails only the people counted here.
            The CSV writes “Not answered” as its own value.
          </p>
        </Panel>
      </div>
    </div>
  );
}
