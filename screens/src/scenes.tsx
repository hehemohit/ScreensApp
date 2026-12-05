// The wall between talks: the walk-in board, a break, the partners and the
// close -- each drawn the way the site draws its own sections on white.
import { LINE_COLOURS, type Board, type ScreenView } from '@ams/stage-rules.ts';
import { clockText, countdownText } from './clock.ts';
import { Fit } from './Fit.tsx';
import { logoWidth } from './parts/Logo.tsx';
import { useRef } from 'react';
import { BuildLogo, Confetti, TypeOn, at, useFlip } from './parts/Motion.tsx';
import { stagger } from './motion.ts';
import { SplitFlap } from './parts/SplitFlap.tsx';
import { MetroLine } from './parts/MetroLine.tsx';
import { Qr } from './parts/Qr.tsx';
import { Drift } from './parts/Shapes.tsx';
import { Depth } from './parts/Depth.tsx';
import { CalendarCard, CountdownTiles, SplitPill, TicketStub } from './parts/StickerElements.tsx';
import { CloudTrack } from './parts/ShaniwarWada.tsx';
import { Wada3DCanvas } from './parts/Wada3DCanvas.tsx';
import { PolyBirds } from './parts/PolyBirds.tsx';
import { Logo } from './parts/Logo.tsx';
/** The Ambient scene: cinematic intermission view with subtle Google Four aurora glow, editorial typography, and elevated 3D Shaniwar Wada diorama. */
export function Ambient({ g, showWada = true }: { g: Geometry; showWada?: boolean }) {
  const wide = g.W / g.H > 2.2;
  const wadaW = Math.round(g.W * (wide ? 0.36 : 0.48));
  const wadaH = Math.round(g.H * (wide ? 0.68 : 0.58));
  const wadaX = g.W - wadaW;
  const leftW = Math.round(g.W * (wide ? 0.46 : 0.48));
  const contentH = g.S.y + g.S.h;
  return (
    <>
      {showWada && (
        <>
          {/* Subtle Google Four ambient aurora wash */}
          <div
            className="abs"
            style={{
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(ellipse 48% 55% at 18% 28%, rgba(66, 133, 244, 0.14) 0%, transparent 70%), '
                + 'radial-gradient(ellipse 45% 50% at 78% 72%, rgba(52, 168, 83, 0.12) 0%, transparent 72%), '
                + 'radial-gradient(ellipse 38% 42% at 52% 18%, rgba(249, 171, 0, 0.09) 0%, transparent 68%)',
            }}
          />
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.35, pointerEvents: 'none' }} />

          {/* Elevated, closer 3D Shaniwar Wada perspective (distinct from Logo's low-angle view) */}
          <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
            <Wada3DCanvas
              colors="four"
              view="high"
              focusStyle={{ left: wadaX, top: g.H - wadaH, width: wadaW, height: wadaH }}
            />
          </div>
        </>
      )}

      <PolyBirds W={g.W} H={g.H} />

      <div
        className="abs"
        style={{
          left: g.pad,
          top: '48%',
          width: leftW + g.pad * 3,
          height: Math.round(g.H * 0.7),
          transform: 'translateY(-50%)',
          background: 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(30, 30, 30, 0.85) 0%, rgba(30, 30, 30, 0.42) 58%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />

      {/* Editorial ambient typography (no duplicate Logo lockup) */}
      <div
        className="abs m-pop"
        style={{
          left: g.pad * 2.2,
          top: 0,
          width: leftW,
          height: contentH,
          display: 'grid',
          alignContent: 'center',
          justifyItems: 'start',
          gap: Math.round(g.pad * 0.65),
          pointerEvents: 'none',
          zIndex: 4,
          ...at(200),
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: Math.round(g.floor * 0.82),
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#4285f4',
            fontWeight: 600,
          }}
        >
          CLOUD COMMUNITY DAY · PUNE 2026
        </span>

        <div
          className="headline"
          style={{
            fontSize: Math.min(Math.round(g.H * (wide ? 0.14 : 0.1)), Math.round(leftW * 0.145)),
            lineHeight: 0.98,
            color: '#f0f0f0',
          }}
        >
          Build with <span style={{ color: '#f9ab00' }}>Cloud &amp; AI.</span>
        </div>

        {/* Slim Google Four accent bar */}
        <div style={{ display: 'flex', gap: 8, width: Math.min(leftW * 0.65, 360), height: 6 }}>
          <span style={{ flex: 1, borderRadius: 999, background: '#4285f4' }} />
          <span style={{ flex: 1, borderRadius: 999, background: '#34a853' }} />
          <span style={{ flex: 1, borderRadius: 999, background: '#f9ab00' }} />
          <span style={{ flex: 1, borderRadius: 999, background: '#ea4335' }} />
        </div>

        <div style={{ display: 'flex', gap: Math.round(g.pad * 0.45), flexWrap: 'wrap', marginTop: Math.round(g.pad * 0.15) }}>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '6px 16px', fontSize: Math.round(g.floor * 0.78), fontWeight: 600, background: '#34a853', color: '#1e1e1e' }}>
            DEC 06 · PUNE
          </span>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '6px 16px', fontSize: Math.round(g.floor * 0.78), fontWeight: 500, color: '#f0f0f0', background: '#262626' }}>
            The Orchid Hotel, Balewadi
          </span>
          <span style={{ border: '2px solid #4285f4', borderRadius: 999, padding: '6px 16px', fontSize: Math.round(g.floor * 0.78), fontWeight: 600, color: '#8ab4f8', background: '#1e1e1e' }}>
            @gdgcloudpune
          </span>
        </div>
      </div>
    </>
  );
}
import { Split } from './parts/Split.tsx';
import { assetBase, breakNext, cellFor, nextAfter, partnerSectionsFor, sessionsOf, talkCard, textOn, upcoming } from './plan.ts';
import { brandBox, type Geometry } from './Wall.tsx';

