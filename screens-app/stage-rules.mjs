// What the stage can show, what a press does to it, and where things go.
//
// Pure, with no imports, because three things read it: AMS, which applies a
// press and stores the result; the console, which draws the buttons; and the
// screens, which draw the result. One file decides, so the three cannot
// disagree about what Back means or where the slide window is
// (docs/superpowers/specs/2026-10-15-stage-screens-design.md).
/**
 * The wall, the 360°, the speaker's own screen on the stage floor (the
 * organiser, 15 Oct), and the LED TVs about the venue: one 16:9 link, opened on
 * every TV (17 Oct).
 */
export const SCREEN_IDS = ['wall', 'ring', 'speaker', 'tv', 'podium'];
/** `ambient`: the DevFest shapes going by across the whole wall, for the moments with nothing to say (17 Oct). */
export const WALL_SCENES = ['test', 'walkin', 'countdown', 'opener', 'talk', 'break', 'sponsors', 'community', 'logo', 'close', 'ambient', 'raffle', 'flag', 'networking', 'numbers', 'welcome'];
/** What the ring does: its own rotation, or held on one thing until released. The TVs take the same modes, held on their own. */
export const RING_MODES = ['auto', 'poll', 'leaderboard', 'sponsors', 'countdown', 'sponsors-countdown', 'talk-sponsors', 'networking'];
/** The screens that carry the rail scenery -- the overhead wires and the track -- which each can switch off. */
export const SCENERY_SCREENS = ['ring', 'tv'];
/**
 * What can go on every screen at once, in one press (the organiser, 17 Oct):
 * the wall's scene, and the ring and the TVs on the same thing -- the
 * partners, the countdown -- or following the wall where they show its own
 * face of it (the logo, the walk-in, the close).
 */
export const EVERYWHERE = { logo: 'auto', ambient: 'auto', walkin: 'auto', close: 'auto', sponsors: 'sponsors', countdown: 'countdown' };
export const INITIAL_STAGE = {
    cue: null, anchor: null, anchorOrder: null, scene: 'test', slug: null, target: null, manual: null, overlay: null,
    ring: { mode: 'auto', until: null }, tv: { mode: 'auto', until: null }, scenery: { ring: true, tv: true },
    announcement: null, blackout: false, since: null, note: null, loop: null, raffle: null, flag: null, slide: 1, laptop: false, feedback: null, gameClosed: null, pa: null,
};
/* ---- parts of the day -------------------------------------------------------
   One press puts every screen on a part of the day (the event-day design,
   18 Oct). Nothing moves on to the next part by itself; the wall's loop turns
   by the clock once a part has put it up, until any other press.          */
