import { useEffect, useState } from 'react';
import { api } from '@/api';
import { SignIn } from '@/SignIn';
import { Console } from '@/Console';

/**
 * Which screen, decided by asking the service rather than by trusting a flag.
 *
 * The session lives in an HttpOnly cookie, so script cannot read it — which is
 * the point of HttpOnly, and means "am I signed in?" is a request, not a
 * variable. It is asked once on load and again whenever a call returns 401.
 */
export function App() {
  const [me, setMe] = useState<{ email: string; name: string; gates: string[] } | null>(null);
  const [checked, setChecked] = useState(false);

  const ask = () =>
    api.me()
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setChecked(true));

  useEffect(() => { ask(); }, []);

  // Nothing at all until we know: flashing the sign-in form at somebody who is
  // already signed in reads as having been logged out.
  if (!checked) return null;
  return me
    ? <Console me={me} onOut={() => setMe(null)} />
    : <SignIn onIn={ask} />;
}
