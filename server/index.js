import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { CATEGORIES, MODES, validateExpense, analyze } from './logic.js';
import { buildDemoTrip } from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '200kb' }));
const store = createStore();
let initPromise;
const ready = () => (initPromise ||= store.init().catch((e) => { initPromise = null; throw e; }));
app.use('/api', (req, res, next) => ready().then(() => next(), (e) => { console.error(e); res.status(503).json({ error: 'Database is unavailable. Please try again in a moment.' }); }));

// ---------- helpers ----------
const uid = (n = 10) => crypto.randomBytes(n).toString('base64url').slice(0, n);
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const code6 = () => Array.from(crypto.randomBytes(6), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const WALL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Current wall-clock time ("YYYY-MM-DDTHH:mm") in the trip's time zone. */
export function wallNow(tz) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  } catch {
    return wallNow('UTC');
  }
  const g = (t) => parts.find((p) => p.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const bad = (msg) => { throw new HttpError(400, msg); };
const str = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function publicTrip(t, me) {
  const { members, ...rest } = t;
  return {
    ...rest,
    members: members.map(({ tokenHash, ...m }) => ({ ...m, claimed: !!tokenHash })),
    me: me?.id || null,
    analysis: analyze(t),
    now: wallNow(t.tz),
  };
}

function log(t, who, text) {
  t.activity = [{ at: new Date().toISOString(), by: who?.name || 'Someone', text }, ...(t.activity || [])].slice(0, 150);
}

function newMember(name, role, joinedAt) {
  const token = uid(24);
  return { member: { id: uid(8), name, role, joinedAt, leftAt: null, tokenHash: hash(token) }, token };
}

// SSE subscribers per trip for real-time sync
const subs = new Map();
function broadcast(trip) {
  for (const res of subs.get(trip.id) || []) res.write(`data: ${JSON.stringify({ version: trip.version })}\n\n`);
}

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Please try again.' });
});

async function auth(req) {
  const trip = await store.get(req.params.id);
  if (!trip) throw new HttpError(404, 'Trip not found');
  const token = req.get('x-member-token') || req.query.token;
  const me = token && trip.members.find((m) => m.tokenHash === hash(token));
  if (!me) throw new HttpError(403, 'You are not a member of this trip. Ask for the invite link.');
  return { trip, me };
}