/** How long the wall's loop stays on each of its scenes. */
export const LOOP_MS = 120_000;
export const PARTS = {
    morning: { loop: ['countdown', 'walkin', 'ambient', 'sponsors', 'community'], scene: 'countdown', hold: 'sponsors-countdown' },
    lunch: { loop: ['break', 'countdown', 'ambient', 'sponsors', 'community'], scene: 'break', hold: 'sponsors-countdown' },
    jamming: { loop: null, scene: 'ambient', hold: 'sponsors' },
    'high-tea': { loop: null, scene: 'close', hold: 'sponsors' },
};
/** The scene the wall is on at a moment: its loop's, turned by the clock from `since`, or its own. */
export function wallSceneAt(stage, now) {
    if (!stage.loop?.length)
        return stage.scene;
    const from = stage.since ? Date.parse(stage.since) : NaN;
    const turns = Number.isFinite(from) ? Math.max(0, Math.floor((now - from) / LOOP_MS)) : 0;
    return stage.loop[turns % stage.loop.length];
}
/** The highest raffle number a ticket can carry. */
export const RAFFLE_MAX = 99_999;
export const ANNOUNCEMENT_MAX = 140;
/** A note the speaker reads at a glance, mid-sentence. */
export const NOTE_MAX = 60;
export function noteTone(text) {
    const t = text.toLowerCase();
    if (/time['’]?s? up|wrap|stop\b|mic is off|mic off|over time/.test(t))
        return 'now';
    if (/\b(1|one|2|two)\s*min/.test(t))
        return 'soon';
    if (/repeat|speak up|louder|slow down|closer to the mic|face the/.test(t))
        return 'adjust';
    if (/questions|q ?& ?a/.test(t))
        return 'next';
    return 'heads-up';
}
export const MANUAL_MAX = 120;
/** How long the ring keeps a poll's result before it goes back to its rotation. */
export const RING_HOLD_MS = 5 * 60_000;
export const NOT_ON_A_TALK = 'The wall is not on a talk';
const LAST = Number.MAX_SAFE_INTEGER;
const at = (iso, rank) => Date.parse(iso) * 10 + rank;
/**
 * The day, in the order the stage manager presses Go through it.
 *
 * Walk-in, a countdown to the first session, the opener, then each session
 * followed by a countdown to the next, then the close. Built from the agenda
 * every time, never stored and never edited: the agenda is the one list.
 */
export function buildCues(agenda) {
    const day = [...agenda].sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at) || a.slug.localeCompare(b.slug));
    // The walk-in counts to the first session: it runs the morning's loop (Claude Design, 21 Oct).
    const cues = [{ key: 'walkin', scene: 'walkin', slug: null, target: day[0]?.start_at ?? null, label: 'Walk-in', order: -1 }];
    if (!day.length) {
        // No agenda yet: the four that need none. The countdown takes a typed time.
        cues.push({ key: 'countdown', scene: 'countdown', slug: null, target: null, label: 'Countdown', order: 0 }, { key: 'opener', scene: 'opener', slug: null, target: null, label: 'Opener', order: 1 }, { key: 'close', scene: 'close', slug: null, target: null, label: 'Close', order: LAST });
        return cues;
    }
    cues.push({ key: `countdown:${day[0].slug}`, scene: 'countdown', slug: day[0].slug, target: day[0].start_at, label: `Countdown to ${day[0].title}`, order: at(day[0].start_at, 0) }, { key: 'opener', scene: 'opener', slug: null, target: null, label: 'Opener', order: at(day[0].start_at, 1) });
    day.forEach((s, i) => {
        const next = day[i + 1];
        const isBreak = s.session_type === 'break';
        // A talk in two steps after its countdown: the speaker walking on, then the slides -- each its own press, never on a timer (the organiser, 23 Oct).
        if (!isBreak)
            cues.push({ key: `walkon:${s.slug}`, scene: 'talk', slug: s.slug, target: null, label: s.title, order: at(s.start_at, 2), step: 'walkon' });
        cues.push({
            key: `${isBreak ? 'break' : 'talk'}:${s.slug}`, scene: isBreak ? 'break' : 'talk',
            slug: s.slug, target: isBreak ? next?.start_at ?? null : null, label: s.title, order: at(s.start_at, isBreak ? 2 : 3),
        });
        if (next)
            cues.push({ key: `countdown:${next.slug}`, scene: 'countdown', slug: next.slug, target: next.start_at, label: `Countdown to ${next.title}`, order: at(next.start_at, 0) });
    });
    cues.push({ key: 'close', scene: 'close', slug: null, target: null, label: 'Close', order: LAST });
    return cues;
}
export const PA_TEXT_MAX = 400, PA_TITLE_MAX = 80, PA_PARTS_MAX = 8, PA_LENGTH_MAX = 600;
const PA_LANGS = ['en', 'gu', 'hi', ''];
const isId = (v) => Number.isInteger(v) && v > 0;
const isTime = (v) => typeof v === 'string' && Number.isFinite(Date.parse(v));
const words = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** A press as the console sent it, or null. Too long is refused, never cut. */
export function readPress(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const r = raw;
    const d = r.do;
    switch (d) {
        case 'go':
        case 'back':
        case 'take-down':
        case 'clear-announcement':
        case 'clear-pa':
        case 'close-poll':
        case 'show-result':
        case 'clear-note':
        case 'follow':
            return { do: d };
        case 'everywhere': {
            if (typeof r.scene !== 'string' || !Object.hasOwn(EVERYWHERE, r.scene))
                return null;
            if (r.target != null && !isTime(r.target))
                return null;
            return { do: 'everywhere', scene: r.scene, target: r.target == null ? null : new Date(r.target).toISOString() };
        }
        case 'counter': {
            if (r.target != null && !isTime(r.target))
                return null;
            return { do: 'counter', target: r.target == null ? null : new Date(r.target).toISOString() };
        }
        case 'cue':
            return typeof r.key === 'string' && r.key ? { do: 'cue', key: r.key } : null;
        case 'scene': {
            if (!WALL_SCENES.includes(r.scene))
                return null;
            if (r.target != null && !isTime(r.target))
                return null;
            // A hand-put talk's length: whole minutes, one to three hours, or none at all.
            if (r.minutes !== undefined && !(Number.isInteger(r.minutes) && r.minutes >= 1 && r.minutes <= 180))
                return null;
            return {
                do: 'scene', scene: r.scene,
                slug: typeof r.slug === 'string' && r.slug ? r.slug : null,
                target: r.target == null ? null : new Date(r.target).toISOString(),
                title: words(r.title, MANUAL_MAX), speaker: words(r.speaker, MANUAL_MAX),
                ...(r.minutes !== undefined ? { minutes: r.minutes } : {}),
            };
        }
        case 'show-question':
            return isId(r.id) ? { do: 'show-question', id: r.id } : null;
        case 'open-poll':
            return isId(r.id) ? { do: 'open-poll', id: r.id } : null;
        case 'ring':
            return RING_MODES.includes(r.mode) ? { do: 'ring', mode: r.mode } : null;
        case 'tv':
            return RING_MODES.includes(r.mode) ? { do: 'tv', mode: r.mode } : null;
        case 'scenery':
            return SCENERY_SCREENS.includes(r.screen) && typeof r.on === 'boolean'
                ? { do: 'scenery', screen: r.screen, on: r.on } : null;
        case 'pa': {
            // Too long, too many or out of order is refused, never cut: the words follow a recording.
            const title = words(r.title, PA_TITLE_MAX + 1);
            const length = Number(r.length);
            if (!title || title.length > PA_TITLE_MAX || !Array.isArray(r.parts) || !r.parts.length || r.parts.length > PA_PARTS_MAX)
                return null;
            if (!Number.isFinite(length) || length <= 0 || length > PA_LENGTH_MAX)
                return null;
            const parts = [];
            for (const raw of r.parts) {
                const q = (raw && typeof raw === 'object' ? raw : {});
                const at = Number(q.at), text = typeof q.text === 'string' ? q.text.trim() : '';
                if (!Number.isFinite(at) || at < 0 || !PA_LANGS.includes(q.lang) || text.length > PA_TEXT_MAX)
                    return null;
                parts.push({ at, lang: q.lang, text });
            }
            return { do: 'pa', title, parts, length };
        }
        case 'announce': {
            const text = words(r.text, ANNOUNCEMENT_MAX + 1);
            return text && text.length <= ANNOUNCEMENT_MAX ? { do: 'announce', text } : null;
        }
        case 'blackout':
            return typeof r.on === 'boolean' ? { do: 'blackout', on: r.on } : null;
        case 'note': {
            const text = words(r.text, NOTE_MAX + 1);
            return text && text.length <= NOTE_MAX ? { do: 'note', text } : null;
        }
        case 'part': {
            if (typeof r.part !== 'string' || !Object.hasOwn(PARTS, r.part))
                return null;
            if (r.target != null && !isTime(r.target))
                return null;
            return { do: 'part', part: r.part, target: r.target == null ? null : new Date(r.target).toISOString() };
        }
        case 'raffle': {
            const whole = (v) => Number.isInteger(v) && v >= 1;
            if (!whole(r.max) || r.max > RAFFLE_MAX || !whole(r.number) || r.number > r.max)
                return null;
            return { do: 'raffle', number: r.number, max: r.max };
        }
        case 'flag':
            return { do: 'flag', code: typeof r.code === 'string' ? words(r.code, 12) : '' };
        case 'slide': {
            const to = r.to === 'next' || r.to === 'prev' ? r.to : Number.isInteger(r.to) && r.to >= 1 ? r.to : null;
            return to === null ? null : { do: 'slide', to, pages: Number.isInteger(r.pages) && r.pages > 0 ? r.pages : 0 };
        }
        case 'laptop':
            return typeof r.on === 'boolean' ? { do: 'laptop', on: r.on } : null;
        case 'feedback':
            return typeof r.open === 'boolean' ? { do: 'feedback', open: r.open } : null;
        case 'game':
            return typeof r.open === 'boolean' ? { do: 'game', open: r.open } : null;
        case 'loop-to':
            return Number.isInteger(r.index) && r.index >= 0 ? { do: 'loop-to', index: r.index } : null;
        default:
            return null;
    }
}
/** Where the stage is in the cues; -1 when its cue is not, or no longer, on the list. */
export function cueIndex(stage, cues) {
    return stage.cue ? cues.findIndex((c) => c.key === stage.cue) : -1;
}
/**
 * The loop a cue runs on the wall: the walk-in the morning's, counting to the
 * first session; a break the lunch's, counting to the next departure. The day
 * is one list (Claude Design, 21 Oct), so what the parts of the day did by a
 * press of their own, Go does on its way through. The ring and the TVs keep
 * whatever they were on.
 */
