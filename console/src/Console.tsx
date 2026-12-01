import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type Connection, type Stats, type TagRow } from '@/api';
import { Invite } from '@/Invite';
import { MailDesk } from '@/MailDesk';
import { Release } from '@/Release';
import { CampaignDetail } from '@/CampaignDetail';
import { Settings } from '@/Settings';
import { Door } from '@/Door';
import { Bunches } from './Bunches';
import { Welcome } from '@/Welcome';
import { Jobs } from '@/Jobs';
import { Feedback } from '@/Feedback';
import { Preferences } from '@/Preferences';
import { Questions } from '@/Questions';
import { Hunt } from '@/Hunt';
import { Stage } from '@/Stage';
import { Sound } from '@/Sound';
import { MeLink } from '@/MeLink';
import { Attendees } from '@/Attendees';
import { navFor, allItems, barFor, sheetFor, phaseAt, folded, daysAway, countdown, type Page, type Item, type GroupId } from '@/lib/nav';
import { isSystemTag, mailLinkOf, mailTabOf } from '@/lib/mail';
import { Overview } from '@/Overview';
import { Day } from '@/Day';
import { roleOf } from '@/lib/roles';
import { Button } from '@/components/ui/primitives';
import { LiveContext, openSocket, useLiveOn } from '@/live';
import type { Socket } from 'socket.io-client';

/* ---- the page ------------------------------------------------------------ */

/** `sub` is a screen inside a campaign: /campaigns/tickets-live/release. */
type Route = { page: Page; tag: string; sub?: string };

/** /campaigns/tickets-live -> { page: 'campaigns', tag: 'tickets-live' } */
const routeFrom = (path: string): Route => {
  const [, first = '', second = '', third = ''] = path.split('/');
  if (first === 'campaigns') return { page: 'campaigns', tag: decodeURIComponent(second), sub: third };
  if (first === 'system') return { page: 'system', tag: '' };
  if (first === 'questions') return { page: 'questions', tag: '' };
  if (first === 'welcome') return { page: 'welcome', tag: '' };
  if (first === 'invite') return { page: 'invite', tag: '' };
  if (first === 'mail') return { page: 'mail', tag: '' };
  if (first === 'blocked') return { page: 'blocked', tag: '' };
  if (first === 'settings') return { page: 'settings', tag: '' };
  if (first === 'door') return { page: 'door', tag: '' };
  if (first === 'bunches') return { page: 'bunches', tag: '' };
  if (first === 'sounddesk') return { page: 'sounddesk', tag: '' };
  // Reloading or bookmarking the screen has to come back to it; for a day the
  // nav knew this page and the address bar did not.
  if (first === 'melink') return { page: 'melink', tag: decodeURIComponent(second) };
  if (first === 'jobs') return { page: 'jobs', tag: decodeURIComponent(second) };
  // One person's address is the screen's address plus their booking: /attendees/<booking_id>.
  if (first === 'attendees') return { page: 'attendees', tag: decodeURIComponent(second) };
  if (first === 'feedback') return { page: 'feedback', tag: '' };
  if (first === 'preferences') return { page: 'preferences', tag: '' };
  if (first === 'hunt') return { page: 'hunt', tag: '' };
  if (first === 'stage') return { page: 'stage', tag: '' };
  return { page: 'overview', tag: '' };
};

