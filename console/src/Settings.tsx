import { useCallback, useEffect, useState } from 'react';
import { api, type AmsUser } from '@/api';
import { Button, Empty, ErrorNote, Field, Input, Panel, Pill, Skeleton } from '@/components/ui/primitives';
import { GATE_MEANS, ROLES, offered, roleOfGates, type Role } from '@/lib/roles';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso: string | null) => {
  if (!iso) return 'Never signed in';
  const d = new Date(iso);
  return `Last in ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/* ---- adding someone ------------------------------------------------------- */

function AddPerson({ gates, onAdded, onCancel }: { gates: string[]; onAdded: () => void; onCancel: () => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('Volunteer');
  const [custom, setCustom] = useState<string[]>(['checkin']);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const chosen = role === 'Custom' ? custom : ROLES.find((r) => r.role === role)!.gates;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const out = await api.addUser({ email, name, password, gates: chosen });
    setBusy(false);
    if (!out.ok) return setError(out.error ?? 'That did not work.');
    onAdded();
  }

  return (
    <Panel title="Add someone">
      <form onSubmit={submit} className="grid gap-4 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password" help="At least 10 characters. Give it to them in person or by call, not in the same message as the email.">
            <Input required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>

        <fieldset className="grid gap-2">
          <legend className="lbl mb-2">What they may do</legend>
          {[...ROLES, { role: 'Custom' as const, gates: [], what: 'Choose the permissions one by one.' }].map((r) => (
            <label key={r.role} className="flex cursor-pointer items-start gap-2.5 rounded-[var(--r)] border px-3 py-2.5 text-[13.5px]"
              style={role === r.role ? { borderColor: 'var(--accent)', background: 'var(--accent-bg)' } : undefined}>
              <input type="radio" name="role" className="mt-0.5" checked={role === r.role} onChange={() => setRole(r.role)} />
              <span><strong>{r.role}</strong> <span className="text-[var(--ink-2)]">— {r.what}</span></span>
            </label>
          ))}
          {role === 'Custom' && (
            <div className="grid gap-1.5 pl-7">
              {gates.map((g) => (
                <label key={g} className="flex cursor-pointer items-start gap-2 text-[13px]">
                  <input type="checkbox" className="mt-0.5" checked={custom.includes(g)}
                    onChange={(e) => setCustom(e.target.checked ? [...custom, g] : custom.filter((x) => x !== g))} />
                  <span><strong>{GATE_MEANS[g]?.label ?? g}</strong> <span className="text-[var(--ink-2)]">— {GATE_MEANS[g]?.what ?? g}</span></span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {error && <p role="alert" className="text-[13px] text-[var(--broken)]">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={busy || chosen.length === 0}>{busy ? 'Adding…' : `Add as ${role === 'Custom' ? 'custom' : role.toLowerCase()}`}</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}

/* ---- one person ----------------------------------------------------------- */

function Person({ u, gates, isMe, onChange }: { u: AmsUser; gates: string[]; isMe: boolean; onChange: (msg?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const role = roleOfGates(u.gates);

  async function toggle(gate: string) {
    const next = u.gates.includes(gate) ? u.gates.filter((g) => g !== gate) : [...u.gates, gate];
    const out = await api.setGates(u.id, next);
    onChange(out.ok ? undefined : out.error ?? 'That did not work.');
  }

  return (
    <div className="border-b last:border-b-0" style={u.disabled_at ? { opacity: 0.6 } : undefined}>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="min-w-[min(100%,15rem)] flex-1">
          <p className="t-identity flex flex-wrap items-center gap-2">
            {u.name || u.email.split('@')[0]}
            {isMe && <span className="lbl">You</span>}
            {u.disabled_at && <Pill state="broken">Disabled</Pill>}
          </p>
          <p className="fig mt-0.5 truncate text-[12px] text-[var(--ink-2)]">{u.email}</p>
        </div>
        <span className="text-[12px] text-[var(--ink-3)]">{day(u.last_login)}</span>
        <Pill state={role === 'Organiser' ? 'through' : 'held'}>{role}</Pill>
        <Button size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Close' : 'Change…'}</Button>
      </div>

      {open && (
        <div className="grid gap-3 border-t bg-[var(--panel-2)] px-4 py-3">
          <div className="grid gap-1.5">
            {gates.map((g) => (
              // Nobody may take their own access away: with one holder, that
              // locks everybody out permanently.
              <label key={g} className="flex cursor-pointer items-start gap-2 text-[13px]">
                <input type="checkbox" className="mt-0.5" checked={u.gates.includes(g)}
                  disabled={!!u.disabled_at || (isMe && g === 'settings')} onChange={() => toggle(g)} />
                <span>
                  <strong>{GATE_MEANS[g]?.label ?? g}</strong> <span className="text-[var(--ink-2)]">— {GATE_MEANS[g]?.what ?? g}</span>
                  {isMe && g === 'settings' && <span className="t-help block">You cannot remove your own access to this.</span>}
                </span>
              </label>
            ))}
          </div>
          {!isMe && (confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">{u.disabled_at ? 'Let them sign in again?' : 'Stop them signing in? Their name stays on anything they did.'}</span>
              <Button size="sm" variant={u.disabled_at ? 'primary' : 'danger'}
                onClick={() => api.disableUser(u.id, !u.disabled_at).then(() => { setConfirming(false); onChange(); })}>
                {u.disabled_at ? 'Yes, enable' : 'Yes, disable'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
            </div>
          ) : (
            <div>
              <Button size="sm" variant={u.disabled_at ? 'default' : 'danger'} onClick={() => setConfirming(true)}>
                {u.disabled_at ? 'Enable this person…' : 'Disable this person…'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---- the screen ------------------------------------------------------------- */

export function Settings({ me }: { me: { email: string; gates: string[] } }) {
  const [users, setUsers] = useState<AmsUser[] | null>(null);
  const [gates, setGates] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback((msg?: string) => {
    if (msg) setError(msg);
    api.users().then((u) => { setUsers(u.users); setGates(offered(u.gates)); if (!msg) setError(''); })
      .catch(() => setError('The list of people did not load.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="t-title">Who has access</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">Changes take effect on that person's next click, not when their session ends.</p>
        </div>
        {!adding && <Button variant="primary" onClick={() => setAdding(true)}>Add someone</Button>}
      </div>

      {adding && <AddPerson gates={gates} onAdded={() => { setAdding(false); load(); }} onCancel={() => setAdding(false)} />}
      {error && <ErrorNote title={error}>Nothing was changed. Try again, or reload the page.</ErrorNote>}

      <Panel title="People" count={users?.length}
        help="Disabled people keep their row, so an old campaign still shows who released it.">
        {!users ? <Skeleton rows={3} className="border-0" /> : users.length === 0
          ? <Empty title="Nobody yet">Add the first person.</Empty>
          : users.map((u) => <Person key={u.id} u={u} gates={gates} isMe={u.email === me.email} onChange={load} />)}
      </Panel>
    </div>
  );
}