function loopFor(c) {
    // Only with a time to count to: the loop's countdown turn needs one (the review, 21 Oct).
    const part = !c.target ? null : c.key === 'walkin' ? PARTS.morning : c.scene === 'break' ? PARTS.lunch : null;
    return part?.loop ? { loop: part.loop, scene: part.loop[0] } : null;
}
/** A cue, put on. Whatever was over the talk comes down with the move. */
function onCue(stage, c, now) {
    const put = movedOn(stage, { ...stage, cue: c.key, anchor: c.key, anchorOrder: c.order, scene: c.scene, slug: c.slug, target: c.target, manual: null, overlay: null, since: new Date(now).toISOString(), note: null, walkOn: c.step === 'walkon' });
    const looped = loopFor(c);
    return looped ? { ...put, ...looped } : put;
}
/**
 * The wall went to a scene of its own: a part's loop, a race or a flag stops.
 * On a talk the ring and the TVs let go of any hold and follow the wall, to the
 * speaker's name and the sponsors (the event-day design, 18 Oct).
 */
function movedOn(before, after) {
    const out = { ...after, loop: null, raffle: null, flag: null };
    // A talk put up starts on the presentation laptop (the organiser, 22 Oct), its deck waiting at the first slide for when our slides are the backup (the event-day design, Part 3).
    // Its own walk-on and slides are the same talk: going between them keeps the slide (23 Oct).
    if (after.scene === 'talk' && (before.scene !== 'talk' || before.slug !== after.slug || before.manual?.title !== after.manual?.title)) {
        out.slide = 1;
        out.laptop = true;
    }
    if (after.scene === 'talk' && before.scene !== 'talk') {
        out.ring = { mode: 'auto', until: null };
        out.tv = { mode: 'auto', until: null };
    }
    return out;
}
/**
 * The cue Go goes to.
 *
 * On the list, the one after. Off it -- a scene put up by hand, or a cue the
 * agenda no longer has -- the one after the last cue the stage was on, found
 * by its key or, when that has gone too, by where it fell in the day. The
 * agenda is edited in Directus and its copy refreshes every two minutes, and
 * "put the partners up for a minute" is an ordinary thing to do: neither may
 * send the wall back to the walk-in.
 */