export function Console({ me, onOut }: { me: { email: string; name: string; gates: string[] }; onOut: () => void }) {
  /*
   * Paths rather than hashes, because the server already serves the shell for
   * anything that is not an API call or a file — so /mail is a real URL that
   * can be bookmarked and reloaded, and the back button behaves.
   */
  /*
   * Somebody holding only `checkin` lands on the door rather than on an
   * overview built for campaign work. Their account is for one job; opening it
   * on somebody else's is a small daily insult.
   */
  const home: Page = me.gates.includes('campaigns') ? 'overview'
    : me.gates.includes('checkin') ? 'door'
    : me.gates.includes('stage') ? 'stage'
    : me.gates.includes('qa') ? 'questions'
    : me.gates.includes('calls') ? 'attendees'
    : me.gates.includes('jobs') ? 'jobs' : 'overview';
  const [route, setRoute] = useState<Route>(() => {
    const r = routeFrom(location.pathname);
    return r.page === 'overview' && location.pathname === '/' ? { page: home, tag: '' } : r;
  });
  const { page, tag, sub = '' } = route;

  const go = (p: Page, t = '', s = '') => {
    const path = p === 'overview' ? '/' : t ? `/${p}/${encodeURIComponent(t)}${s ? `/${s}` : ''}` : `/${p}`;
    history.pushState(null, '', path);
    setRoute({ page: p, tag: t, sub: t ? s : '' });
  };
  useEffect(() => {
    const onPop = () => setRoute(routeFrom(location.pathname));
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const [stats, setStats] = useState<Stats | null>(null);
  const [tags, setTags] = useState<TagRow[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [error, setError] = useState('');
  const [pendingJobs, setPendingJobs] = useState(0);
  const [updated, setUpdated] = useState<number | null>(null);

  const load = useCallback(() => {
    // Only ask for what this person may have. A door volunteer holds `checkin`
    // and would get a 403 for the outbox, which would then read as "could not
    // reach the service" — a lie about a permission.
    const mine = me.gates.includes('campaigns');
    // The header counts need `checkin`; a reviewer holding only `jobs` would
    // get a 403 and read it as "could not reach the service".
    const counts = me.gates.includes('checkin') || mine;
    const reviewer = me.gates.includes('jobs');
    Promise.all([
      counts ? api.stats() : Promise.resolve(null),
      mine ? api.tags() : Promise.resolve({ tags: [] }),
      mine ? api.sheets() : Promise.resolve({ connections: [], google: null }),
      reviewer ? api.jobCounts() : Promise.resolve(null),
    ])
      .then(([s, t, sh, jc]) => {
        setStats(s); setTags(t.tags); setConnections(sh.connections);
        setPendingJobs(jc?.pending ?? 0); setError(''); setUpdated(Date.now());
      })
      .catch((e: ApiError) => {
        // A session that has expired should return somebody to the sign-in
        // screen, not show them a broken console.
        if (e.status === 401) onOut();
        else setError('Could not reach the service.');
      });
  }, [onOut, me.gates]);

  const [live, setLive] = useState(false);
  const [latest, setLatest] = useState<{ name: string; at: number } | null>(null);

  // One socket for the whole tab, opened once and handed to the screens below.
  const socketRef = useRef<Socket | null>(null);
  if (!socketRef.current) socketRef.current = openSocket();
  const socket = socketRef.current;

  useEffect(() => {
    load();
    /*
     * A backstop, not the path.
     *
     * Every change arrives as an event carrying its numbers, and a reconnect
     * reloads everything, so this only covers the case nobody thought of. It
     * was a minute when the stream carried one event in total.
     */
    const t = setInterval(load, 5 * 60_000);

    const onConnect = () => { setLive(true); load(); };
    /*
     * The server hung up, so nothing will reconnect unless we do.
     *
     * `io server disconnect` is what disconnectSockets() looks like from here,
     * and it is how a gate change reaches an open console: the sockets are
     * dropped so the next handshake sorts the person into their new rooms.
     * Socket.IO deliberately does not retry after it, which would otherwise
     * leave a console dark for the rest of the day.
     */
    const onDisconnect = (reason: string) => {
      setLive(false);
      if (reason === 'io server disconnect') setTimeout(() => socket.connect(), 500);
    };
    /*
     * A refused handshake, said in the only place the client hears a reason.
     *
     * Only `unauthorised` means the session has gone. `unavailable` is the
     * service having a moment, and the network's own failures land here too --
     * and Socket.IO never retries a refusal by itself, whatever its reason, so
     * anything that is not a sign-out is retried here.
     */
    const onError = (e: Error) => {
      setLive(false);
      if (e?.message === 'unauthorised') { onOut(); return; }
      if (!socket.active) setTimeout(() => socket.connect(), 2000);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);
    return () => {
      clearInterval(t);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onError);
    };
  }, [load, socket, onOut]);

  /*
   * Opened and closed with the console itself.
   *
   * `connect()` rather than nothing on the way in: React's StrictMode mounts,
   * unmounts and mounts again in development, so a cleanup that only closed
   * would leave the dev console permanently offline against a socket nobody
   * reopened.
   */
  useEffect(() => {
    socket.connect();
    return () => { socket.close(); };
  }, [socket]);

  /* ---- what the shell itself hears ---------------------------------------
   * The numbers in the header and the campaign rows live here, so these land
   * here too. Every screen below gets the socket through LiveContext.
   */
  useLiveOn(socket, 'booking', (d: any) => {
    setLatest({ name: d.name || d.booking_id || 'someone', at: Date.now() });
    setStats((s) => (s ? { ...s, on_board: d.booked ?? s.on_board, checked_in: d.checked_in ?? s.checked_in } : s));
    setUpdated(Date.now());
  });
  useLiveOn(socket, 'checkin', (d: any) => {
    setStats((s) => (s ? { ...s, checked_in: d.checked_in } : s));
    setUpdated(Date.now());
  });
  useLiveOn(socket, 'jobs', (d: any) => setPendingJobs(d.pending ?? 0));
  useLiveOn(socket, 'mail', (d: TagRow & { status?: string }) => {
    setTags((rows) => {
      const without = rows.filter((r) => r.tag !== d.tag);
      const row = { ...(rows.find((r) => r.tag === d.tag) ?? {}), ...d } as TagRow;
      return [...without, row].sort((a, b) => a.tag.localeCompare(b.tag));
    });
    setUpdated(Date.now());
  });

  // The banner is transient on purpose: it announces an arrival, it is not a
  // log. Anything worth keeping is already in the numbers below it.
  useEffect(() => {
    if (!latest) return;
    const t = setTimeout(() => setLatest(null), 8000);
    return () => clearTimeout(t);
  }, [latest]);

  /*
   * The nav is built from what this person holds. A link that answers 403 is
   * worse than no link; a group with nothing in it is not drawn.
   */
  const held = tags.reduce((n, t) => n + t.held, 0);
  /*
   * Two products behind one login, so the menu is grouped by which one you
   * need today: the mail desk before the day, the desks on it. The group for
   * today opens; on the big console the other folds to one line. lib/nav.ts
   * holds the rules and the tests -- this only draws them.
   */
  const phase = phaseAt();
  const nav = navFor(me.gates, { held, jobs: pendingJobs });
  const items = allItems(nav);
  const { bar, more } = barFor(nav, phase);
  // Anyone with more than one destination gets them under the thumb on a
  // phone. It used to be volunteers only, which left the person running the
  // event with a strip that scrolled sideways.
  const bottom = items.length >= 2;
  const [opened, setOpened] = useState<Partial<Record<GroupId, boolean>>>({});
  const [sheet, setSheet] = useState(false);
  const isFolded = (g: (typeof nav.groups)[number]) => opened[g.id] === undefined
    ? folded(nav, g, phase, page) : !opened[g.id];
  /*
   * Mail is one destination with five screens inside it, so "are we there" is
   * not a comparison of ids: Welcome, Invite and Blocked all light Mail.
   */
  const at = (it: Item) => (it.children ? mailTabOf(page) !== null : page === it.id);
  const link = (it: Item) => (
    <div key={it.id} className="contents">
      {/* With its tabs drawn beneath, the tab carries the highlight and the
          heading only says which section is open. */}
      <button type="button" onClick={() => go(it.id)} className="ams-link"
        aria-current={at(it) && !it.children ? 'page' : undefined}
        data-current={at(it) && !it.children ? 'true' : undefined}
        data-open={at(it) && it.children ? '' : undefined}>
        <span>{it.label}</span>
        {!!it.count && <span className="ams-count" aria-label={`${it.count} waiting`}>{it.count}</span>}
      </button>
      {it.children?.map((c) => (
        <button key={c.label} type="button" onClick={() => go(c.id)} className="ams-link" data-sub=""
          aria-current={mailLinkOf(page) === c.id ? 'page' : undefined}
          data-current={mailLinkOf(page) === c.id ? 'true' : undefined}>
          <span>{c.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="ams-shell" data-bottom={bottom ? '' : undefined}>
      <aside className="ams-side">
        <div className="ams-brand">
          <span className="ams-brand-over">CCD Pune ’26</span>
          <span className="ams-brand-name">AMS</span>
        </div>

        <div className="ams-role">
          <span className="lbl">{roleOf(me.gates)}</span>
          <span className="ams-role-who" title={me.email}>{me.email}</span>
        </div>

        {items.length > 1 && (
          <nav className="ams-nav" aria-label="Sections">
            {nav.top.map(link)}
            {nav.groups.map((g) => {
              const shut = isFolded(g);
              const now = g.id === phase;
              return (
                <div key={g.id} className="contents">
                  <button type="button" className="ams-group-label ams-fold lbl" aria-expanded={!shut}
                    onClick={() => setOpened((o) => ({ ...o, [g.id]: shut }))}>
                    <span>{g.label}</span>
                    {now
                      ? <span className="ams-now"><span aria-hidden className="size-1.5 rounded-full bg-current" />Now</span>
                      : g.id === 'day' ? <span className="ams-when">Sun 6 Dec {shut ? '▸' : '▾'}</span>
                      : g.id === 'before' ? <span className="ams-when">{shut ? '▸' : '▾'}</span> : null}
                  </button>
                  {shut
                    ? <p className="ams-fold-hint">{g.items.map((it) => it.label).join(', ')}.</p>
                    : g.items.map(link)}
                </div>
              );
            })}
          </nav>
        )}

        <div className="ams-foot">
          <span
            className="lbl ams-live inline-flex items-center gap-1.5"
            title={live ? 'Live: bookings appear as they happen' : 'Reconnecting — the screen may be up to a minute stale'}
            style={{ color: live ? 'var(--through)' : 'var(--held)' }}
          >
            <span aria-hidden className="size-1.5 rounded-full" style={{ background: 'currentColor' }} />
            {live ? 'Live' : 'Offline'}
          </span>
          <Button size="sm" variant="quiet" onClick={() => api.logout().finally(onOut)}>Sign out</Button>
        </div>
      </aside>

      {bottom && (
        <nav className="ams-bottom" aria-label="Sections">
          {bar.map((it) => (
            <button key={it.id} type="button" onClick={() => go(it.id)}
              aria-current={at(it) ? 'page' : undefined} data-current={at(it) ? 'true' : undefined}>
              {it.label}
              {!!it.count && <span className="ams-count" aria-label={`${it.count} waiting`}>{it.count}</span>}
            </button>
          ))}
          {more && (
            <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet}
              data-current={!bar.some(at) ? 'true' : undefined}>
              More
            </button>
          )}
        </nav>
      )}

      {/*
        * Everything that did not fit in the bar, grouped the way the wide menu
        * is and with today's group first. A sheet rather than a second page so
        * the screen underneath is still where you left it.
        */}
      {sheet && (
        <div className="ams-sheet-back" onClick={() => setSheet(false)}>
          <div className="ams-sheet" role="dialog" aria-modal="true" aria-label="All sections"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => { if (e.key === 'Escape') setSheet(false); }}>
            <div className="ams-sheet-grip" aria-hidden />
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold">More</h2>
              <Button size="sm" variant="quiet" autoFocus onClick={() => setSheet(false)}>Close</Button>
            </div>
            {/* What the bar already shows is not repeated, and a group with nothing left has no heading: sheetFor. */}
            {sheetFor(nav, phase).map((g) => (
              <div key={g.id} className="grid gap-1.5">
                <p className="lbl" style={g.now ? { color: 'var(--through)' } : undefined}>
                  {g.label}{g.now ? ' · now' : ''}
                </p>
                <div className="ams-sheet-grid">
                  {g.items.map((it) => (
                    <button key={it.id} type="button" data-current={at(it) ? 'true' : undefined}
                      onClick={() => { setSheet(false); go(it.id); }}>
                      {it.label}
                      {!!it.count && <span className="ams-count">{it.count}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="ams-sheet-foot">
              <span className="truncate">{me.email}</span>
              <Button size="sm" variant="quiet" onClick={() => api.logout().finally(onOut)}>Sign out</Button>
            </div>
          </div>
        </div>
      )}

      {/* Every routed screen hears the same socket, through useLive. */}
      <LiveContext.Provider value={socket}>
      <div className="ams-body">
      {/*
        * The departure strip. The event, the date and the countdown used to
        * be a line of grey under the Overview's heading; here they are on
        * every screen, along with how fresh the numbers are.
        */}
      <div className="ams-strip">
        <span data-lead>CCD Pune ’26</span>
        <span>Sun 6 Dec</span>
        <span data-push>{countdown(daysAway())}</span>
        {updated && (
          <span data-quiet>
            Updated {new Date(updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
      <main className="ams-main">
        {error && (
          <p role="alert" className="panel px-4 py-2.5 text-[13px]" style={{ color: 'var(--broken)' }}>
            {error} Retrying every fifteen seconds.
          </p>
        )}
        {latest && (
          <p
            role="status"
            className="panel px-4 py-2.5 text-[13px]"
            style={{ borderColor: 'var(--through)', color: 'var(--through)', background: 'var(--through-bg)' }}
          >
            <strong>{latest.name}</strong> just booked.
          </p>
        )}
        {/* The four event totals belong to the overview and nowhere else:
            above Mail, Jobs or Access nobody can act on them, and they pushed
            each screen's own work below the fold. */}
        {page === 'overview' && (phaseAt() === 'day' && (me.gates.includes('campaigns') || me.gates.includes('settings'))
          ? <Day go={(p, t) => go(p as Page, t)} />
          : <Overview stats={stats} tags={tags} gates={me.gates} onChange={load} updated={updated}
              go={(p, t, s) => go(p, t, s)} />)}
        {/*
          * Mail. One desk with four tabs; a campaign opens over it; and the
          * release review opens over the campaign. Every "release" button in
          * the console leads to that review and nothing else releases.
          */}
        {page === 'campaigns' && tag && sub === 'release' && (
          <Release tag={tag} onBack={() => go('campaigns', tag)} onDone={load} />
        )}
        {page === 'campaigns' && tag && sub !== 'release' && (
          <CampaignDetail
            tag={tag}
            connections={connections}
            onBack={() => go(isSystemTag(tag) ? 'system' : 'campaigns')}
            onChange={load}
            onRelease={() => go('campaigns', tag, 'release')}
          />
        )}
        {!tag && (page === 'campaigns' || page === 'system' || page === 'mail' || page === 'blocked') && (
          <MailDesk tab={mailTabOf(page) ?? 'campaigns'} tags={tags} onChange={load} go={go} />
        )}
        {page === 'welcome' && (
          <Welcome onBack={() => go('system')} onRelease={() => go('campaigns', 'attendee-welcome', 'release')} />
        )}
        {page === 'invite' && (
          <Invite connections={connections} onChange={load} onBack={() => go('campaigns')}
            onRelease={(t) => go('campaigns', t, 'release')} />
        )}
        {page === 'settings' && <Settings me={me} />}
        {page === 'door' && <Door role={roleOf(me.gates)} />}
        {page === 'bunches' && <Bunches />}
        {page === 'feedback' && me.gates.includes('campaigns') && <Feedback />}
        {page === 'melink' && <MeLink initial={route.tag} />}
        {page === 'attendees' && (me.gates.includes('checkin') || me.gates.includes('campaigns') || me.gates.includes('calls')
          ? <Attendees gates={me.gates} selected={tag} onSelect={(id) => go('attendees', id)} onChange={load} />
          : (
            // Reachable by typing the address; say what is missing, as Jobs does.
            <p className="panel px-4 py-3 text-[13px] text-[var(--ink-2)]">
              Your account does not hold <strong>Door</strong>, <strong>Mail</strong> or <strong>Call list</strong>, and the attendee list needs one of them. Someone who manages access can tick it for you under Who has access.
            </p>
          ))}
        {page === 'questions' && <Questions gates={me.gates} />}
        {page === 'stage' && me.gates.includes('stage') && <Stage gates={me.gates} only="setup" />}
        {page === 'sounddesk' && me.gates.includes('stage') && <Sound send={(p) => api.press(p).then(() => true, () => false)} />}
        {page === 'hunt' && (me.gates.includes('settings') || me.gates.includes('campaigns')) && <Hunt />}
        {page === 'preferences' && <Preferences gates={me.gates} />}
        {page === 'jobs' && (me.gates.includes('jobs')
          ? <Jobs selected={tag ? Number(tag) : null} onSelect={(id) => go('jobs', String(id))} onChange={load} />
          : (
            // Reachable by typing the address even though the link is hidden;
            // say which permission is missing rather than failing on a 403.
            <p className="panel px-4 py-3 text-[13px] text-[var(--ink-2)]">
              Your account does not hold <strong>Jobs</strong>. Someone who manages access can tick it for you under Who has access.
            </p>
          ))}
      </main>
      </div>
      </LiveContext.Provider>
    </div>
  );
}
