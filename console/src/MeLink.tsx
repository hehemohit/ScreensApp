import { useEffect, useState } from 'react';
import { api, type MeLinkPerson } from '@/api';
import { Button, Empty, ErrorNote, Field, Input, Panel, Pill } from '@/components/ui/primitives';
import { delivered } from '@/lib/mail';

/**
 * Handing somebody the link to their own page, at the desk.
 *
 * The mail covers the ordinary case and goes out on its own when they are
 * checked in. This screen is for every other case, and there are more of them
 * than you would think: the address on the booking is wrong, the mail went to
 * spam, they deleted it, they are on a borrowed phone, or they simply have not
 * got it yet and are standing here now.
 *
 * So the QR is the primary thing and the resend is secondary. Turning a screen
 * round is faster than typing an address, and it works for somebody whose
 * address we never had.
 */
export function MeLink({ initial = '' }: { initial?: string }) {
  const [q, setQ] = useState('');
  const [people, setPeople] = useState<MeLinkPerson[] | null>(null);
  const [shown, setShown] = useState<MeLinkPerson | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function find(term: string) {
    setQ(term);
    setShown(null);
    if (term.trim().length < 2) { setPeople(null); return; }
    try {
      setError('');
      const r = await api.meLink(term);
      setPeople(r.people);
      // A badge scan reads as one exact match: skip the list and show the code,
      // because at a door the next action is always "turn the screen round".
      if (r.people.length === 1) setShown(r.people[0]);
    } catch {
      setError('The lookup did not answer. Check the connection and try again.');
    }
  }

  // Sent here from the day's board with somebody's booking: look them up at once.
  useEffect(() => { if (initial) void find(initial); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [initial]);

  if (error) return <ErrorNote title="Could not look that up">{error}</ErrorNote>;

  return (
    <div className="grid gap-4">
      <Panel title="Show someone their page" help="Scan a badge, or type a name.">
        <div className="px-4 py-3">
          <Field label="Badge code or name">
            <Input value={q} autoFocus placeholder="Scan a badge, or type a name"
              onChange={(e) => find(e.target.value)} />
          </Field>
        </div>
      </Panel>

      {shown ? <Card person={shown} busy={busy} setBusy={setBusy} onBack={() => setShown(null)} />
        : people && people.length === 0 ? <Empty title="Nobody by that name">Try a badge code, or fewer letters.</Empty>
        : people ? (
          <Panel title="Matches" count={people.length}>
            <ul className="divide-y divide-[var(--line)]">
              {people.map((p) => (
                <li key={p.booking_id}>
                  <button className="w-full px-4 py-3 text-left hover:bg-[var(--panel-2)]" onClick={() => setShown(p)}>
                    <span className="block text-[14px] text-[var(--ink)]">{p.name}</span>
                    <span className="block text-[12.5px] text-[var(--ink-2)]">
                      {p.organisation || '—'} · {p.reg_status === 'checked_in' ? 'checked in' : 'not in yet'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
    </div>
  );
}

function Card({ person, busy, setBusy, onBack }: {
  person: MeLinkPerson; busy: boolean; setBusy: (b: boolean) => void; onBack: () => void;
}) {
  const [to, setTo] = useState('');
  const [said, setSaid] = useState('');

  async function again() {
    setBusy(true);
    setSaid('');
    const r = await api.resendMeLink(person.booking_id, to.trim() || undefined);
    setBusy(false);
    // It is sent in the same request, so this says what happened and not what was asked for.
    setSaid(r.ok
      ? delivered(r.email ?? 'them', r.delivery).text
      : r.reason === 'bad-address' ? 'That does not look like an email address.'
      : r.reason === 'no-address' ? 'No address on file — type one above.'
      : r.reason === 'blocked' ? 'Mail to that address is blocked: it bounced or was marked as spam. Type another, or show them the code.'
      : r.reason === 'too-soon' ? 'Their link went to this address less than a minute ago. Give it a moment, or show them the code.'
      : r.reason === 'too-many' ? 'Too many mails have been sent by hand in the last hour. Show them the code instead.'
      : r.reason === 'no-template' ? 'The template for this mail is missing on this server. Show them the code, and tell whoever runs the server.'
      : 'Could not send it. Try again.');
    if (r.ok) setTo('');
  }

  return (
    <Panel
      title={person.name}
      right={<Pill state={person.reg_status === 'checked_in' ? 'through' : 'held'}>
        {person.reg_status === 'checked_in' ? 'Checked in' : 'Not in yet'}
      </Pill>}
      action={<Button size="sm" onClick={onBack}>Back</Button>}
    >
      <div className="px-4 py-4 grid gap-4">
        <p className="text-[13px] text-[var(--ink-2)]">
          Ask them to scan this with their phone camera. It opens their own page —
          badge, stands, questions and the people they meet.
        </p>

        {/*
          * The server renders the QR, the same way export-badges.ts does, so
          * there is one implementation of "what this code says" rather than
          * two that can drift.
          */}
        <div
          className="mx-auto w-[min(260px,70vw)] rounded bg-white p-3"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: person.qr }}
        />

        <p className="text-center text-[12px] text-[var(--ink-3)]">
          This link is theirs alone. Do not photograph it or pass it on.
        </p>

        <div className="border-t border-[var(--line)] pt-4 grid gap-3">
          <Field
            label="Or email it"
            help={person.has_email
              ? 'Leave blank to use the address on their booking.'
              : 'No address on their booking — type one to send it.'}
          >
            <Input value={to} type="email"
              placeholder={person.has_email ? 'Address on file' : 'their@address.com'}
              onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex items-center gap-3">
            <Button variant="primary" disabled={busy || (!person.has_email && !to.trim())} onClick={again}>
              {busy ? 'Sending…' : 'Send their page'}
            </Button>
            {said && <span className="text-[12.5px] text-[var(--ink-2)]">{said}</span>}
          </div>
          {/*
            * Said plainly, because the person doing it should know it is not
            * anonymous. A me link is a key to somebody's page.
            */}
          <p className="text-[12px] text-[var(--ink-3)]">
            Sending is recorded against your account.
          </p>
        </div>
      </div>
    </Panel>
  );
}