export function nextCue(stage, cues) {
    const i = cueIndex(stage, cues);
    if (i !== -1)
        return cues[i + 1];
    const a = stage.anchor ? cues.findIndex((c) => c.key === stage.anchor) : -1;
    if (a !== -1)
        return cues[a + 1];
    if (stage.anchorOrder !== null)
        return cues.find((c) => c.order > stage.anchorOrder);
    // A stage stored before anchors existed: carry on from its session.
    if (stage.slug) {
        // The talk's own step: its walk-on, or else its slides (23 Oct).
        const s = cues.findIndex((c) => c.slug === stage.slug && c.scene === stage.scene && !!c.step === !!stage.walkOn);
        if (s !== -1)
            return cues[s + 1];
    }
    return cues[0];
}
/** The cue Back goes to: the one before; off the list, the last cue the stage was on. */
export function prevCue(stage, cues) {
    const i = cueIndex(stage, cues);
    if (i !== -1)
        return i > 0 ? cues[i - 1] : undefined;
    const a = stage.anchor ? cues.findIndex((c) => c.key === stage.anchor) : -1;
    if (a !== -1)
        return cues[a];
    if (stage.anchorOrder !== null)
        return [...cues].reverse().find((c) => c.order < stage.anchorOrder);
    return undefined;
}
/** The date in Gandhinagar (UTC+5:30, no daylight saving), for "the same day". */
const istDay = (ms) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
/**
 * `gameOpens`: when the networking game opens (game.ts opensAt), so a close
 * pressed before it -- at a rehearsal -- is not kept over the day's own.
 */
