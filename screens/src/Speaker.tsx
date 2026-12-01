// The speaker's own screen, a monitor on the stage floor facing them: the
// time they have left, the stage manager's note, and what the hall can see
// right now -- the question as asked, so they can read it out; a poll's
// count; an announcement. Dark, unlike the wall: it faces the speaker, and a
// white monitor would light their face from below on the stream.
import { Slide, useFailedDecks } from './parts/Slide.tsx';
import { slidesDrawn, slidesFor } from './decks.ts';
import { amsBase } from './feed.ts';
import { noteTone, textFloor, type NoteTone, type ScreenSettings } from '@ams/stage-rules.ts';
import type { Feed } from './feed.ts';
import { clockText, useServerNow } from './clock.ts';
import { Fit } from './Fit.tsx';
import { TestCard } from './TestCard.tsx';
import { Quote } from './parts/Shapes.tsx';
import { framed, nextAfter, talkCard, talkClock, timeUp, type TalkClock } from './plan.ts';
import { paLine } from './pa.ts';

const TONE = { calm: '#f6f5f1', soon: '#f9ab00', last: '#ff6b5c', over: '#ff6b5c' } as const;

/** A note's band, by how pressing it is (stage-rules.ts noteTone; the organiser, 23 Oct): yellow, orange, red, green, blue. */
const NOTE: Record<NoteTone, { band: string; ink: string; kicker: string }> = {
  'heads-up': { band: '#f2c14e', ink: '#1c1c1c', kicker: '#5a3410' },
  soon: { band: '#ff8f3a', ink: '#1c1c1c', kicker: '#5a2408' },
  now: { band: '#e8453c', ink: '#ffffff', kicker: 'rgba(255, 255, 255, 0.82)' },
  next: { band: '#34a853', ink: '#ffffff', kicker: 'rgba(255, 255, 255, 0.82)' },
  adjust: { band: '#4285f4', ink: '#ffffff', kicker: 'rgba(255, 255, 255, 0.82)' },
};