/**
 * Walk-in scene (CCD Pune 2026): Cloud Community Day Pune lockup, DEC 06
 * calendar card, outlined countdown tiles, upcoming departures, and Shaniwar Wada.
 */
export function Walkin({ g, board, now, showWada = true }: { g: Geometry; board: Board | null; now: number; showWada?: boolean }) {
  const rows = upcoming(board, now, 4);
  const first = rows[0] ?? null;
  const wide = g.W / g.H > 2.2;
  const wadaW = Math.round(g.W * (wide ? 0.22 : 0.34));
  const wadaH = Math.round(g.H * (wide ? 0.44 : 0.36));
  const wadaX = g.W - wadaW;
  const half = Math.round(g.W * 0.54);
  const boardW = half - g.pad * 2;
  const rowH = Math.round(g.floor * 1.65);
  const left = first ? Math.max(0, Date.parse(first.start_at) - now) : 0;
  const hrs = String(Math.floor(left / 3_600_000)).padStart(2, '0');
  const mins = String(Math.floor((left % 3_600_000) / 60_000)).padStart(2, '0');
  const secs = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0');
  const rightX = half + g.pad * 2, rightW = g.W - rightX - g.pad * 2;
  return (
    <>
      {showWada && (
        <>
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.45, pointerEvents: 'none' }} />
          <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
            <Wada3DCanvas
              colors="four"
              view="low"
              dropIn
              focusStyle={{ left: wadaX, top: g.H - wadaH, width: wadaW, height: wadaH }}
            />
          </div>
        </>
      )}
      <PolyBirds W={g.W} H={g.H} />
      <div className="abs" style={{ left: g.pad * 2, top: g.S.y + Math.round(g.pad * 0.6), width: boardW, display: 'grid', gap: Math.round(g.pad * 0.55), zIndex: 4 }}>
        <div className="m-rise" style={{ display: 'flex', alignItems: 'center', gap: Math.round(g.pad * 0.5), ...at(150) }}>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '6px 14px', fontSize: Math.round(g.floor * 0.72), fontWeight: 600, background: '#f9ab00', color: '#1e1e1e' }}>Cloud Community Day 2026</span>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '6px 14px', fontSize: Math.round(g.floor * 0.72), fontWeight: 500, color: '#f0f0f0', background: '#262626' }}>Pune</span>
        </div>
        <div className="headline m-rise" style={{ fontSize: Math.round(g.floor * 2.1), color: '#f0f0f0', ...at(250) }}>
          Welcome to <span style={{ color: '#f9ab00' }}>Pune.</span>
        </div>
        <div className="sticker-card m-rise" style={{ marginTop: Math.round(g.pad * 0.2), padding: `${Math.round(g.pad * 0.55)}px ${g.pad}px`, display: 'grid', ...at(400) }}>
          {rows.map((s, i) => {
            const c = talkCard(s.slug, board, null);
            return (
              <div key={s.slug} className="m-rise" style={{ display: 'grid', gridTemplateColumns: `${Math.round(g.floor * 3.4)}px 1fr`, alignItems: 'center', height: rowH, borderTop: i ? '1px solid #3a3a3a' : undefined, ...at(stagger(i, 500)) }}>
                <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: g.floor, color: '#f9ab00' }}>{clockText(s.start_at)}</span>
                <span style={{ fontSize: g.floor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#f0f0f0' }}>
                  <b className="headline" style={{ fontSize: g.floor }}>{s.title}</b>
                  {c?.speakers.length ? <span style={{ color: '#b8b8b8' }}> · {c.speakers.map((p) => p.name).join(', ')}</span> : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="abs" style={{ left: rightX, top: g.S.y, width: rightW, height: Math.round(g.S.h * (wide ? 0.62 : 0.72)), display: 'grid', alignContent: 'center', justifyItems: 'center', gap: Math.round(g.pad * 0.65), zIndex: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(g.pad * 1.1) }}>
          <CalendarCard width={Math.min(Math.round(g.H * 0.17), Math.floor(rightW * 0.28))} month="DEC" day="06" weekday="Sunday" />
          <div style={{ display: 'grid', gap: Math.round(g.pad * 0.45), justifyItems: 'start' }}>
            <span className="eyebrow" style={{ fontSize: Math.round(g.floor * 0.85), color: '#b8b8b8' }}>{left > 0 ? 'First session in' : 'Starting now'}</span>
            <CountdownTiles hours={hrs} mins={mins} secs={secs} size={Math.min(Math.round(g.H * 0.065), Math.floor(rightW / 13.5))} />
          </div>
        </div>
        {first && (
          <Fit className="headline m-rise" text={`${first.title} · ${clockText(first.start_at)}`} width={rightW} height={Math.round(g.floor * 2.2)} floor={g.floor} ceiling={Math.round(g.floor * 1.25)} style={{ textAlign: 'center', color: '#c8c8c8', ...at(650) }} />
        )}
      </div>
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 4 }}>
        <CloudTrack g={g} board={board} slug={null} />
      </div>
    </>
  );
}

/** A break: countdown tiles, next session ticket stub, and full-bleed 3D Shaniwar Wada diorama. */
export function Break({ g, view, board, now, showWada = true }: { g: Geometry; view: ScreenView; board: Board | null; now: number; showWada?: boolean }) {
  const st = view.stage;
  const here = board ? sessionsOf(board).find((s) => s.slug === st.slug) : null;
  const next = breakNext(st, board, now);
  const target = next ? next.at : null;
  const wide = g.W / g.H > 2.2;
  const wadaW = Math.round(g.W * (wide ? 0.24 : 0.36));
  const wadaH = Math.round(g.H * (wide ? 0.48 : 0.4));
  const wadaX = g.W - wadaW;
  const half = Math.round(g.W * 0.54);
  const leftMs = target !== null ? Math.max(0, target - now) : 0;
  const hrs = String(Math.floor(leftMs / 3_600_000)).padStart(2, '0');
  const mins = String(Math.floor((leftMs % 3_600_000) / 60_000)).padStart(2, '0');
  const secs = String(Math.floor((leftMs % 60_000) / 1000)).padStart(2, '0');
  const isLunch = st.slug === 'lunch';
  const isActivity = !!st.slug?.startsWith('activity-buffer');
  const pillBg = isLunch ? '#f9ab00' : isActivity ? '#4285f4' : '#34a853';
  const pillInk = isActivity ? '#f0f0f0' : '#1e1e1e';
  const kicker = isLunch
    ? 'LUNCH BREAK · FUEL UP & NETWORK'
    : isActivity
      ? 'ACTIVITY & BUFFER · VISIT BOOTHS & CONNECT'
      : 'BREAK · BACK SHORTLY';
  return (
    <>
      {showWada && (
        <>
          <div className="abs wada-grid-floor" style={{ inset: 0, opacity: 0.45, pointerEvents: 'none' }} />
          <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 1 }}>
            <Wada3DCanvas
              colors="four"
              view={isLunch ? 'bird' : isActivity ? 'front' : 'low'}
              dropIn
              focusStyle={{ left: wadaX, top: g.H - wadaH, width: wadaW, height: wadaH }}
            />
          </div>
        </>
      )}
      <PolyBirds W={g.W} H={g.H} />
      <div
        className="abs"
        style={{
          left: g.pad,
          top: '46%',
          width: half,
          height: Math.round(g.H * 0.72),
          transform: 'translateY(-50%)',
          background: isLunch
            ? 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(42, 32, 14, 0.86) 0%, rgba(30, 30, 30, 0.45) 58%, rgba(30, 30, 30, 0) 100%)'
            : isActivity
              ? 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(16, 28, 46, 0.88) 0%, rgba(30, 30, 30, 0.45) 58%, rgba(30, 30, 30, 0) 100%)'
              : 'radial-gradient(ellipse 56% 54% at 45% 50%, rgba(30, 30, 30, 0.88) 0%, rgba(30, 30, 30, 0.45) 58%, rgba(30, 30, 30, 0) 100%)',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />
      <div className="abs" style={{ left: g.pad * 2, top: g.S.y, width: half - g.pad * 3, height: g.S.h, display: 'grid', alignContent: 'center', gap: Math.round(g.pad * 0.62), zIndex: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(g.pad * 0.45), flexWrap: 'wrap' }}>
          <span style={{ border: '2px solid #f0f0f0', borderRadius: 999, padding: '6px 16px', fontSize: Math.round(g.floor * 0.8), fontWeight: 700, background: pillBg, color: pillInk }}>
            {here?.title ?? 'Break'}
          </span>
          <span className="eyebrow" style={{ fontSize: Math.round(g.floor * 0.68), color: '#c8c8c8', letterSpacing: '0.08em' }}>
            {kicker}
          </span>
        </div>
        <CountdownTiles hours={hrs} mins={mins} secs={secs} size={Math.min(Math.round(g.H * 0.08), Math.floor((half - g.pad * 3) / 9.5))} />
        {next && (
          <TicketStub
            label="Next session"
            headline={next.title || 'Coming up'}
            timeLabel="Starts"
            time={clockText(new Date(next.at).toISOString())}
            width={Math.min(half - g.pad * 3, Math.round(g.W * 0.36))}
            height={Math.round(g.H * 0.16)}
          />
        )}
      </div>
      <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 4 }}>
        <CloudTrack g={g} board={board} slug={st.slug} />
      </div>
    </>
  );
}

