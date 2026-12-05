// Built-in local backend for CCD Pune Screens: replaces Postgres + external AMS
// so Screen 1 (Console) drives Screen 2 (Stage Output) locally with zero PIN
// or login required.
import { createServer } from 'node:http';
import { createSocket } from 'node:dgram';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hostname, networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { Server } from 'socket.io';
import {
  INITIAL_STAGE,
  SCREEN_IDS,
  applyPress,
  buildCues,
  readPress,
  slideWindow,
} from './stage-rules.mjs';

function defaultScreens() {
  const mk = (id, width, height) => ({
    id,
    width,
    height,
    aspect: '16:9',
    seam_x: 0,
    slide: slideWindow(width, height),
    slide_set: false,
    last_seen: null,
  });
  return {
    wall: mk('wall', 3840, 1200),
    ring: mk('ring', 4352, 512),
    speaker: mk('speaker', 1920, 1080),
    tv: mk('tv', 1920, 1080),
    podium: mk('podium', 1080, 1920),
  };
}

/** CCD Pune 2026 Main Stage schedule (Dec 6) anchored around today so countdowns and cues work out of the box. */
function defaultSchedule() {
  const day = new Date();
  const at = (h, m) => {
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
    return d.toISOString();
  };
  const agenda = [
    { slug: 'welcome-note', title: 'Welcome Note', start_at: at(10, 0), end_at: at(10, 20), session_type: 'talk' },
    { slug: 'keynote', title: 'Agentic AI 2.0: Powering the Autonomous Enterprise with Gemini 4', start_at: at(10, 20), end_at: at(10, 50), session_type: 'talk' },
    { slug: 'sayed-imran', title: 'Bye Bye Sidekick: Next-Gen Kubernetes Service Mesh without the Overhead', start_at: at(10, 50), end_at: at(11, 20), session_type: 'talk' },
    { slug: 'nikhilesh-tayal', title: 'Engineering Advanced RAG Systems with Gemini on Google Cloud', start_at: at(11, 20), end_at: at(11, 50), session_type: 'talk' },
    { slug: 'activity-buffer-1', title: 'Activity / Buffer (10 mins)', start_at: at(11, 50), end_at: at(12, 0), session_type: 'break' },
    { slug: 'nakul-narang', title: 'Large Scale Enterprise Migration on Google Cloud', start_at: at(12, 0), end_at: at(12, 30), session_type: 'talk' },
    { slug: 'akshay-nara', title: 'Your Next Caller Is a Bot: Building a Trust Gateway for Agent-to-Agent Customer Service on Google Cloud', start_at: at(12, 30), end_at: at(13, 0), session_type: 'talk' },
    { slug: 'lunch', title: 'Lunch', start_at: at(13, 0), end_at: at(14, 0), session_type: 'break' },
    { slug: 'neel-shah', title: 'Agentic SRE with Google Cloud: Detect, Diagnose, and Remediate Faster', start_at: at(14, 0), end_at: at(14, 30), session_type: 'talk' },
    { slug: 'sanika-kotgire', title: 'Engineering Persistent Memory for Gemini Agents', start_at: at(14, 30), end_at: at(14, 45), session_type: 'talk' },
    { slug: 'chinmayi-ds', title: 'Beyond the Endpoint: MCP Authorization with Kuadrant', start_at: at(14, 45), end_at: at(15, 0), session_type: 'talk' },
    { slug: 'asmita-khuspe', title: 'Scaling Agentic Workloads on Kubernetes', start_at: at(15, 0), end_at: at(15, 30), session_type: 'talk' },
    { slug: 'panel-discussion', title: "Classroom to Boardroom: AI's Real Impact", start_at: at(15, 30), end_at: at(16, 25), session_type: 'talk' },
    { slug: 'end-note-antrixsh', title: 'End Note · Antrixsh Gupta', start_at: at(16, 25), end_at: at(16, 50), session_type: 'talk' },
    { slug: 'end-note-pratik', title: 'End Note · Pratik Kale', start_at: at(16, 25), end_at: at(16, 50), session_type: 'talk' },
  ];
  const lineup = {
    'welcome-note': { track: 'MAIN STAGE', speakers: [{ name: 'Pratik Kale', role: 'Organizer', company: 'GDG Cloud Pune', photo: '/ccd/speakers/pratik-kale.jpg' }] },
    keynote: { track: 'KEYNOTE', speakers: [{ name: 'Vijaykumar Jangamashetti (VJ)', role: 'Staff Google Cloud Consulting Architect', company: '', photo: '/ccd/speakers/vijaykumar-jangamashetti.jpg' }] },
    'asmita-khuspe': { track: 'CLOUD', speakers: [{ name: 'Asmita Khuspe', role: 'Platform Engineer @NCS', company: '', photo: '/ccd/speakers/asmita-khuspe.jpg' }] },
    'nikhilesh-tayal': { track: 'AI', speakers: [{ name: 'Nikhilesh Tayal', role: 'Founder at AIMLetc', company: '', photo: '/ccd/speakers/nikhilesh-tayal.jpg' }] },
    'nakul-narang': { track: 'CLOUD', speakers: [{ name: 'Nakul Narang', role: 'Associate Director of Cloud Engineering at Searce', company: 'Leading Large-Scale GCP Migrations', photo: '/ccd/speakers/nakul-narang.png' }] },
    'akshay-nara': { track: 'AI', speakers: [{ name: 'Akshay Nara', role: 'Senior Manager, AI Solutions at EXL', company: 'Building production voice and agentic AI on Google Cloud', photo: '/ccd/speakers/akshay-nara.jpg' }] },
    'neel-shah': { track: 'CLOUD', speakers: [{ name: 'Neel Shah', role: 'Developer Advocate · GDE - Cloud', company: '', photo: '/ccd/speakers/neel-shah.jpg' }] },
    'sanika-kotgire': { track: 'LIGHTNING · AI', speakers: [{ name: 'Sanika Kotgire', role: 'AI/Data Engineer at ZS Associates', company: '', photo: '/ccd/speakers/sanika-kotgire.jpg' }] },
    'chinmayi-ds': { track: 'LIGHTNING · CLOUD', speakers: [{ name: 'Chinmayi D S', role: 'Software Developer · Open Source Contributor · Community Speaker', company: '', photo: '/ccd/speakers/chinmayi-ds.jpg' }] },
    'sayed-imran': { track: 'CLOUD', speakers: [{ name: 'Sayed Imran', role: 'Google Developer Expert · Golden Kubestronaut · SRE @ 66degrees', company: '', photo: '/ccd/speakers/sayed-imran.jpg' }] },
    'panel-discussion': {
      track: 'PANEL',
      speakers: [
        { name: 'Antrixsh Gupta', role: 'Panelist', company: '', photo: '/ccd/speakers/antrixsh-gupta.webp' },
        { name: 'Yogesh Kulkarni', role: 'Panelist', company: '', photo: '/ccd/speakers/yogesh-kulkarni.jpg' },
        { name: 'Anand Kolharkar', role: 'Panelist', company: '', photo: '/ccd/speakers/anand-kolharkar.jpg' },
        { name: 'Rutuja Udyawar', role: 'Panelist', company: '', photo: '/ccd/speakers/rutuja-udyawar.png' },
      ],
    },
    'end-note-antrixsh': { track: 'CLOSING', speakers: [{ name: 'Antrixsh Gupta', role: 'Organizer', company: 'GDG Cloud Pune', photo: '/ccd/speakers/antrixsh-gupta.webp' }] },
    'end-note-pratik': { track: 'CLOSING', speakers: [{ name: 'Pratik Kale', role: 'Organizer', company: 'GDG Cloud Pune', photo: '/ccd/speakers/pratik-kale.jpg' }] },
  };
  const partners = [
    { name: 'Google for Developers', logo: '/ccd/partners/google-for-developers.png', tier: 'title' },
    { name: 'KonfHub', logo: '/ccd/partners/konfhub.png', tier: 'ticketing' },
    { name: 'AI Hackers Collective', logo: '/ccd/partners/ai-hackers-collective.png', tier: 'partner-community' },
    { name: 'AIDN Pune', logo: '/ccd/partners/aidn-pune.png', tier: 'partner-community' },
    { name: 'Docker Community Pune', logo: '/ccd/partners/docker-community-pune.png', tier: 'partner-community' },
    { name: 'FOSS United Pune', logo: '/ccd/partners/foss-united-pune.png', tier: 'partner-community' },
    { name: 'GDG on Campus', logo: '/ccd/partners/gdg-on-campus.png', tier: 'partner-community' },
    { name: 'GDG Pune', logo: '/ccd/partners/gdg-pune.png', tier: 'partner-community' },
    { name: 'JS Community', logo: '/ccd/partners/js-community.png', tier: 'partner-community' },
    { name: 'Kotlin User Group Pune', logo: '/ccd/partners/kotlin-user-group-pune.png', tier: 'partner-community' },
    { name: 'MUG Pune', logo: '/ccd/partners/mug-pune.png', tier: 'partner-community' },
    { name: 'React Pune', logo: '/ccd/partners/react-pune.png', tier: 'partner-community' },
  ];
  return { agenda, lineup, partners };
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(body);
}

