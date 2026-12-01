// The Stage console inside the screens app (the organiser, 22 Oct): the day
// itself, on a laptop at the desk, signed in for the stage and nothing else.
// AMS keeps the setup; this is the other half (Stage.tsx, `only`).
//
// The app answers the sign-in and the sign-out itself and keeps the token
// (screens-app/main.mjs): this page only ever sees who is signed in. Every
// other call goes through the app to AMS with that token, and the socket goes
// straight to AMS, which hears the same token from the app.
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Socket } from 'socket.io-client';
import { api, ApiError } from '@/api';
import { Stage } from '@/Stage';
import { Sound } from '@/Sound';
import { LiveContext, openSocket } from '@/live';
import { Button, Field, Input } from '@/components/ui/primitives';
import './index.css';

type Me = { email: string; name: string; gates: string[] };

/** What each no from AMS means at the desk, and a plain word for the rest. */
function sayWhy(err: unknown): string {
  if (!(err instanceof ApiError)) return 'AMS did not answer. Check this laptop is on the venue network.';
  if (err.message === 'no-pin') return 'No PIN is set yet. The organiser sets it on the Stage screen in AMS.';
  if (err.message === 'needs-stage') return 'The stage console is switched off in AMS. Ask the organiser.';
  if (err.message === 'too-many-attempts') return 'Too many tries. Wait a moment and try again.';
  if (err.status === 401) return 'That is not the screens’ PIN.';
  return 'AMS did not answer. Check this laptop is on the venue network.';
}

/** The console opens with the screens' PIN alone, six digits (the organiser, 23 Oct). */
function AppSignIn({ onIn }: { onIn: (me: Me) => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = /^\d{6}$/.test(pin);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      onIn(await api.appPinSignIn(pin));
    } catch (err) {
      setError(sayWhy(err));
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="panel grid w-full max-w-[360px] gap-5 p-6">
        <div>
          <h1 className="t-title">The stage</h1>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">The screens’ PIN, from the stage manager.</p>
        </div>
        <Field label="PIN">
          <Input type="password" inputMode="numeric" autoComplete="off" maxLength={6} required autoFocus value={pin}
            aria-label="The screens' PIN" className="fig tracking-[0.3em]" onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        </Field>
        {error && (
          <p role="alert" className="flex gap-1.5 text-[13px] leading-[1.5] text-[var(--broken)]">
            <span aria-hidden className="mt-[6px] size-[7px] flex-none rounded-full bg-[var(--broken)]" />{error}
          </p>
        )}
        <Button type="submit" variant="primary" className="h-10 w-full" disabled={busy || !ready}>
          {busy ? 'Opening…' : 'Open the stage'}
        </Button>
      </form>
    </main>
  );
}

function Day({ me, onOut }: { me: Me; onOut: () => void }) {
  const socketRef = useRef<Socket | null>(null);
  if (!socketRef.current) socketRef.current = openSocket();
  const socket = socketRef.current;

  useEffect(() => {
    // As Console.tsx: only `unauthorised` is a sign-out; anything else is tried again.
    const onError = (e: Error) => {
      if (e?.message === 'unauthorised') { onOut(); return; }
      if (!socket.active) setTimeout(() => socket.connect(), 2000);
    };
    const onDisconnect = (reason: string) => { if (reason === 'io server disconnect') setTimeout(() => socket.connect(), 500); };
    socket.on('connect_error', onError);
    socket.on('disconnect', onDisconnect);
    socket.connect();
    // A token runs out after three days, or loses the stage: asked once a minute, so the console goes back to its sign-in rather than sitting dead.
    const t = setInterval(() => { api.me().catch((e) => { if (e instanceof ApiError && e.status === 401) onOut(); }); }, 60_000);
    return () => {
      clearInterval(t);
      socket.off('connect_error', onError);
      socket.off('disconnect', onDisconnect);
      socket.disconnect();
    };
  }, [socket, onOut]);

  const out = useCallback(() => { void api.appSignOut().catch(() => {}).finally(onOut); }, [onOut]);
  const [view, setView] = useState<'stage' | 'sound'>('stage');
  return (
    <LiveContext.Provider value={socket}>
      {/* The Sound page a press away (23 Oct); the sound itself keeps playing either way. */}
      {view === 'sound'
        ? <Sound send={(p) => api.press(p).then(() => true, () => false)} onBack={() => setView('stage')} />
        : <Stage gates={me.gates} only="day" signOut={{ who: me.name || me.email, out }} onSound={() => setView('sound')} />}
    </LiveContext.Provider>
  );
}

function AppConsole() {
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    api.me().then(setMe).catch(() => setMe(null)).finally(() => setChecked(true));
  }, []);
  const onOut = useCallback(() => setMe(null), []);
  // Nothing until we know, as App.tsx: a sign-in flashed at somebody signed in reads as a sign-out.
  if (!checked) return null;
  return me ? <Day me={me} onOut={onOut} /> : <AppSignIn onIn={setMe} />;
}

createRoot(document.getElementById('root')!).render(<StrictMode><AppConsole /></StrictMode>);