/** A tier's tile height, of the wall's height: the sponsors by tier, the communities and the companies a step under. */
const TILE: Record<string, number> = { title: 0.30, platinum: 0.28, gold: 0.24, silver: 0.16, ticketing: 0.22, community: 0.16, podcast: 0.20, presentation: 0.20, 'partner-community': 0.20, company: 0.13 };
const tileH = (tier: string) => TILE[tier] ?? 0.09;

type Named = { name: string; logo: string | null };
type Sectioned = { label: string; tiers: { tier: string; label: string; partners: Named[] }[] };

/**
 * How the partners sit on a wall: the site's three lists -- Our partners,
 * Community partners, Partner companies -- side by side, each a column as
 * wide as the room its tiles take (and never narrower than its widest tile),
 * its tiles wrapping inside it, every tile its tier's size; and all of it
 * smaller together, as little as will do, until every column fits the band
 * `H` tall. Made for the eighteen of 2026, and for more.
 * Exported for the test.
 */
export function partnerLayout(sections: Sectioned[], W: number, H: number, wallH: number, floor: number, pad: number) {
  const tileGap = Math.round(pad / 2), colGap = pad * 2;
  const headH = Math.round(floor * 1.9);
  const labelH = Math.round(floor * 1.45);
  // A tile's width at height h: wide landscape for title/ticketing logos, 1:1 for other logos, or the name set at its size.
  const tileW = (h: number, p: Named, tier?: string) => {
    const font = Math.max(floor, Math.round(h * 0.3));
    if (p.logo) return (tier === 'title' || tier === 'ticketing') ? Math.round(h * 3.1) : h;
    return Math.max(h * 1.6, p.name.length * font * 0.62 + h * 0.34);
  };
  const free = W - colGap * Math.max(0, sections.length - 1);
  // A tier's label shows where its section has more than one tier: Platinum, Gold; Podcast partner, Community.
  const showLabel = (s: Sectioned, t: Sectioned['tiers'][number]) => !!t.label && s.tiers.length > 1;
  const rows = (ps: Named[], h: number, w: number, tier: string) => {
    let r = 1, x = 0;
    for (const p of ps) { const tw = Math.min(tileW(h, p, tier), w); if (x > 0 && x + tw > w) { r++; x = 0; } x += tw + tileGap; }
    return r;
  };
  const widths = (k: number): number[] => {
    const need = sections.map((s) => s.tiers.reduce((a, t) => { const h = wallH * tileH(t.tier) * k; return a + t.partners.reduce((b, p) => b + tileW(h, p, t.tier) * h, 0); }, 0));
    const least = sections.map((s) => Math.max(...s.tiers.flatMap((t) => t.partners.map((p) => tileW(wallH * tileH(t.tier) * k, p, t.tier)))));
    const total = need.reduce((a, b) => a + b, 0) || 1;
    let w = need.map((n) => (free * n) / total);
    // Any column narrower than its widest tile takes what it needs from the others, as they can spare it.
    for (let i = 0; i < 4; i++) {
      const short = w.reduce((a, x, j) => a + Math.max(0, least[j] - x), 0);
      if (short <= 0) break;
      const spare = w.reduce((a, x, j) => a + Math.max(0, x - least[j]), 0);
      w = w.map((x, j) => (x < least[j] ? least[j] : x - (spare ? (short * (x - least[j])) / spare : 0)));
    }
    return w;
  };
  const heightOf = (s: Sectioned, w: number, k: number) => headH + s.tiers.reduce((a, t) => {
    const h = wallH * tileH(t.tier) * k, r = rows(t.partners, h, w, t.tier);
    const hasLogo = t.partners.some((p) => !!p.logo);
    const rowH = h + (hasLogo ? Math.round(h * 0.28) : 0);
    return a + (showLabel(s, t) ? labelH : 0) + r * rowH + (r - 1) * tileGap + tileGap;
  }, 0);
  const fits = (k: number) => {
    const w = widths(k);
    if (w.reduce((a, b) => a + b, 0) > free + 1) return false;
    return sections.every((s, i) => heightOf(s, w[i], k) <= H);
  };
  // The largest size, up to the tiers' own, at which everything fits.
  let lo = 0.05, hi = 1;
  if (fits(1)) lo = 1;
  else for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
  const k = lo, w = widths(k);
  return {
    k, widths: w, heights: sections.map((s, i) => heightOf(s, w[i], k)),
    tileHeight: (tier: string) => Math.round(wallH * tileH(tier) * k), tileW, tileGap, colGap, headH, labelH, showLabel,
  };
}