/**
 * Starts the built-in local stage backend on 127.0.0.1:port.
 * Returns `{ port, url, close }`.
 */
export async function startLocalBackend({ dataDir, soundDir, port = 4314 } = {}) {
  const stateFile = dataDir ? join(dataDir, 'ccd-pune-stage.json') : null;
  const decksDir = dataDir ? join(dataDir, 'decks') : null;
  if (dataDir) mkdirSync(dataDir, { recursive: true });

  const seed = defaultSchedule();
  let saved = {};
  if (stateFile && existsSync(stateFile)) {
    try { saved = JSON.parse(readFileSync(stateFile, 'utf8')); } catch { saved = {}; }
  }
  const customConfigFile = join(process.cwd(), '..', 'ccd-pune-config.json');
  let custom = {};
  if (existsSync(customConfigFile)) {
    try { custom = JSON.parse(readFileSync(customConfigFile, 'utf8')); } catch { custom = {}; }
  }

  const randomPin = () => String(Math.floor(100000 + Math.random() * 900000));
  const SCHEDULE_VERSION = 14;
  const hasCurrentSchedule = Number(saved.scheduleVersion ?? 1) >= SCHEDULE_VERSION;
  const savedScreens = hasCurrentSchedule ? (saved.screens ?? {}) : {};
  const state = {
    scheduleVersion: SCHEDULE_VERSION,
    headPin: /^\d{6}$/.test(String(saved.headPin ?? '')) ? String(saved.headPin) : randomPin(),
    stage: { ...INITIAL_STAGE, ...(saved.stage ?? {}) },
    version: Number(saved.version ?? 1),
    screens: { ...defaultScreens(), ...savedScreens },
    agenda: custom.agenda ?? (hasCurrentSchedule ? saved.agenda : null) ?? seed.agenda,
    lineup: custom.lineup ?? (hasCurrentSchedule ? saved.lineup : null) ?? seed.lineup,
    partners: custom.partners ?? (hasCurrentSchedule ? saved.partners : null) ?? seed.partners,
    questions: custom.questions ?? saved.questions ?? [],
    polls: custom.polls ?? saved.polls ?? [],
    nextPollId: Number(saved.nextPollId ?? 1),
  };

  const persist = () => {
    if (!stateFile) return;
    try { writeFileSync(stateFile, JSON.stringify(state, null, 2)); } catch { /* ignore */ }
  };

  const cues = () => buildCues(state.agenda);

  const pollView = (id) => {
    const p = state.polls.find((x) => x.id === id);
    if (!p) return null;
    const counts = Object.fromEntries(p.options.map((_, i) => [String(i), Number(p.counts?.[i] ?? 0)]));
    return {
      id: p.id,
      question: p.question,
      options: p.options,
      state: p.state,
      counts,
      total: Object.values(counts).reduce((a, b) => a + b, 0),
    };
  };

  const currentView = () => {
    const st = state.stage;
    const question = st.overlay?.kind === 'question'
      ? state.questions.find((q) => q.id === st.overlay.id) ?? null
      : null;
    const poll = st.overlay?.kind === 'poll' ? pollView(st.overlay.id) : null;
    return {
      stage: st,
      version: state.version,
      screens: state.screens,
      question,
      poll,
      now: new Date().toISOString(),
    };
  };

  const currentBoard = () => ({
    agenda: state.agenda,
    lineup: state.lineup,
    partners: state.partners,
    on_board: 0,
    stops_found: 0,
    leaders: [],
    game: { state: 'closed', players: 0, swaps: 0, points: 0, leaders: [] },
    decks: {},
    assets: '',
  });

  const me = { email: 'stage@ccdpune.local', name: 'CCD Pune Stage', gates: ['stage', 'qa', 'settings', 'sound'] };

  let io;
  let boundPort = port;
  const connections = new Map();
  const approvedPairs = new Set();
  const debugEvents = [];
  const logConn = (msg) => {
    const entry = { at: new Date().toISOString(), msg };
    debugEvents.unshift(entry);
    if (debugEvents.length > 30) debugEvents.length = 30;
    console.log(`[lan-auth] ${msg}`);
  };

  const normalizeIp = (addr) => {
    const s = String(addr ?? '').replace(/^::ffff:/, '');
    return s === '::1' ? '127.0.0.1' : s || '127.0.0.1';
  };
  const isLoopbackIp = (ip) => ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
  const getLanUrls = () => {
    const virtual = /vethernet|wsl|hyper-v|vmware|virtualbox|vbox|docker|loopback|tailscale/i;
    const raw = [];
    for (const [name, ifaces] of Object.entries(networkInterfaces())) {
      for (const info of ifaces ?? []) {
        if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
          raw.push({ url: `http://${info.address}:${boundPort}`, virtual: virtual.test(name) || info.address.startsWith('192.168.56.') });
        }
      }
    }
    raw.sort((a, b) => Number(a.virtual) - Number(b.virtual));
    return raw.map((x) => x.url);
  };
  const connectionSnapshot = () => ({
    head: { host: hostname(), port: boundPort, pin: state.headPin, lanUrls: getLanUrls() },
    connections: Array.from(connections.values()).map(({ socket: _s, ...rest }) => rest),
    debugEvents,
  });
  const seenSnapshot = () => Object.fromEntries(SCREEN_IDS.map((id) => [id, state.screens[id]?.last_seen ?? null]));
  const broadcastConnections = () => {
    if (!io) return;
    io.emit('connections', connectionSnapshot());
    io.emit('seen', seenSnapshot());
  };
  const broadcast = () => {
    if (!io) return;
    const v = currentView();
    const b = currentBoard();
    for (const c of connections.values()) {
      if (c.status === 'approved') {
        c.socket.emit('view', v);
        c.socket.emit('board', b);
      }
    }
  };

  const applyLocalPress = (raw) => {
    const p = readPress(raw);
    if (!p) return { ok: false, reason: 'Not a press' };
    const now = Date.now();
    let pressObj = p;
    if (p.do === 'flag') pressObj = { do: 'flag', code: 'CCDPUNE' };
    const applied = applyPress(state.stage, pressObj, cues(), now, now);
    if (!applied.ok) return applied;
    state.stage = applied.stage;
    state.version += 1;
    if (p.do === 'open-poll') {
      const pl = state.polls.find((x) => x.id === p.id);
      if (pl) pl.state = 'open';
    } else if (p.do === 'close-poll') {
      for (const pl of state.polls) if (pl.state === 'open') pl.state = 'closed';
    }
    persist();
    broadcast();
    return { ok: true, stage: state.stage, version: state.version };
  };

  const server = createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const path = url.pathname;

    if (req.method === 'GET' && path === '/api/ams/health') return sendJson(res, 200, { ok: true });
    if (req.method === 'GET' && path === '/api/ams/me') return sendJson(res, 200, me);
    if (req.method === 'POST' && (path === '/api/ams/auth/app' || path === '/api/ams/auth/app/pin')) {
      return sendJson(res, 200, { ...me, expires: new Date(Date.now() + 7 * 86400_000).toISOString(), token: 'local-stage-token' });
    }
    if (req.method === 'POST' && path === '/api/ams/auth/app/out') return sendJson(res, 200, { ok: true });

    if (req.method === 'GET' && path === '/api/ams/screen/state') {
      const reqIp = normalizeIp(req.socket.remoteAddress);
      const hasPreview = !!req.headers['x-screen-preview'];
      const pinOk = isLoopbackIp(reqIp) || hasPreview || String(req.headers['x-screen-pin'] ?? '') === state.headPin;
      if (!pinOk) return sendJson(res, 404, { error: 'wrong-pin' });
      return sendJson(res, 200, { view: currentView(), board: currentBoard() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/pair') {
      const b = await readJsonBody(req);
      const pin = String(b?.pin ?? '').trim();
      if (pin !== state.headPin) return sendJson(res, 401, { ok: false, error: 'wrong-pin' });
      return sendJson(res, 200, { ok: true, host: hostname(), port: boundPort, screens: SCREEN_IDS });
    }

    if (req.method === 'GET' && path === '/api/ams/stage') {
      const lineup = Object.fromEntries(
        Object.entries(state.lineup).map(([slug, l]) => [slug, { speakers: l.speakers.map((s) => ({ name: s.name })) }]),
      );
      return sendJson(res, 200, {
        stage: state.stage,
        version: state.version,
        cues: cues(),
        screens: state.screens,
        screens_url: 'app://screens',
        decks: {},
        agenda: state.agenda,
        lineup,
      });
    }

    if (req.method === 'POST' && path === '/api/ams/stage/press') {
      const r = applyLocalPress(await readJsonBody(req));
      return sendJson(res, r.ok ? 200 : 409, r.ok ? r : { error: r.reason });
    }

    if (req.method === 'POST' && path === '/api/ams/stage/screens') {
      const b = await readJsonBody(req);
      const id = b?.id;
      if (!SCREEN_IDS.includes(id)) return sendJson(res, 422, { error: 'Unknown screen' });
      const w = Number(b.width), h = Number(b.height);
      if (!(w > 0 && h > 0)) return sendJson(res, 422, { error: 'Invalid dimensions' });
      state.screens[id] = {
        ...state.screens[id],
        width: w,
        height: h,
        aspect: b.aspect === '4:3' ? '4:3' : '16:9',
        seam_x: Number(b.seam_x ?? 0),
        slide: b.slide ?? slideWindow(w, h),
        slide_set: !!b.slide,
      };
      persist();
      broadcast();
      return sendJson(res, 200, { ok: true, screens: state.screens });
    }

    if (req.method === 'POST' && path === '/api/ams/stage/previews') {
      const out = {};
      for (const id of SCREEN_IDS) out[id] = `app://screens/${id}?preview=1#p=local`;
      return sendJson(res, 200, out);
    }

    if (req.method === 'GET' && path === '/api/ams/stage/pin') {
      return sendJson(res, 200, { pin: state.headPin, set_by: 'head', set_at: new Date().toISOString() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/pin') {
      const b = await readJsonBody(req);
      const nextPin = /^\d{6}$/.test(String(b?.pin ?? '')) ? String(b.pin) : randomPin();
      state.headPin = nextPin;
      persist();
      broadcastConnections();
      return sendJson(res, 200, { pin: state.headPin, set_by: 'head', set_at: new Date().toISOString() });
    }

    if (req.method === 'GET' && path === '/api/ams/stage/questions') {
      return sendJson(res, 200, { questions: state.questions });
    }

    if (req.method === 'GET' && path === '/api/ams/stage/polls') {
      return sendJson(res, 200, { polls: state.polls.map((p) => pollView(p.id)) });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/polls') {
      const b = await readJsonBody(req);
      const id = state.nextPollId++;
      state.polls.push({ id, question: String(b.question ?? ''), options: Array.isArray(b.options) ? b.options.map(String) : [], state: 'draft', counts: {} });
      persist();
      return sendJson(res, 200, { ok: true, id });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/polls/edit') {
      const b = await readJsonBody(req);
      const p = state.polls.find((x) => x.id === Number(b.id));
      if (!p) return sendJson(res, 404, { error: 'not-found' });
      if (b.question !== undefined) p.question = String(b.question);
      if (Array.isArray(b.options)) p.options = b.options.map(String);
      persist();
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/polls/delete') {
      const b = await readJsonBody(req);
      state.polls = state.polls.filter((x) => x.id !== Number(b.id));
      persist();
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && path === '/api/ams/sound/pa') return sendJson(res, 200, { items: [] });
    if (req.method === 'GET' && path.startsWith('/sound/') && soundDir) {
      const rel = decodeURIComponent(path.slice('/sound/'.length));
      if (!rel || rel.split(/[\\/]/).some((p) => p === '..' || p === '') || rel.includes('\0')) {
        res.writeHead(400); return res.end('bad path');
      }
      const f = join(soundDir, rel);
      if (!existsSync(f)) { res.writeHead(404); return res.end('not found'); }
      const ext = rel.toLowerCase().endsWith('.json') ? 'application/json' : rel.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg';
      res.writeHead(200, { 'content-type': ext, 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
      return res.end(readFileSync(f));
    }
    if (req.method === 'GET' && path === '/api/ams/stage/connections') {
      return sendJson(res, 200, connectionSnapshot());
    }
    if (req.method === 'POST' && path === '/api/ams/stage/connections/approve') {
      const b = await readJsonBody(req);
      const entry = connections.get(String(b?.id ?? ''));
      if (!entry) return sendJson(res, 404, { error: 'not-found' });
      entry.status = 'approved';
      entry.lastSeen = new Date().toISOString();
      if (entry.kind === 'screen') {
        approvedPairs.add(`${entry.ip}::${entry.screen}`);
        if (state.screens[entry.screen]) state.screens[entry.screen].last_seen = entry.lastSeen;
      }
      logConn(`APPROVED ${entry.screen} from ${entry.ip} (${entry.id})`);
      if (entry.socket) {
        entry.socket.emit('connection-status', { status: 'approved', screen: entry.screen, ip: entry.ip });
        entry.socket.emit('view', currentView());
        entry.socket.emit('board', currentBoard());
      }
      broadcastConnections();
      return sendJson(res, 200, { ok: true, ...connectionSnapshot() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/connections/reject') {
      const b = await readJsonBody(req);
      const entry = connections.get(String(b?.id ?? ''));
      if (!entry) return sendJson(res, 404, { error: 'not-found' });
      entry.status = 'rejected';
      approvedPairs.delete(`${entry.ip}::${entry.screen}`);
      logConn(`REJECTED ${entry.screen} from ${entry.ip} (${entry.id})`);
      if (entry.socket) {
        entry.socket.emit('connection-status', { status: 'rejected', screen: entry.screen, ip: entry.ip });
        setTimeout(() => entry.socket.disconnect(true), 100);
      } else {
        connections.delete(entry.id);
      }
      broadcastConnections();
      return sendJson(res, 200, { ok: true, ...connectionSnapshot() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/connections/disconnect') {
      const b = await readJsonBody(req);
      const entry = connections.get(String(b?.id ?? ''));
      if (!entry) return sendJson(res, 404, { error: 'not-found' });
      approvedPairs.delete(`${entry.ip}::${entry.screen}`);
      logConn(`DISCONNECTED ${entry.screen} from ${entry.ip} (${entry.id})`);
      if (entry.socket) {
        entry.socket.emit('connection-status', { status: 'rejected', screen: entry.screen, ip: entry.ip });
        setTimeout(() => entry.socket.disconnect(true), 100);
      }
      connections.delete(entry.id);
      broadcastConnections();
      return sendJson(res, 200, { ok: true, ...connectionSnapshot() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/connections/test') {
      const id = `debug-${Date.now()}`;
      const nowIso = new Date().toISOString();
      connections.set(id, {
        id, kind: 'screen', screen: 'tv', ip: '192.168.1.99', local: false, preview: false,
        label: 'Debug Test Laptop', status: 'pending', connectedAt: nowIso, lastSeen: nowIso, socket: null,
      });
      logConn(`TEST PENDING tv from 192.168.1.99 (${id})`);
      broadcastConnections();
      return sendJson(res, 200, { ok: true, ...connectionSnapshot() });
    }
    if (req.method === 'POST' && path === '/api/ams/stage/decks/fetch') return sendJson(res, 200, { results: [], decks: {} });
    if (req.method === 'GET' && path.startsWith('/api/ams/decks/') && decksDir) {
      const slug = /^\/api\/ams\/decks\/([a-z0-9-]+)\.pdf$/i.exec(path)?.[1];
      const file = slug ? join(decksDir, `${slug}.pdf`) : null;
      if (file && existsSync(file)) {
        res.writeHead(200, { 'content-type': 'application/pdf' });
        return res.end(readFileSync(file));
      }
      return sendJson(res, 404, { error: 'not-found' });
    }

    return sendJson(res, 404, { error: 'not-found' });
  });

  io = new Server(server, {
    path: '/api/ams/socket.io',
    serveClient: false,
    cors: { origin: true, credentials: true },
  });

  io.on('connection', (socket) => {
    const auth = socket.handshake.auth ?? {};
    const screenName = (SCREEN_IDS.includes(auth.screen) || auth.screen === 'welcome') ? auth.screen : null;
    const isPreview = !!auth.preview;
    const kind = screenName ? 'screen' : 'console';
    const ip = normalizeIp(socket.handshake.address);
    const local = isLoopbackIp(ip);
    const pairKey = `${ip}::${screenName ?? 'console'}`;
    const pinMatched = typeof auth.pin === 'string' && auth.pin === state.headPin;
    const autoApprove = kind === 'console' || local || isPreview || pinMatched || approvedPairs.has(pairKey);
    const nowIso = new Date().toISOString();
    logConn(`${autoApprove ? 'AUTO-APPROVED' : 'PENDING'} ${kind}:${screenName ?? 'console'} from ${ip} (preview=${isPreview}, local=${local}, id=${socket.id})`);

    const entry = {
      id: socket.id,
      kind,
      screen: screenName ?? 'console',
      ip,
      local,
      preview: isPreview,
      label: typeof auth.label === 'string' && auth.label.trim() ? auth.label.trim().slice(0, 48) : (local ? 'This PC' : ip),
      status: autoApprove ? 'approved' : 'pending',
      connectedAt: nowIso,
      lastSeen: nowIso,
      socket,
    };
    connections.set(socket.id, entry);

    if (autoApprove) {
      if (screenName && state.screens[screenName] && !isPreview) {
        state.screens[screenName].last_seen = nowIso;
      }
      socket.emit('connection-status', { status: 'approved', screen: entry.screen, ip });
      socket.emit('view', currentView());
      socket.emit('board', currentBoard());
      if (kind === 'console') socket.emit('connections', connectionSnapshot());
    } else {
      socket.emit('connection-status', { status: 'pending', screen: entry.screen, ip });
    }
    broadcastConnections();

    socket.on('beat', () => {
      const e = connections.get(socket.id);
      if (!e) return;
      const t = new Date().toISOString();
      e.lastSeen = t;
      if (e.status === 'approved' && screenName && state.screens[screenName] && !isPreview) {
        state.screens[screenName].last_seen = t;
      }
      broadcastConnections();
    });
    socket.on('clicker', (dir) => {
      const e = connections.get(socket.id);
      if (e?.status === 'approved' && (dir === 'next' || dir === 'prev')) {
        applyLocalPress({ do: 'slide', dir, pages: 0 });
      }
    });

    // Local WebRTC signaling relay so the Wall's capture card streams simultaneously to TVs.
    socket.on('capture:ready', () => {
      if (connections.get(socket.id)?.status === 'approved') socket.broadcast.emit('capture:ready');
    });
    socket.on('capture:ended', () => {
      if (connections.get(socket.id)?.status === 'approved') socket.broadcast.emit('capture:ended');
    });
    socket.on('capture:want', () => {
      if (connections.get(socket.id)?.status === 'approved') socket.broadcast.emit('capture:want', { from: socket.id });
    });
    socket.on('capture:signal', (msg) => {
      if (connections.get(socket.id)?.status === 'approved' && msg?.to) {
        io.to(String(msg.to)).emit('capture:signal', { ...msg, from: socket.id });
      }
    });
    socket.on('disconnect', () => {
      connections.delete(socket.id);
      broadcastConnections();
    });
  });

  const listenPort = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve(server.address().port));
  });
  boundPort = listenPort;

  // Broadcast LAN discovery beacon on UDP 4315 so outgoing laptops automatically find this Head.
  let beaconTimer = null;
  let beaconEnabled = true;
  let udp = null;
  try {
    udp = createSocket({ type: 'udp4', reuseAddr: true });
    udp.on('error', () => { /* non-fatal */ });
    udp.bind(0, () => {
      try { udp.setBroadcast(true); } catch { /* ignore */ }
      const sendBeacon = () => {
        if (!beaconEnabled) return;
        const urls = getLanUrls();
        if (!urls.length) return;
        const payload = Buffer.from(JSON.stringify({ type: 'ccd-head', host: hostname(), port: boundPort, lanUrls: urls }));
        try { udp.send(payload, 0, payload.length, 4315, '255.255.255.255'); } catch { /* ignore */ }
        // Also send to each /24 subnet broadcast for Windows multi-adapter reliability.
        for (const u of urls) {
          try {
            const ip = new URL(u).hostname;
            const parts = ip.split('.');
            if (parts.length === 4) {
              const bcast = `${parts[0]}.${parts[1]}.${parts[2]}.255`;
              udp.send(payload, 0, payload.length, 4315, bcast);
            }
          } catch { /* ignore */ }
        }
      };
      sendBeacon();
      beaconTimer = setInterval(sendBeacon, 2000);
    });
  } catch { /* ignore */ }

  return {
    port: listenPort,
    url: `http://127.0.0.1:${listenPort}`,
    setBeaconEnabled: (on) => { beaconEnabled = !!on; },
    close: () => new Promise((resolve) => {
      if (beaconTimer) clearInterval(beaconTimer);
      try { udp?.close(); } catch { /* ignore */ }
      io.close();
      server.close(() => resolve());
    }),
  };
}