export function applyPress(stage, p, cues, now, gameOpens = -Infinity) {
    switch (p.do) {
        case 'go': {
            const next = nextCue(stage, cues);
            return next ? { ok: true, stage: onCue(stage, next, now) } : { ok: false, reason: 'That was the last cue of the day' };
        }
        case 'back': {
            const prev = prevCue(stage, cues);
            return prev ? { ok: true, stage: onCue(stage, prev, now) } : { ok: false, reason: 'That was the first cue of the day' };
        }
        case 'cue': {
            const c = cues.find((x) => x.key === p.key);
            return c ? { ok: true, stage: onCue(stage, c, now) } : { ok: false, reason: 'No such cue' };
        }
        case 'scene': {
            if (p.scene === 'talk' && !p.slug && !p.title && p.speaker)
                return { ok: false, reason: 'A talk needs a session or a title' };
            if (p.scene === 'countdown' && !p.target)
                return { ok: false, reason: 'A countdown needs a time' };
            const match = cues.find((c) => c.scene === p.scene && c.slug === p.slug && (p.scene !== 'countdown' || c.target === p.target));
            // A scene that is a cue of the day puts the stage back on the list; any
            // other keeps the stage's place in it, for Go and Back to carry on from.
            return {
                ok: true,
                stage: movedOn(stage, {
                    ...stage, cue: match?.key ?? null, scene: p.scene, slug: p.slug, target: p.target, overlay: null, since: new Date(now).toISOString(), note: null,
                    ...(match ? { anchor: match.key, anchorOrder: match.order } : {}),
                    manual: p.scene === 'talk' && !p.slug ? { title: p.title, speaker: p.speaker, ...(p.minutes ? { minutes: p.minutes } : {}) } : null,
                    walkOn: false,
                }),
            };
        }
        case 'show-question':
            if (stage.scene !== 'talk')
                return { ok: false, reason: NOT_ON_A_TALK };
            return { ok: true, stage: { ...stage, overlay: { kind: 'question', id: p.id } } };
        case 'open-poll':
            if (stage.scene !== 'talk')
                return { ok: false, reason: NOT_ON_A_TALK };
            return { ok: true, stage: { ...stage, overlay: { kind: 'poll', id: p.id } } };
        case 'close-poll':
            // The bars hold where they are; the poll's own state is AMS's to change.
            return { ok: true, stage };
        case 'show-result':
            // Automatic, and why (the spec): the result goes round the ring, and onto the TVs, for five minutes.
            return { ok: true, stage: { ...stage, ...heldOnPoll(stage, now) } };
        case 'take-down':
            // Esc's one job: whatever is over the talk, question or announcement, comes down -- a PA announcement's words too.
            return { ok: true, stage: { ...stage, overlay: null, announcement: null, pa: null } };
        case 'ring':
            return { ok: true, stage: { ...stage, ring: { mode: p.mode, until: null } } };
        case 'tv':
            return { ok: true, stage: { ...stage, tv: { mode: p.mode, until: null } } };
        case 'everywhere': {
            // The wall's scene as a scene pressed by hand would put it, then the ring and the TVs with it; an announcement up comes down, so every screen shows the one thing.
            const put = applyPress(stage, { do: 'scene', scene: p.scene, slug: null, target: p.target, title: '', speaker: '' }, cues, now);
            if (!put.ok)
                return put;
            const hold = { mode: EVERYWHERE[p.scene], until: null };
            return { ok: true, stage: { ...put.stage, ring: hold, tv: hold, announcement: null } };
        }
        case 'follow':
            // The ring and the TVs let go of whatever they were held on, back to following the wall.
            return { ok: true, stage: { ...stage, ring: { mode: 'auto', until: null }, tv: { mode: 'auto', until: null } } };
        case 'counter': {
            let target = p.target;
            if (target === null && stage.cue) {
                const c = cues.find((x) => x.key === stage.cue);
                if (c?.target)
                    target = c.target;
            }
            return { ok: true, stage: { ...stage, target } };
        }
        case 'scenery':
            return { ok: true, stage: { ...stage, scenery: { ...stage.scenery, [p.screen]: p.on } } };
        case 'announce':
            return { ok: true, stage: { ...stage, announcement: p.text } };
        case 'clear-announcement':
            return { ok: true, stage: { ...stage, announcement: null } };
        // A recorded announcement: its words go up when it starts and come down when it ends or is stopped.
        case 'pa':
            return { ok: true, stage: { ...stage, pa: { title: p.title, parts: p.parts, length: p.length, started: new Date(now).toISOString() } } };
        case 'clear-pa':
            return { ok: true, stage: { ...stage, pa: null } };
        case 'blackout':
            return { ok: true, stage: { ...stage, blackout: p.on } };
        case 'note':
            return { ok: true, stage: { ...stage, note: p.text } };
        case 'clear-note':
            return { ok: true, stage: { ...stage, note: null } };
        case 'part': {
            // Every screen on the part at once: the wall to its first scene and its loop, the ring and the TVs on its rotation, anything over the wall down.
            const part = PARTS[p.part];
            const hold = { mode: part.hold, until: null };
            return {
                ok: true,
                stage: {
                    ...stage, cue: null, scene: part.scene, slug: null, target: p.target, manual: null, overlay: null, announcement: null,
                    since: new Date(now).toISOString(), note: null, loop: part.loop, raffle: null, flag: null, ring: hold, tv: hold,
                },
            };
        }
        case 'raffle':
            return { ok: true, stage: { ...stage, cue: null, scene: 'raffle', slug: null, overlay: null, announcement: null, since: new Date(now).toISOString(), loop: null, flag: null, raffle: { number: p.number, max: p.max } } };
        case 'slide': {
            if (stage.scene !== 'talk')
                return { ok: false, reason: NOT_ON_A_TALK };
            if (p.pages < 1)
                return { ok: false, reason: 'No slides for this talk' };
            // The speaker's clicker sits in a screen's machine, not the laptop: it must not move a deck nobody can see.
            if (stage.laptop)
                return { ok: false, reason: 'The laptop is up: switch to Slides first' };
            const now1 = stage.slide ?? 1;
            const to = p.to === 'next' ? now1 + 1 : p.to === 'prev' ? now1 - 1 : p.to;
            return { ok: true, stage: { ...stage, slide: Math.min(p.pages, Math.max(1, to)) } };
        }
        case 'laptop':
            if (stage.scene !== 'talk')
                return { ok: false, reason: NOT_ON_A_TALK };
            return { ok: true, stage: { ...stage, laptop: p.on } };
        // Not a screen: the phones' feedback form. A second release keeps the first moment.
        case 'feedback': {
            // A second release the same day keeps the first moment; one left from another day -- a rehearsal's -- is replaced.
            const kept = stage.feedback && istDay(Date.parse(stage.feedback)) === istDay(now) ? stage.feedback : null;
            return { ok: true, stage: { ...stage, feedback: p.open ? (kept ?? new Date(now).toISOString()) : null } };
        }
        // Not a screen either: the networking game. A second close keeps the first moment, unless that one came
        // before the opening (a rehearsal's, which never counted); a reopen clears it.
        case 'game': {
            const kept = stage.gameClosed && Date.parse(stage.gameClosed) >= gameOpens ? stage.gameClosed : null;
            return { ok: true, stage: { ...stage, gameClosed: p.open ? null : (kept ?? new Date(now).toISOString()) } };
        }
        case 'loop-to':
            if (!stage.loop?.length)
                return { ok: false, reason: 'Nothing is looping' };
            if (p.index >= stage.loop.length)
                return { ok: false, reason: 'The loop has no such scene' };
            // The clock the loop turns by, moved 5 s into this scene's slot so clock jitter never flashes the previous scene.
            return { ok: true, stage: { ...stage, since: new Date(now - p.index * LOOP_MS - 5000).toISOString() } };
        case 'flag':
            if (!p.code)
                return { ok: false, reason: 'The Green Flag has no code yet' };
            return { ok: true, stage: { ...stage, cue: null, scene: 'flag', slug: null, overlay: null, announcement: null, since: new Date(now).toISOString(), loop: null, raffle: null, flag: p.code } };
    }
}
/**
 * A poll's result, held on the ring and the TVs for five minutes. A screen the
 * stage manager is holding on something else by hand is left alone: that hold
 * has no end, and was a choice.
 */