/** 4:05, or 1:02:05 past the hour. */
function span(ms: number): string {
  const s = Math.floor(Math.abs(ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

function reading(c: TalkClock): { label: string; time: string; colour: string } | null {
  switch (c.kind) {
    case 'left': return c.ms > 0
      ? { label: 'Left', time: span(c.ms), colour: TONE[c.tone] }
      : { label: 'Over time', time: `+${span(c.ms)}`, colour: TONE.over };
    case 'running': return { label: 'Since you started', time: span(c.ms), colour: TONE.calm };
    case 'until': return { label: c.ms > 0 ? 'Until you start' : 'Starting now', time: span(Math.max(0, c.ms)), colour: TONE.calm };
    case 'none': return null;
  }
}

export function Speaker({ feed, settings }: { feed: Feed; settings: ScreenSettings }) {
  const now = useServerNow(feed.offset, 250);
  const [failed, fail] = useFailedDecks();
  const view = feed.view;
  if (!view) return <TestCard screen="speaker" settings={settings} />;
  const st = view.stage, board = feed.board;
  const W = settings.width, H = settings.height, floor = textFloor('speaker', H), pad = Math.round(H * 0.045);
  const talk = st.scene === 'talk' || st.scene === 'countdown' ? talkCard(st.slug, board, st.manual) : null;
  const next = nextAfter(st.slug, board, now);
  const r = reading(talkClock(st, board, now));
  const slides = slidesDrawn(view, board, failed, amsBase());
  // The deck is on the board but not on this machine: say so, rather than two black boxes.
  const missing = !slides && !!slidesFor(view, board);
  const hall = st.blackout ? 'The wall is black.'
    : paLine(st.pa, now) ? `Announcement playing: ${st.pa!.title}`
    : st.announcement ? `Announcement on both screens: ${st.announcement}`
    : st.overlay?.kind === 'question' && view.question ? null
    : st.overlay?.kind === 'poll' && view.poll ? `Poll ${view.poll.state === 'open' ? 'open' : view.poll.state === 'shown' ? 'result up' : 'closed'}: ${view.poll.question} (${view.poll.votes} vote${view.poll.votes === 1 ? '' : 's'})`
    : st.scene === 'talk' ? (st.laptop ? 'Your slides are on the wall.' : missing ? 'Your slides did not load on this screen.' : 'Your slides.') : null;
  const q = st.overlay?.kind === 'question' ? view.question : null;
  const c = talkClock(st, board, now);
  // Time’s up (the organiser, 23 Oct): the whole screen red, the words as large as it holds, and how far over under them.
  if (timeUp(c, st.note)) {
    return (
      <div data-time-up="" className="abs" style={{ inset: 0, background: '#d93025', color: '#ffffff', padding: pad, display: 'grid', placeItems: 'center', alignContent: 'center', gap: Math.round(pad * 0.6), textAlign: 'center' }}>
        <Fit className="headline" text="Time’s up" width={W - pad * 2} height={Math.round(H * 0.45)} floor={floor} ceiling={Math.round(H * 0.42)} />
        {c.kind === 'left' && c.ms < 0 && <span className="headline tabular" style={{ fontSize: Math.round(H * 0.1), lineHeight: 1 }}>+{span(c.ms)}</span>}
        {talk && <span style={{ fontSize: Math.round(floor * 1.1), opacity: 0.85 }}>{talk.title}</span>}
      </div>
    );
  }
  // Nothing on stage: the time, large, and when the first talk is (Claude Design, 21 Oct).
  if (!talk && !st.note) {
    const first = next ? `First talk ${clockText(next.start_at)}.` : '';
    return (
      <div className="abs" style={{ inset: 0, background: '#141414', color: 'var(--on-dark)', padding: pad, display: 'grid', gridTemplateRows: 'auto 1fr', gap: pad }}>
        <span className="eyebrow" style={{ fontSize: floor * 0.8, color: 'rgba(246, 245, 241, 0.55)' }}>The speaker’s screen</span>
        <div style={{ display: 'grid', placeItems: 'center', alignContent: 'center', gap: Math.round(pad * 0.5) }}>
          <div className="headline tabular" style={{ fontSize: Math.round(H * 0.3), lineHeight: 1 }}>{clockText(new Date(now).toISOString())}</div>
          <span style={{ fontSize: Math.round(floor * 1.2), color: 'rgba(246, 245, 241, 0.6)' }}>{st.blackout ? 'The wall is black.' : `Nothing on stage.${first ? ` ${first}` : ''}`}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="abs" style={{ inset: 0, background: '#141414', color: 'var(--on-dark)', padding: pad, display: 'grid', gridTemplateRows: st.note ? 'auto auto 1fr auto' : 'auto 1fr auto', gap: Math.round(pad * 0.6), boxShadow: framed(c) ? `inset 0 0 0 ${Math.round(pad * 0.35)}px #ff6b5c` : undefined }}>
      {/* The stage manager's note: the one thing here that shouts, a band across the top in its colour. Keyed, so a new note lands. */}
      {st.note && (
        <div key={st.note} data-tone={noteTone(st.note)} className="m-slam" style={{ margin: `-${pad}px -${pad}px 0`, background: NOTE[noteTone(st.note)].band, color: NOTE[noteTone(st.note)].ink, padding: `${Math.round(pad * 0.5)}px ${pad}px` }}>
          <div className="eyebrow" style={{ fontSize: Math.round(floor * 0.75), color: NOTE[noteTone(st.note)].kicker }}>From the stage manager</div>
          <Fit className="headline" text={st.note} width={W - pad * 2} height={Math.round(floor * 2)} floor={floor} ceiling={Math.round(floor * 1.8)} />
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: pad }}>
        <Fit className="headline" text={talk?.title ?? 'A note from the stage manager'} width={Math.round(W * 0.72)} height={Math.round(floor * 2.5)} floor={floor} ceiling={Math.round(floor * 1.15)} />
        <span className="eyebrow tabular" style={{ fontSize: floor, color: 'rgba(246, 245, 241, 0.6)' }}>{clockText(new Date(now).toISOString())}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: slides ? '1fr 0.6fr 0.9fr' : '1fr', alignItems: 'center', gap: pad }}>
        {/* This slide and the next, as the speaker's own presenter view (the event-day design, Part 3). */}
        {slides && <SlideBox label={`Slide ${slides.page} of ${slides.pages}`} url={slides.url} page={slides.page} w={Math.round((W - pad * 4) * 0.4)} floor={floor} onFail={fail} />}
        {slides && (slides.next
          ? <SlideBox label="Next" url={slides.url} page={slides.next} w={Math.round((W - pad * 4) * 0.24)} floor={floor} onFail={fail} />
          : <div className="eyebrow" style={{ fontSize: floor, color: 'rgba(246, 245, 241, 0.6)', textAlign: 'center' }}>Last slide</div>)}
        <div style={{ display: 'grid', placeItems: 'center', alignContent: 'center' }}>
        {r && <>
          <div className="eyebrow" style={{ fontSize: floor, color: r.colour }}>{r.label}</div>
          {/* As large as the screen allows: a third of its height, or less where an hour's digits would run off its sides. */}
          <div className="headline tabular" style={{ fontSize: Math.round(Math.min(H * (slides ? 0.2 : 0.34), (slides ? (W - pad * 4) * 0.36 : W - pad * 2) / (r.time.length * 0.6))), lineHeight: 1, color: r.colour, transition: 'color 400ms' }}>{r.time}</div>
        </>}
        </div>
      </div>


      <div style={{ display: 'grid', gap: Math.round(pad * 0.3), borderTop: '2px solid rgba(246, 245, 241, 0.15)', paddingTop: Math.round(pad * 0.5) }}>
        {q ? (
          <>
            <span className="eyebrow" style={{ fontSize: floor * 0.8, color: '#f9ab00' }}>The hall sees this question{q.anonymous ? '' : `, from ${q.name}`}</span>
            {/* In the same quote marks as on the wall, so the speaker reads it as the hall's words, to read out. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'start', gap: Math.round(floor * 0.4) }}>
              <Quote side="open" height={Math.round(floor * 0.9)} />
              <Fit text={q.body} width={W - pad * 2 - Math.round(floor * 3.4)} height={Math.round(floor * 3.6)} floor={floor} ceiling={Math.round(floor * 1.2)} />
              <Quote side="close" height={Math.round(floor * 0.9)} style={{ alignSelf: 'end' }} />
            </div>
          </>
        ) : hall && <Fit text={hall} width={W - pad * 2} height={Math.round(floor * 2.4)} floor={floor} ceiling={floor} style={{ color: 'rgba(246, 245, 241, 0.75)' }} />}
        {next && <span style={{ fontSize: floor * 0.8, color: 'rgba(246, 245, 241, 0.5)' }}>Next, at {clockText(next.start_at)}: {next.title}</span>}
      </div>
    </div>
  );
}

/** One slide, labelled, at a width; 16:9 on black. */
function SlideBox({ label, url, page, w, floor, onFail }: { label: string; url: string; page: number; w: number; floor: number; onFail: (url: string) => void }) {
  const h = Math.round((w * 9) / 16);
  return (
    <div style={{ display: 'grid', gap: Math.round(floor * 0.3), justifyItems: 'start' }}>
      <span className="eyebrow" style={{ fontSize: Math.round(floor * 0.8), color: 'rgba(246, 245, 241, 0.6)' }}>{label}</span>
      <div style={{ position: 'relative', width: w, height: h, borderRadius: 6, overflow: 'hidden' }}><Slide url={url} page={page} width={w} height={h} onFail={onFail} /></div>
    </div>
  );
}