/** The site's three partner headings, each a light word and a bold one, as the site sets its headings. */
const HEADING: Record<string, [string, string]> = {
  sponsors: ['Our', 'partners'], community: ['Community', 'partners'], companies: ['Partner', 'companies'],
};

/**
 * The partners as the site shows them: lists side by side, a mono label for a
 * tier, each logo on a white bordered tile. Two scenes, two turns (the
 * event-day design): the sponsors with the partner companies, and the
 * community partners on their own.
 */
export function Partners({ g, board, only }: { g: Geometry; board: Board | null; only: 'sponsors' | 'community' }) {
  const sections = partnerSectionsFor(only, board?.partners ?? []);
  const L = partnerLayout(sections, g.W - g.pad * 4, g.S.h, g.H, g.floor, g.pad);
  let count = 0;
  return (
    <div className="abs" style={{ left: g.pad * 2, right: g.pad * 2, top: g.S.y, height: g.S.h, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {sections.map((s, si) => {
        const [light, bold] = HEADING[s.id] ?? ['', s.label];
        return (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', alignSelf: 'stretch' }}>
            {/* A rule between the lists, the band's height. */}
            {si > 0 && <div className="m-fade" style={{ width: 2, alignSelf: 'stretch', margin: `${g.pad}px ${L.colGap / 2 - 1}px`, background: 'var(--line)', ...at(300) }} />}
            <div style={{ width: Math.round(L.widths[si]), display: 'grid', justifyItems: 'center', alignContent: 'start', gap: L.tileGap }}>
              <div style={{ height: L.headH, display: 'grid', placeItems: 'center' }}>
                <Split light={light} bold={bold} size={Math.round(L.headH * 0.62)} land={250 + si * 120} />
              </div>
              {s.tiers.map((t) => {
                const h = L.tileHeight(t.tier);
                const font = Math.max(g.floor, Math.round(h * 0.3));
                return (
                  <div key={t.tier} style={{ display: 'grid', justifyItems: 'center', width: '100%', gap: Math.round(L.tileGap * 0.35) }}>
                    {L.showLabel(s, t) && <span className="eyebrow m-fade" style={{ fontSize: Math.round(g.floor * 0.8), lineHeight: `${L.labelH}px`, color: 'var(--ink-3)', ...at(stagger(count, 450)) }}>{t.label}</span>}
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: L.tileGap, width: '100%' }}>
                      {t.partners.map((p) => {
                        const i = count++;
                        const assets = assetBase(board?.assets);
                        const isSquare = !!p.logo && t.tier !== 'title' && t.tier !== 'ticketing';
                        const tileWidth = p.logo
                          ? Math.round(Math.min(L.tileW(h, p, t.tier), L.widths[si]))
                          : Math.round(Math.min(L.tileW(h, p, t.tier), L.widths[si]));
                        return (
                          <div key={p.name} className="m-pop" style={{
                            display: 'grid',
                            justifyItems: 'center',
                            alignContent: 'start',
                            gap: Math.round(h * 0.06),
                            width: tileWidth,
                            ...at(stagger(i, 500))
                          }}>
                            <div className="card" style={{
                              height: h,
                              width: tileWidth,
                              minWidth: isSquare ? h : undefined,
                              aspectRatio: isSquare ? '1 / 1' : undefined,
                              padding: Math.round(h * (p.logo && !isSquare ? 0.14 : 0.08)),
                              borderRadius: Math.round(h * 0.14),
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxSizing: 'border-box',
                              background: '#fff',
                              overflow: 'hidden',
                            }}>
                              {p.logo
                                ? <img
                                    src={p.logo.startsWith('/') || /^https?:\/\//i.test(p.logo) ? p.logo : `${assets}/${p.logo}`}
                                    alt={p.name}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      maxWidth: '100%',
                                      maxHeight: '100%',
                                      objectFit: 'contain',
                                      display: 'block'
                                    }}
                                    onError={(e) => {
                                      const img = e.currentTarget;
                                      const fallback = import.meta.env.VITE_ASSETS_URL || 'http://localhost:8055/assets';
                                      if (!img.src.startsWith(fallback)) {
                                        img.src = `${fallback}/${p.logo}`;
                                      }
                                    }}
                                  />
                                : <span className="headline" style={{ fontSize: font, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{p.name}</span>}
                            </div>
                            {p.logo && (
                              <div style={{
                                width: tileWidth,
                                fontSize: Math.max(Math.round(g.floor * 0.48), Math.round(h * 0.1)),
                                fontWeight: 600,
                                lineHeight: 1.15,
                                textAlign: 'center',
                                color: '#f0f0f0',
                              }}>
                                {p.name}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const PHOTOS = import.meta.env.VITE_PHOTOS_URL || '';

/** The close: Cloud Community Day Pune thank-you, Yellow payoff, SplitPill, and feedback QR. */
export function Close({ g }: { g: Geometry }) {
  const qr = Math.round(g.H * 0.42);
  const codes = PHOTOS ? 2 : 1;
  return (
    <div className="abs" style={{ inset: 0, display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', padding: `0 ${g.pad * 3}px`, gap: g.pad * 3 }}>
      <div style={{ display: 'grid', gap: g.pad, justifyItems: 'start' }}>
        <Logo height={Math.round(g.H * 0.08)} variant="compact" />
        <div className="headline m-rise" style={{ fontSize: Math.round(g.H * 0.14), color: '#f0f0f0', ...at(250) }}>
          Five years of building, <span style={{ color: '#f9ab00' }}>together.</span>
        </div>
        <span className="m-rise" style={{ fontSize: Math.round(g.floor * 1.4), color: '#c8c8c8', ...at(650) }}>Thank you for joining Cloud Community Day Pune 2026.</span>
        <div className="m-rise" style={{ display: 'flex', gap: g.pad, ...at(850) }}>
          <SplitPill action="Follow" target="@gdgcloudpune" tone="blue" fontSize={Math.round(g.floor * 0.9)} />
          <SplitPill action="Website" target="ccd.gdgcloudpune.in" tone="dark" fontSize={Math.round(g.floor * 0.9)} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: g.pad * 2 }}>
        <div className="m-pop" style={at(1000)}>
          <div style={{ display: 'grid', justifyItems: 'center', gap: Math.round(g.floor * 0.4) }}>
            <div className="card" style={{ width: qr, height: qr, borderRadius: Math.round(qr * 0.06), padding: Math.round(qr * 0.06), background: '#ffffff' }}>
              <img src="/ccd/feedback-qr.png" alt="Feedback form QR code" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
            </div>
            <div className="eyebrow" style={{ fontSize: g.floor, color: 'var(--orange-text)' }}>
              {codes > 1 ? 'Feedback' : 'Feedback · scan with your camera'}
            </div>
          </div>
        </div>
        {PHOTOS && <div className="m-pop" style={at(1100)}><Qr url={PHOTOS} size={qr} label="Photos" floor={g.floor} /></div>}
      </div>
      <Confetti w={g.W} h={g.H} x={g.W * 0.3} y={g.H * 0.95} seed={1101} n={180} delay={900} />
    </div>
  );
}

/** The Hidden Stops Green Flag, shown once from the stage (Claude Design, 21 Oct): its code in go-green tiles, in mono, to type on the sheet. */
export function Flag({ g, code }: { g: Geometry; code: string }) {
  const n = Math.max(1, code.length);
  const gap = Math.round(g.pad * 0.4);
  const tile = Math.min(Math.round(g.S.h * 0.42), Math.floor((g.S.w * 0.8 - gap * (n - 1)) / n));
  return (
    <div className="abs" style={{ left: g.S.x, top: g.S.y, width: g.S.w, height: g.S.h, display: 'grid', justifyItems: 'center', alignContent: 'center', gap: g.pad }}>
      <div style={{ display: 'flex', gap }}>
        {code.split('').map((c, i) => (
          <span key={i} className="m-pop tabular" style={{ width: tile, height: Math.round(tile * 1.15), borderRadius: Math.round(tile * 0.1), background: '#1f7a3a', color: '#ffffff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: Math.round(tile * 0.72), ...at(stagger(i, 300)) }}>{c}</span>
        ))}
      </div>
      <span className="headline m-rise" style={{ fontSize: Math.round(g.floor * 1.5), ...at(900) }}>Type it on your Hidden Stops sheet.</span>
    </div>
  );
}

/**
 * The networking game's leaderboard (22 Oct): the name of the game and what
 * meeting each kind of person is worth on the left, the top ten in a white
 * card on the right, places in orange, points beside each name; once the
 * organiser closes it, the first two marked Winner. A board from an AMS
 * older than the game -- or a game nobody has scored in -- says so.
 */
export function Networking({ g, board }: { g: Geometry; board: Board | null }) {
  const game = board?.game;
  const leaders = game?.leaders ?? [];
  const closed = game?.state === 'closed';
  const half = Math.round(g.W * 0.42);
  const list = useRef<HTMLDivElement>(null);
  useFlip(list, leaders.map((l) => l.name).join('|'));
  const line = g.S.y + g.S.h;
  return (
    <>
      <Depth W={g.W} H={g.H} seed={31} quiet keep={[
        { x: g.pad * 2, y: g.S.y, w: half - g.pad * 3, h: g.S.h },
        { x: half + g.pad, y: g.S.y, w: g.W - half - g.pad * 3, h: g.S.h },
        { x: 0, y: line, w: g.W, h: g.H - line },
      ]} />
      <div className="abs" style={{ left: g.pad * 2, top: g.S.y, width: half - g.pad * 3, display: 'grid', gap: g.pad }}>
        <span className="eyebrow" style={{ fontSize: g.floor, color: 'var(--blue-text, #1b62c4)' }}>{closed ? 'The game has closed' : 'Meet people. Scan their badges.'}</span>
        <Split light="" bold="Networking" size={Math.round(g.floor * 2.4)} land={300} />
        <Fit className="m-rise" text={closed ? 'The top two win.' : 'A speaker is worth 5. An organiser, a partner or a guest 3. An advisor, media or a creator 2. Everyone else 1.'}
          width={half - g.pad * 3} height={Math.round(g.floor * 3.6)} floor={g.floor} ceiling={Math.round(g.floor * 1.2)} style={at(450)} />
        {game && game.players > 0 && <span className="eyebrow tabular" style={{ fontSize: g.floor, color: 'var(--orange-text)' }}>{game.players.toLocaleString('en-IN')} {game.players === 1 ? 'player' : 'players'} on the board</span>}
      </div>
      <div className="abs card m-rise" style={{ left: half + g.pad, top: g.S.y, right: g.pad * 2, padding: g.pad, borderRadius: Math.round(g.pad * 0.9), display: 'grid', gap: Math.round(g.pad / 2), ...at(400) }}>
        <span className="eyebrow" style={{ fontSize: g.floor, color: 'var(--blue-text, #1b62c4)' }}>{closed ? 'Final standings' : 'The top ten'}</span>
        {leaders.length === 0 ? (
          <span className="headline" style={{ fontSize: Math.round(g.floor * 1.4) }}>Nobody has scored yet</span>
        ) : (
          <div ref={list} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoFlow: 'column', gridTemplateRows: `repeat(${Math.ceil(Math.min(10, leaders.length) / 2)}, auto)`, gap: `${Math.round(g.pad / 3)}px ${g.pad * 2}px` }}>
            {leaders.slice(0, 10).map((l, i) => (
              <span key={l.name + l.place} data-flip={l.name} className="headline tabular m-pop" style={{ fontSize: g.floor, display: 'flex', alignItems: 'baseline', gap: '0.5em', ...at(stagger(i, 650)) }}>
                <span className="eyebrow" style={{ color: 'var(--orange-text)', fontSize: g.floor }}>{String(l.place).padStart(2, '0')}</span>
                <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.name}</span>
                {closed && l.place <= 2 && <span className="eyebrow" style={{ color: 'var(--green-text)', fontSize: g.floor }}>Winner</span>}
                <span style={{ color: 'var(--blue-text, #1b62c4)' }}>{l.points}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      <MetroLine g={g} board={board} slug={null} train="run" />
    </>
  );
}

/**
 * The networking game in numbers (the organiser, 23 Oct: the graph of who met
 * whom was too heavy for a thousand players, "we can just show numbers"): the
 * badge swaps, the players and the points, from the board the wall already has.
 */
export function Numbers({ g, board }: { g: Geometry; board: Board | null }) {
  const game = board?.game;
  const closed = game?.state === 'closed';
  const half = Math.round(g.W * 0.42);
  const line = g.S.y + g.S.h;
  const swaps = game?.swaps ?? 0;
  const figures = [
    { n: swaps, label: 'Badge swaps' },
    { n: game?.players ?? 0, label: 'Players' },
    { n: game?.points ?? 0, label: 'Points scored' },
  ].map((f) => ({ ...f, text: f.n.toLocaleString('en-IN') }));
  // As large as the longest figure allows in its third of the card: a digit or a comma here is about 0.82 of the size wide (measured on the wall, 23 Oct).
  const gap = g.pad * 2;
  const column = (g.W - g.pad * 3 - half - g.pad * 3 - gap * 2) / 3;
  const size = Math.round(Math.min(g.floor * 3.4, column / (Math.max(...figures.map((f) => f.text.length)) * 0.82)));
  return (
    <>
      <Depth W={g.W} H={g.H} seed={37} quiet keep={[
        { x: g.pad * 2, y: g.S.y, w: half - g.pad * 3, h: g.S.h },
        { x: half + g.pad, y: g.S.y, w: g.W - half - g.pad * 3, h: g.S.h },
        { x: 0, y: line, w: g.W, h: g.H - line },
      ]} />
      <div className="abs" style={{ left: g.pad * 2, top: g.S.y, width: half - g.pad * 3, display: 'grid', gap: g.pad }}>
        <span className="eyebrow" style={{ fontSize: g.floor, color: 'var(--blue-text, #1b62c4)' }}>{closed ? 'The game has closed' : 'Meet people. Scan their badges.'}</span>
        <Split light="" bold="Networking" size={Math.round(g.floor * 2.4)} land={300} />
        <Fit className="m-rise" text={closed ? 'The whole day, in numbers.' : 'The day so far, in numbers.'}
          width={half - g.pad * 3} height={Math.round(g.floor * 1.6)} floor={g.floor} ceiling={Math.round(g.floor * 1.2)} style={at(450)} />
      </div>
      <div className="abs card m-rise" style={{ left: half + g.pad, top: g.S.y, right: g.pad * 2, height: g.S.h, padding: g.pad * 1.5, borderRadius: Math.round(g.pad * 0.9), display: 'grid', alignItems: 'center', boxSizing: 'border-box', ...at(400) }}>
        {swaps === 0 ? (
          <span className="headline" style={{ fontSize: Math.round(g.floor * 1.4) }}>Nobody has swapped badges yet</span>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap }}>
            {figures.map((f, i) => (
              <div key={f.label} className="m-pop" style={{ display: 'grid', gap: Math.round(g.pad / 2), ...at(stagger(i, 650)) }}>
                <span className="headline tabular" style={{ fontSize: size, lineHeight: 1, color: 'var(--blue-text, #1b62c4)', whiteSpace: 'nowrap' }}>{f.text}</span>
                <span className="eyebrow" style={{ fontSize: g.floor, color: 'var(--orange-text)' }}>{f.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <MetroLine g={g} board={board} slug={null} train="run" />
    </>
  );
}