function heldOnPoll(stage, now) {
    const until = new Date(now + RING_HOLD_MS).toISOString();
    const take = (h) => (h.mode !== 'auto' && h.mode !== 'poll' && !h.until ? h : { mode: 'poll', until });
    return { ring: { mode: 'poll', until }, tv: take(stage.tv) };
}
/** A hold's mode at a moment: a hold with an end runs out by itself. */
export const holdModeAt = ({ mode, until }, now) => until && now >= Date.parse(until) ? 'auto' : mode;
/** The ring's mode at a moment. */
export const ringModeAt = (stage, now) => holdModeAt(stage.ring, now);
/** The TVs' mode at a moment. */
export const tvModeAt = (stage, now) => holdModeAt(stage.tv, now);
/**
 * The slide window: centred, 86% of the wall's height, its top at 4%, and
 * exactly 16:9 (or 4:3) -- a whole number of ratio units, so the vendor's
 * slides fill it with no sliver of frame showing. 1760 x 990 at (1040, 46) on
 * 3840 x 1152, the 50 x 14 ft wall (22 Oct); 1952 x 1098 at (944, 51) on the
 * 3840 x 1280 it was planned as.
 */
export function slideWindow(width, height, aspect = '16:9') {
    const [rw, rh] = aspect === '4:3' ? [4, 3] : [16, 9];
    const standard = width / height <= 2.2;
    let n = Math.floor((height * 0.86) / rh);
    const maxW = standard ? Math.floor(width * 0.60) : width;
    if (n * rw > maxW)
        n = Math.floor(maxW / rw);
    const w = n * rw, h = n * rh;
    const y = standard ? Math.round((height * 0.82 - h) / 2) : Math.round(height * 0.04);
    return { x: Math.floor((width - w) / 2), y: Math.max(Math.round(height * 0.05), y), w, h };
}
/** The dark band at the ring's seam that nothing is drawn across. */
export const ringGap = (width) => Math.max(16, Math.round(width * 0.03));
/**
 * The ring's three identical panels, starting just past the seam.
 *
 * A panel's x may run past the canvas's right edge: the canvas is a loop, and
 * the screen draws such a panel twice, once shifted back by the width.
 */
