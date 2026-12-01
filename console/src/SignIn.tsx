import { useState } from 'react';
import { api, ApiError } from '@/api';
import { Button, Field, Input } from '@/components/ui/primitives';

/**
 * One credential, shared by the organisers.
 *
 * Deliberately says nothing about which half was wrong — the service does not
 * distinguish them either, and a screen that helpfully said "no such address"
 * would undo that. The lockout message is the exception: being told to wait is
 * useful and reveals nothing, since it happens on right and wrong passwords
 * alike once the count is reached.
 */
export function SignIn({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.login(email, password);
      onIn();
    } catch (err) {
      const e2 = err as ApiError;
      setError(
        e2.message === 'too-many-attempts' ? 'Too many attempts. Try again in fifteen minutes.'
        : e2.status === 503 ? 'AMS has no sign-in configured. Ask the organiser who runs it.'
        : 'The email or the password is wrong.',
      );
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="panel grid w-full max-w-[360px] gap-5 p-6">
        <div>
          <h1 className="t-title">AMS</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">Attendee management for DevFest Gandhinagar ’26</p>
        </div>

        <div className="grid gap-4">
          <Field label="Email">
            <Input type="email" autoComplete="username" required autoFocus
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>

        {error && (
          <p role="alert" className="flex gap-1.5 text-[13px] leading-[1.5] text-[var(--broken)]">
            <span aria-hidden className="mt-[6px] size-[7px] flex-none rounded-full bg-[var(--broken)]" />{error}
          </p>
        )}

        <Button type="submit" variant="primary" className="h-10 w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </main>
  );
}