// ---------- validation ----------
function cleanTripFields(b, partial = false) {
  const out = {};
  const set = (k, v) => { if (!partial || b[k] !== undefined) out[k] = v; };
  set('name', str(b.name, 80) || (partial ? undefined : bad('Trip name is required')));
  if (b.startDate !== undefined || !partial) { if (!DATE.test(b.startDate || '')) bad('Start date is required'); out.startDate = b.startDate; }
  if (b.endDate !== undefined || !partial) { if (!DATE.test(b.endDate || '')) bad('End date is required'); out.endDate = b.endDate; }
  if (out.startDate && out.endDate && out.endDate < out.startDate) bad('End date must be after start date');
  set('currency', /^[A-Z]{3}$/.test(b.currency || '') ? b.currency : partial ? bad('Invalid currency') : 'INR');
  if (b.budget !== undefined) out.budget = b.budget === null || b.budget === '' ? null : Number.isInteger(b.budget) && b.budget >= 0 ? b.budget : bad('Invalid budget');
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

function cleanStop(s, partial = false) {
  const out = {};
  if (!partial || s.name !== undefined) out.name = str(s.name, 80) || bad('Stop name is required');
  for (const k of ['arrival', 'departure']) {
    if (s[k] !== undefined) {
      if (s[k] && !WALL.test(s[k])) bad(`Invalid ${k} time`);
      out[k] = s[k] || null;
    }
  }
  if (s.notes !== undefined) out.notes = str(s.notes, 1000);
  if (s.stayHours !== undefined) out.stayHours = s.stayHours === null || s.stayHours === '' ? null : Number(s.stayHours) >= 0 ? Number(s.stayHours) : bad('Invalid stay duration');
  if (s.lat !== undefined && s.lng !== undefined) {
    out.lat = typeof s.lat === 'number' ? s.lat : null;
    out.lng = typeof s.lng === 'number' ? s.lng : null;
  }
  return out;
}

function cleanExpense(b) {
  return {
    title: str(b.title, 100),
    amount: b.amount,
    category: b.category,
    at: b.at,
    paidBy: b.paidBy,
    participants: Array.isArray(b.participants) ? b.participants : [],
    splitType: b.splitType === 'exact' ? 'exact' : 'equal',
    exact: b.splitType === 'exact' && b.exact && typeof b.exact === 'object' ? b.exact : undefined,
    fixed: !!b.fixed,
    notes: str(b.notes, 300),
  };
}

// ---------- routes ----------
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/meta', (req, res) => res.json({ categories: CATEGORIES, modes: MODES }));

app.post('/api/trips', wrap(async (req, res) => {
  const b = req.body || {};
  const fields = cleanTripFields(b);
  const yourName = str(b.yourName, 40) || bad('Your name is required');
  const origin = str(b.origin, 80) || bad('Origin is required');
  const destination = str(b.destination, 80) || bad('Destination is required');
  const tz = typeof b.tz === 'string' && b.tz.length < 60 ? b.tz : 'UTC';
  const { member, token } = newMember(yourName, 'admin', wallNow(tz));
  const trip = {
    id: uid(12), code: code6(), ...fields, tz, status: 'open', version: 1, createdAt: new Date().toISOString(),
    members: [member],
    stops: [
      { id: uid(8), name: origin, arrival: null, departure: fields.startDate + 'T09:00', stayHours: null, notes: '' },
      { id: uid(8), name: destination, arrival: null, departure: null, stayHours: null, notes: '' },
    ],
    legs: {}, expenses: [], payments: [], activity: [],
  };
  log(trip, member, `created the trip`);
  await store.create(trip);
  res.json({ tripId: trip.id, memberId: member.id, token });
}));

app.post('/api/demo', wrap(async (req, res) => {
  const tz = typeof req.body?.tz === 'string' ? req.body.tz : 'Asia/Kolkata';
  const { trip, token, memberId } = buildDemoTrip({ uid, code6, hash, today: wallNow(tz).slice(0, 10), tz });
  await store.create(trip);
  res.json({ tripId: trip.id, memberId, token });
}));

app.get('/api/join/:code', wrap(async (req, res) => {
  const t = await store.getByCode(String(req.params.code).toUpperCase());
  if (!t) throw new HttpError(404, 'No trip found for this code');
  res.json({
    id: t.id, name: t.name, startDate: t.startDate, endDate: t.endDate, status: t.status,
    route: t.stops.map((s) => s.name),
    members: t.members.map((m) => ({ id: m.id, name: m.name, claimed: !!m.tokenHash })),
  });
}));

app.post('/api/join/:code', wrap(async (req, res) => {
  const t0 = await store.getByCode(String(req.params.code).toUpperCase());
  if (!t0) throw new HttpError(404, 'No trip found for this code');
  const { result } = await store.update(t0.id, (t) => {
    const token = uid(24);
    if (req.body?.claimId) {
      const m = t.members.find((x) => x.id === req.body.claimId);
      if (!m) bad('Member not found');
      if (m.tokenHash) bad(`${m.name} has already joined on another device`);
      m.tokenHash = hash(token);
      log(t, m, 'joined on their device');
      return { memberId: m.id, token };
    }
    const name = str(req.body?.name, 40) || bad('Your name is required');
    if (t.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) bad('Someone with that name is already on the trip. Pick them from the list or use another name.');
    const { member, token: tk } = newMember(name, 'member', wallNow(t.tz));
    t.members.push(member);
    log(t, member, `joined the trip (from ${member.joinedAt.replace('T', ' ')})`);
    return { memberId: member.id, token: tk };
  });
  const trip = await store.get(t0.id);
  broadcast(trip);
  res.json({ tripId: t0.id, ...result });
}));

app.get('/api/trips/:id', wrap(async (req, res) => {
  const { trip, me } = await auth(req);
  res.json(publicTrip(trip, me));
}));

app.get('/api/trips/:id/events', wrap(async (req, res) => {
  // Serverless platforms (Vercel) can't hold a shared connection pool for SSE: tell the client to poll instead.
  if (process.env.VERCEL) return res.status(204).end();
  const { trip } = await auth(req);
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ version: trip.version })}\n\n`);
  const set = subs.get(trip.id) || new Set();
  set.add(res);
  subs.set(trip.id, set);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); set.delete(res); });
}));

const OPS = {
  updateTrip(t, me, b) {
    requireAdmin(me);
    Object.assign(t, cleanTripFields(b.fields || {}, true));
    log(t, me, 'updated trip settings');
  },
  closeTrip(t, me) { requireAdmin(me); t.status = 'closed'; t.closedAt = new Date().toISOString(); log(t, me, 'closed the trip and generated the settlement'); },
  reopenTrip(t, me) { requireAdmin(me); t.status = 'open'; log(t, me, 'reopened the trip'); },
  addMember(t, me, b) {
    requireAdmin(me);
    const name = str(b.name, 40) || bad('Name is required');
    if (t.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) bad('That name is already on the trip');
    const joinedAt = b.joinedAt && WALL.test(b.joinedAt) ? b.joinedAt : wallNow(t.tz);
    t.members.push({ id: uid(8), name, role: 'member', joinedAt, leftAt: null, tokenHash: null });
    log(t, me, `added ${name} (joined ${joinedAt.replace('T', ' ')})`);
  },
  updateMember(t, me, b) {
    const m = t.members.find((x) => x.id === b.memberId) || bad('Member not found');
    const self = m.id === me.id;
    if (!self && me.role !== 'admin') throw new HttpError(403, 'Only the trip admin can change other members');
    if (b.name !== undefined) {
      const n = str(b.name, 40) || bad('Name is required');
      if (t.members.some((x) => x.id !== m.id && x.name.toLowerCase() === n.toLowerCase())) bad('That name is already on the trip');
      m.name = n;
    }
    if (b.joinedAt !== undefined || b.leftAt !== undefined || b.role !== undefined) requireAdmin(me);
    if (b.joinedAt !== undefined) { if (!WALL.test(b.joinedAt)) bad('Invalid join time'); m.joinedAt = b.joinedAt; }
    if (b.leftAt !== undefined) {
      if (b.leftAt !== null && !WALL.test(b.leftAt)) bad('Invalid leave time');
      if (b.leftAt && b.leftAt <= m.joinedAt) bad('Leave time must be after join time');
      m.leftAt = b.leftAt;
      log(t, me, b.leftAt ? `marked ${m.name} as left from ${b.leftAt.replace('T', ' ')}` : `marked ${m.name} as active again`);
    }
    if (b.role !== undefined) {
      if (!['admin', 'member'].includes(b.role)) bad('Invalid role');
      if (b.role === 'member' && m.role === 'admin' && t.members.filter((x) => x.role === 'admin').length === 1) bad('A trip needs at least one admin');
      m.role = b.role;
      log(t, me, `made ${m.name} ${b.role === 'admin' ? 'an admin' : 'a member'}`);
    }
  },
  addStop(t, me, b) {
    const stop = { id: uid(8), arrival: null, departure: null, stayHours: null, notes: '', ...cleanStop(b.stop || {}) };
    let idx = b.afterId ? t.stops.findIndex((s) => s.id === b.afterId) + 1 : t.stops.length - 1;
    if (b.afterId && idx === 0) bad('That stop no longer exists. Refresh and try again.');
    if (idx <= 0) idx = 1;
    t.stops.splice(idx, 0, stop);
    log(t, me, `added stop ${stop.name} between ${t.stops[idx - 1].name} and ${t.stops[idx + 1]?.name || 'the end'}`);
  },
  updateStop(t, me, b) {
    const s = t.stops.find((x) => x.id === b.id) || bad('That stop no longer exists');
    const f = cleanStop(b.fields || {}, true);
    Object.assign(s, f);
    if (f.name) log(t, me, `updated stop ${s.name}`);
  },
  removeStop(t, me, b) {
    if (t.stops.length <= 2) bad('A route needs at least an origin and a destination');
    const i = t.stops.findIndex((x) => x.id === b.id);
    if (i < 0) return;
    const [s] = t.stops.splice(i, 1);
    log(t, me, `removed stop ${s.name}`);
  },
  moveStop(t, me, b) {
    const i = t.stops.findIndex((x) => x.id === b.id);
    if (i < 0) bad('That stop no longer exists');
    const to = Math.max(0, Math.min(t.stops.length - 1, Number(b.toIndex)));
    const [s] = t.stops.splice(i, 1);
    t.stops.splice(to, 0, s);
    log(t, me, `moved ${s.name} to position ${to + 1}`);
  },
  setLegMode(t, me, b) {
    if (!MODES.includes(b.mode)) bad('Unknown travel mode');
    const a = t.stops.find((s) => s.id === b.fromId), z = t.stops.find((s) => s.id === b.toId);
    if (!a || !z) bad('Route changed. Refresh and try again.');
    t.legs[`${a.id}>${z.id}`] = b.mode;
    log(t, me, `set ${a.name} → ${z.name} to ${b.mode}`);
  },
  addExpense(t, me, b) {
    requireOpen(t);
    const e = cleanExpense(b.expense || {});
    const err = validateExpense(t, e, { isAdmin: me.role === 'admin' });
    if (err) bad(err);
    t.expenses.push({ id: uid(10), ...e, createdBy: me.id, createdAt: new Date().toISOString() });
    log(t, me, `added ${e.fixed ? 'fixed cost' : 'expense'} "${e.title}" (${fmt(t, e.amount)})`);
  },
  updateExpense(t, me, b) {
    requireOpen(t);
    const old = t.expenses.find((x) => x.id === b.id) || bad('That expense was deleted');
    canEditExpense(me, old);
    const e = cleanExpense(b.expense || {});
    const err = validateExpense(t, e, { isAdmin: me.role === 'admin' });
    if (err) bad(err);
    Object.assign(old, e, { updatedAt: new Date().toISOString() });
    if (!e.exact) delete old.exact;
    log(t, me, `edited expense "${e.title}"`);
  },
  deleteExpense(t, me, b) {
    requireOpen(t);
    const i = t.expenses.findIndex((x) => x.id === b.id);
    if (i < 0) return;
    canEditExpense(me, t.expenses[i]);
    const [e] = t.expenses.splice(i, 1);
    log(t, me, `deleted expense "${e.title}"`);
  },
  addPayment(t, me, b) {
    const ids = new Set(t.members.map((m) => m.id));
    if (!ids.has(b.from) || !ids.has(b.to) || b.from === b.to) bad('Invalid payment');
    if (!Number.isInteger(b.amount) || b.amount <= 0) bad('Invalid amount');
    if (me.role !== 'admin' && me.id !== b.from && me.id !== b.to) throw new HttpError(403, 'Only the people involved or the admin can record this payment');
    t.payments.push({ id: uid(10), from: b.from, to: b.to, amount: b.amount, at: wallNow(t.tz), by: me.id });
    const n = (id) => t.members.find((m) => m.id === id).name;
    log(t, me, `recorded ${n(b.from)} paid ${n(b.to)} ${fmt(t, b.amount)}`);
  },
  deletePayment(t, me, b) {
    const i = t.payments.findIndex((x) => x.id === b.id);
    if (i < 0) return;
    if (me.role !== 'admin' && t.payments[i].by !== me.id) throw new HttpError(403, 'Only the admin can remove this payment');
    t.payments.splice(i, 1);
    log(t, me, 'removed a recorded payment');
  },
};

const fmt = (t, v) => `${t.currency} ${(v / 100).toFixed(2)}`;
function requireAdmin(me) { if (me.role !== 'admin') throw new HttpError(403, 'Only the trip admin can do this'); }
function requireOpen(t) { if (t.status === 'closed') bad('This trip is closed. The admin can reopen it to change expenses.'); }
function canEditExpense(me, e) {
  if (me.role !== 'admin' && e.createdBy !== me.id && e.paidBy !== me.id) throw new HttpError(403, 'Only the payer, the person who added it, or the admin can change this expense');
}

app.post('/api/trips/:id/ops', wrap(async (req, res) => {
  const { me } = await auth(req);
  const op = OPS[req.body?.op];
  if (!op) bad('Unknown operation');
  const { trip } = await store.update(req.params.id, (t) => {
    const fresh = t.members.find((m) => m.id === me.id); // use latest role
    return op(t, fresh, req.body);
  });
  broadcast(trip);
  res.json(publicTrip(trip, trip.members.find((m) => m.id === me.id)));
}));

// ---------- static frontend ----------
const dist = path.resolve(__dirname, '../dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

export default app;

// Local / long-running server (Render, Railway, `npm start`). On Vercel the app is imported by api/index.js instead.
if (!process.env.VERCEL) {
  const port = process.env.PORT || 3001;
  ready().then(() => app.listen(port, () => console.log(`TripSplit listening on :${port}`))).catch((e) => {
    console.error('Failed to start', e);
    process.exit(1);
  });
}