export function ringPanels(width, height, seamX) {
    const gap = ringGap(width);
    const w = Math.floor((width - gap) / 3);
    const start = (((seamX % width) + width) % width) + Math.ceil(gap / 2);
    return [0, 1, 2].map((i) => ({ x: start + i * w, y: 0, w, h: height }));
}
/** The smallest text a screen may carry: 50 px at a 1280 wall, 40 px at a 512 ring, 48 px at the speaker's or a TV's 1080. */
export function textFloor(screen, height) {
    if (screen === 'speaker' || screen === 'tv')
        return Math.ceil((height * 48) / 1080);
    // The podium stands on its end: a 1080 x 1920 panel read from the hall, the TVs' floor for its width.
    if (screen === 'podium')
        return Math.ceil((height * 48) / 1920);
    return screen === 'wall' ? Math.ceil((height * 50) / 1280) : Math.ceil((height * 40) / 512);
}
/* ---- names and lines ------------------------------------------------------- */
export const LINE_COLOURS = ['#116ec3', '#3cad56', '#e94335', '#ff8d28'];
/** A session's line, as the site names it: its track, shouted, or the general line. */
export const lineName = (track) => (track ?? '').trim().toUpperCase() || 'GENERAL';
/** A name for a public screen: the first name and the last one's initial. */
export function shortName(full) {
    const parts = full.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2)
        return parts[0] ?? '';
    return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
/** The site's three partner lists, in its order, each with the tiers it holds, top first (src/lib/transforms.ts). */
export const PARTNER_SECTIONS = [
    { id: 'sponsors', label: 'Our partners', tiers: ['platinum', 'gold', 'silver', 'community'] },
    { id: 'community', label: 'Community partners', tiers: ['podcast', 'presentation', 'partner-community'] },
    { id: 'companies', label: 'Partner companies', tiers: ['company'] },
];
/** A tier's own label inside its section; empty where the section's heading says it already. */
export const TIER_LABEL = {
    platinum: 'Platinum', gold: 'Gold', silver: 'Silver', community: 'Community',
    podcast: 'Podcast partner', presentation: 'Presentation partner', 'partner-community': 'Community', company: '',
};
/** What a partner is, said on one line of a board (the 360°, the TVs). */
export function partnerKind(tier) {
    if (tier === 'podcast')
        return 'PODCAST PARTNER';
    if (tier === 'presentation')
        return 'PRESENTATION PARTNER';
    if (tier === 'partner-community')
        return 'COMMUNITY PARTNER';
    if (tier === 'company')
        return 'PARTNER COMPANY';
    return 'OUR PARTNERS';
}
