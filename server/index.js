import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sign, verify, hashPassword, checkPassword } from './auth.js';
import { DATA_DIR, DB_FILE, writeSeed } from './seed.js';
import nodemailer from 'nodemailer';

try { process.loadEnvFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '.env')); } catch { /* no .env: use real environment */ }

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8787;
const UPLOADS = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

// ---------- tiny JSON database (atomic writes). Swap for Postgres/Mongo when traffic needs it.
let db;
if (!fs.existsSync(DB_FILE)) { db = writeSeed(); console.log('First run: database created. Logins are in server/data/credentials.local.txt'); }
else db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
db.settings = db.settings || { defaultUpi: '', defaultUpiName: '' }; // head-office fallback payee, used when a store has no UPI of its own
let saving = false, dirty = false;
function save() {
  dirty = true;
  if (saving) return;
  saving = true;
  try {
    while (dirty) { dirty = false; const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DB_FILE); }
  } finally { saving = false; }
}

// ---------- email (SMTP). Configure in server/.env (see .env.example). Without it, messages are still saved and shown in Admin.
const mailOn = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
let transport;
async function sendMail({ subject, text, replyTo }) {
  if (!mailOn()) return 'not-configured';
  try {
    transport = transport || nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT || 587, secure: +process.env.SMTP_PORT === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: process.env.MAIL_TO || 'daskhaman1922@gmail.com', replyTo, subject, text });
    return 'sent';
  } catch (e) { console.error('Mail failed:', e.message); return 'failed'; }
}
// live updates: browsers listen on /api/events and refetch when an admin changes stores or menus
const clients = new Set();
let pingT;
function broadcast() { clearTimeout(pingT); pingT = setTimeout(() => clients.forEach((r) => r.write('event: change\ndata: ' + Date.now() + '\n\n')), 150); }

// ---------- helpers
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SIZES = {
  k: [['Quarter', '250 g'], ['Half', '500 g'], ['Three-quarter', '750 g'], ['Full', '1 kg']],
  d: [['Half dozen', '6 pcs'], ['One dozen', '12 pcs'], ['One and a half', '18 pcs'], ['Two dozen', '24 pcs']],
  p: [['Small', '5 pcs'], ['Medium', '10 pcs'], ['Large', '15 pcs'], ['Party', '20 pcs']],
  g: [['One', '1 glass'], ['Two', '2 glasses'], ['Three', '3 glasses'], ['Four', '4 glasses']],
};
const MULT = [1, 2, 3, 4];
const ORDER_STATUS = ['new', 'accepted', 'preparing', 'ready', 'collected', 'cancelled'];
const pad = (n) => String(n).padStart(2, '0');
const mins = (t) => { const p = String(t).split(':'); return +p[0] * 60 + +p[1]; };
const hhmm = (m) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
const str = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const t12 = (t) => { const [h, m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'am' : 'pm'); };
const slugify = (s) => str(s, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';

function nowIST(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(d).map((x) => [x.type, x.value]));
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, dow, minutes: (+p.hour % 24) * 60 + +p.minute };
}
function hoursOn(store, ist) {
  if ((store.closedDates || []).includes(ist.date)) return { closed: true, reason: 'holiday' };
  const h = store.hours[DAYS[ist.dow]];
  if (!h || h.closed) return { closed: true, reason: 'weekly' };
  return { closed: false, open: h.open, close: h.close };
}
function status(store) {
  const ist = nowIST(), h = hoursOn(store, ist);
  const openNow = !h.closed && ist.minutes >= mins(h.open) && ist.minutes < mins(h.close);
  return { openNow, today: h };
}
function publicStore(s) {
  const { upi, ...rest } = s; // UPI id is exposed separately only on the payment step
  return { ...rest, hasUpi: !!upi, ...status(s) };
}
function itemOut(i) { return { ...i, sizes: SIZES[i.kind] || SIZES.k }; }
function menuFor(storeId, all) { return db.items.filter((i) => i.storeId === storeId && (all || i.available !== false)).sort((a, b) => a.sort - b.sort).map(itemOut); }
const findStore = (id) => db.stores.find((s) => s.id === id);

// slots a customer may pick (also used to validate)
function pickupSlots(store, day) {
  const ist = nowIST(day === 'tomorrow' ? 1 : 0), h = hoursOn(store, ist);
  if (h.closed) return [];
  const step = store.slotMinutes || 15, lead = store.leadMinutes || 30;
  let from = mins(h.open);
  if (day !== 'tomorrow') from = Math.max(from, Math.ceil((nowIST().minutes + lead) / step) * step);
  const out = []; for (let t = from; t <= mins(h.close); t += step) out.push(hhmm(t));
  return out;
}

// ---------- app
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d' }));
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => { console.error(e); res.status(500).json({ error: 'Something went wrong' }); });
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

// ---------- public API
app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.flushHeaders();
  res.write('retry: 5000\n\n'); clients.add(res);
  const hb = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(hb); clients.delete(res); });
});
app.get('/api/health', (_q, res) => res.json({ ok: true }));
app.get('/api/stores', (_q, res) => res.json(db.stores.filter((s) => s.active !== false).map(publicStore)));
app.get('/api/stores/:id', (req, res) => {
  const s = findStore(req.params.id); if (!s || s.active === false) return bad(res, 'Store not found', 404);
  res.json({ store: publicStore(s), menu: menuFor(s.id, true), addons: s.addons.filter((a) => a.active !== false), slots: { today: pickupSlots(s, 'today'), tomorrow: pickupSlots(s, 'tomorrow') } });
});
app.get('/api/stores/:id/pay', (req, res) => { const s = findStore(req.params.id); if (!s || s.active === false) return bad(res, 'Store not found', 404); if (s.upi) return res.json({ upi: s.upi, name: s.upiName || ('Das Khaman ' + s.name) }); res.json({ upi: db.settings.defaultUpi || '', name: db.settings.defaultUpiName || (db.settings.defaultUpi ? 'Das Khaman' : '') }); });
// Best sellers: ranked by REAL quantity ordered (cancelled orders excluded). Where there are too few real orders
// for an item to count, items an admin flagged as "Best seller" fill the list. Nothing here is invented.
const POPULAR_MIN = 3; // an item needs at least this many units actually ordered to be ranked by sales
app.get('/api/popular', (req, res) => {
  const sid = req.query.storeId ? String(req.query.storeId) : '';
  if (sid && (!findStore(sid) || findStore(sid).active === false)) return bad(res, 'Store not found', 404);
  const live = new Set(db.stores.filter((s) => s.active !== false).map((s) => s.id));
  const slugOf = (itemId) => String(itemId || '').split('__').slice(1).join('__');
  const sold = new Map();
  for (const o of db.orders) {
    if (o.status === 'cancelled' || !live.has(o.storeId) || (sid && o.storeId !== sid)) continue;
    for (const l of o.lines || []) { const k = slugOf(l.itemId); if (k) sold.set(k, (sold.get(k) || 0) + (+l.qty || 0)); }
  }
  const bySlug = new Map();
  for (const i of db.items) {
    if (i.available === false || !live.has(i.storeId) || (sid && i.storeId !== sid)) continue;
    const g = bySlug.get(i.slug) || { rep: i, min: i.price, flagged: false };
    g.min = Math.min(g.min, i.price); g.flagged = g.flagged || !!i.bestSeller; bySlug.set(i.slug, g);
  }
  const out = (slug, g, n) => ({ slug, name: g.rep.name, cat: g.rep.cat, image: g.rep.image, blob: g.rep.blob, desc: g.rep.desc, kind: g.rep.kind, price: g.min, bestSeller: g.flagged, ...(n ? { ordered: n } : {}), sizes: (SIZES[g.rep.kind] || SIZES.k) });
  const ranked = [...bySlug].filter(([s]) => (sold.get(s) || 0) >= POPULAR_MIN).sort((a, b) => sold.get(b[0]) - sold.get(a[0])).slice(0, 6).map(([s, g]) => out(s, g, sold.get(s)));
  const have = new Set(ranked.map((r) => r.slug));
  const flagged = [...bySlug].filter(([s, g]) => g.flagged && !have.has(s)).sort((a, b) => (sold.get(b[0]) || 0) - (sold.get(a[0]) || 0)).map(([s, g]) => out(s, g, 0));
  let items = [...ranked, ...flagged].slice(0, 6), basis = ranked.length ? 'orders' : flagged.length ? 'flagged' : 'menu';
  // too few real best sellers: pad the row from the menu (in menu order), marked pick:true so the UI never calls them best sellers
  if (items.length < 4) {
    const taken = new Set(items.map((i) => i.slug));
    const rest = [...bySlug].filter(([s]) => !taken.has(s)).sort((a, b) => (a[1].rep.image ? 0 : 1) - (b[1].rep.image ? 0 : 1) || a[1].rep.sort - b[1].rep.sort).slice(0, 4 - items.length).map(([s, g]) => ({ ...out(s, g, 0), pick: true }));
    items = [...items, ...rest];
  }
  res.json({ items, basis });
});
const orderRate = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), arr = (orderRate.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now); orderRate.set(key, arr); return arr.length > max;
}

app.post('/api/orders', (req, res) => {
  if (limited('o:' + req.ip, 20, 600e3)) return bad(res, 'Too many orders from this device. Please wait a few minutes.', 429);
  const b = req.body || {};
  const store = findStore(b.storeId);
  if (!store || store.active === false) return bad(res, 'Choose a store first.');
  if (!store.acceptingOrders) return bad(res, `${store.name} is not taking online orders right now.`);
  const name = str(b.customer && b.customer.name, 80), phone = str(b.customer && b.customer.phone, 20).replace(/[^\d+]/g, ''), email = str(b.customer && b.customer.email, 120);
  if (name.length < 2) return bad(res, 'Please enter your name.');
  if (!/^(\+?91)?[6-9]\d{9}$/.test(phone)) return bad(res, 'Please enter a valid 10-digit mobile number.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad(res, 'That email address does not look right.');
  const lines = Array.isArray(b.lines) ? b.lines.filter((l) => l && typeof l === 'object').slice(0, 60) : [];
  if (!lines.length) return bad(res, 'Your cart is empty.');
  // pickup
  const pk = b.pickup || {}, step = store.slotMinutes || 15, lead = store.leadMinutes || 30, ist = nowIST();
  let pickupAt, pickupLabel;
  if (pk.mode === 'time') {
    const day = pk.day === 'tomorrow' ? 'tomorrow' : 'today';
    if (!pickupSlots(store, day).includes(pk.time)) return bad(res, 'That pickup time is no longer available. Please choose another.');
    pickupAt = nowIST(day === 'tomorrow' ? 1 : 0).date + ' ' + pk.time; pickupLabel = (day === 'tomorrow' ? 'Tomorrow ' : 'Today ') + t12(pk.time);
  } else {
    const h = hoursOn(store, ist), t = Math.ceil((ist.minutes + lead) / 5) * 5;
    if (h.closed || t > mins(h.close)) return bad(res, `${store.name} is closed for pickup right now. Please choose a time instead.`);
    pickupAt = ist.date + ' ' + hhmm(Math.max(t, mins(h.open) + lead)); pickupLabel = 'ASAP, about ' + t12(hhmm(Math.max(t, mins(h.open) + lead)));
  }
  // lines priced on the server from this store's own menu
  const out = [];
  for (const l of lines) {
    const it = db.items.find((i) => i.id === l.itemId && i.storeId === store.id);
    if (!it) return bad(res, 'An item in your cart is no longer on this store\'s menu.');
    if (it.available === false) return bad(res, `${it.name} is sold out at this store.`);
    const size = Math.min(3, Math.max(0, parseInt(l.size, 10) || 0)), qty = Math.min(50, Math.max(1, parseInt(l.qty, 10) || 1));
    const ad = (Array.isArray(l.addons) ? l.addons : []).map((id) => store.addons.find((a) => a.id === id && a.active !== false)).filter(Boolean);
    const unit = Math.round(it.price * MULT[size]) + ad.reduce((s, a) => s + a.price, 0);
    const sz = (SIZES[it.kind] || SIZES.k)[size];
    out.push({ itemId: it.id, name: it.name, size: sz[0] + ' · ' + sz[1], addons: ad.map((a) => a.name), note: str(l.note, 140), qty, unit, amount: unit * qty });
  }
  const sub = out.reduce((s, l) => s + l.amount, 0), tax = Math.round(sub * (store.gstPct || 0) / 100);
  const order = {
    id: crypto.randomUUID(), ref: 'DK-' + (++db.counters.order), storeId: store.id, storeName: store.name, createdAt: new Date().toISOString(),
    status: 'new', payment: 'awaiting', customer: { name, phone, email }, pickup: { mode: pk.mode === 'time' ? 'time' : 'asap', at: pickupAt, label: pickupLabel },
    lines: out, sub, tax, total: sub + tax, note: str(b.note, 300), history: [{ at: new Date().toISOString(), status: 'new', by: 'customer' }],
  };
  db.orders.push(order); save(); broadcast();
  res.status(201).json({ ref: order.ref, total: order.total });
});

const phoneKey = (p) => String(p || '').replace(/\D/g, '').slice(-10);
function ownOrder(req) {
  const o = db.orders.find((x) => x.ref === req.params.ref.toUpperCase());
  return o && phoneKey(o.customer.phone) === phoneKey(req.query.phone || (req.body && req.body.phone)) ? o : null;
}
const customerView = (o) => ({ ref: o.ref, storeId: o.storeId, storeName: o.storeName, status: o.status, payment: o.payment, pickup: o.pickup, lines: o.lines, sub: o.sub, tax: o.tax, total: o.total, createdAt: o.createdAt, customer: { name: o.customer.name } });
app.get('/api/orders/:ref', (req, res) => {
  if (limited('t:' + req.ip, 60, 600e3)) return bad(res, 'Too many lookups. Try again shortly.', 429);
  const o = ownOrder(req); if (!o) return bad(res, 'We could not find that order. Check the order number and mobile number.', 404);
  const s = findStore(o.storeId); res.json({ ...customerView(o), storePhone: s && s.phone, storeAddress: s && s.address });
});
app.post('/api/orders/:ref/paid', (req, res) => {
  const o = ownOrder(req); if (!o) return bad(res, 'Order not found', 404);
  if (o.payment === 'awaiting') { o.payment = 'claimed'; o.history.push({ at: new Date().toISOString(), status: 'payment claimed', by: 'customer' }); save(); broadcast(); }
  res.json(customerView(o));
});
app.post('/api/orders/:ref/cancel', (req, res) => {
  const o = ownOrder(req); if (!o) return bad(res, 'Order not found', 404);
  if (o.status !== 'new') return bad(res, 'The store has already accepted this order. Please call the store to change it.');
  o.status = 'cancelled'; o.history.push({ at: new Date().toISOString(), status: 'cancelled', by: 'customer' }); save(); broadcast(); res.json(customerView(o));
});

async function addMessage(kind, data, req) {
  if (data.website) return true; // honeypot
  if (limited('m:' + req.ip, 8, 600e3)) return false;
  const m = { id: crypto.randomUUID(), kind, createdAt: new Date().toISOString(), read: false, data, mail: 'pending' };
  db.messages.push(m); save();
  const L = { first: 'First name', last: 'Last name', name: 'Name', email: 'Email', phone: 'Phone', message: 'Message', eventType: 'Event type', eventDate: 'Event date', guests: 'Guests', venue: 'Venue' };
  const text = Object.entries(data).filter(([k, v]) => v && k !== 'website').map(([k, v]) => (L[k] || k) + ': ' + v).join('\n');
  const who = data.name || ((data.first || '') + ' ' + (data.last || '')).trim();
  m.mail = await sendMail({ subject: (kind === 'event' ? 'New live counter enquiry' : 'New website message') + ' - ' + who, text, replyTo: data.email });
  save(); return true;
}
app.post('/api/contact', async (req, res) => {
  const b = req.body || {}, d = { first: str(b.first_name, 60), last: str(b.last_name, 60), email: str(b.email, 120), phone: str(b.phone, 20), message: str(b.message, 2000), website: b.website };
  if (!d.first || !d.last || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email) || !d.message) return bad(res, 'Please fill the required fields.');
  if (!(await addMessage('contact', d, req))) return bad(res, 'Too many messages. Please try later.', 429);
  res.json({ ok: true });
});
app.post('/api/enquiry', async (req, res) => {
  const b = req.body || {}, d = { name: str(b.name, 80), phone: str(b.phone, 20), email: str(b.email, 120), eventType: str(b.event_type, 60), eventDate: str(b.event_date, 12), guests: str(b.guests, 8), venue: str(b.venue, 120), message: str(b.message, 2000), website: b.website };
  if (!d.name || !d.phone || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email) || !d.eventType) return bad(res, 'Please fill the required fields.');
  if (!(await addMessage('event', d, req))) return bad(res, 'Too many messages. Please try later.', 429);
  res.json({ ok: true });
});

// ---------- admin auth
const loginTries = new Map();
app.post('/api/admin/login', (req, res) => {
  const key = req.ip, now = Date.now(), t = (loginTries.get(key) || []).filter((x) => now - x < 15 * 60e3);
  if (t.length >= 8) return bad(res, 'Too many attempts. Try again in 15 minutes.', 429);
  const u = db.users.find((x) => x.username === str(req.body && req.body.username, 60).toLowerCase() && x.active !== false);
  if (!u || !checkPassword(req.body && req.body.password, u)) { t.push(now); loginTries.set(key, t); return bad(res, 'Wrong username or password.', 401); }
  loginTries.delete(key);
  res.json({ token: sign({ uid: u.id }), user: userOut(u) });
});
const userOut = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, storeId: u.storeId, active: u.active !== false });

function auth(req, res, next) {
  const p = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
  const u = p && db.users.find((x) => x.id === p.uid && x.active !== false);
  if (!u) return bad(res, 'Please sign in again.', 401);
  req.user = u; next();
}
const superOnly = (req, res, next) => (req.user.role === 'super' ? next() : bad(res, 'Head office access only.', 403));
// store users may only touch their own store
const allowed = (req, storeId) => req.user.role === 'super' || req.user.storeId === storeId;
const guardStore = (req, res, next) => {
  const id = req.params.id || req.params.storeId;
  if (!findStore(id)) return bad(res, 'Store not found', 404);
  allowed(req, id) ? next() : bad(res, 'You can only manage your own store.', 403);
};
const admin = express.Router();
admin.use(auth);
admin.use((req, res, next) => { if (req.method !== 'GET' && /^\/(stores|items)/.test(req.path)) res.on('finish', () => { if (res.statusCode < 400) broadcast(); }); next(); });

admin.get('/settings', superOnly, (_q, res) => res.json(db.settings));
admin.patch('/settings', superOnly, (req, res) => {
  const b = req.body || {};
  if ('defaultUpi' in b) { const u = str(b.defaultUpi, 80); if (u && !/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(u)) return bad(res, 'UPI ID should look like name@bank'); db.settings.defaultUpi = u; }
  if ('defaultUpiName' in b) db.settings.defaultUpiName = str(b.defaultUpiName, 60);
  save(); res.json(db.settings);
});
admin.get('/me', (req, res) => res.json({ user: userOut(req.user) }));
admin.post('/password', (req, res) => {
  const { current, next } = req.body || {};
  if (!checkPassword(current, req.user)) return bad(res, 'Current password is wrong.');
  if (String(next || '').length < 8) return bad(res, 'New password must be at least 8 characters.');
  Object.assign(req.user, hashPassword(next)); save(); res.json({ ok: true });
});

// stores
admin.get('/stores', (req, res) => res.json(db.stores.filter((s) => allowed(req, s.id)).map((s) => ({ ...s, ...status(s), itemCount: db.items.filter((i) => i.storeId === s.id).length, soldOut: db.items.filter((i) => i.storeId === s.id && i.available === false).length }))));
function applyStore(s, b) {
  if ('name' in b) s.name = str(b.name, 80) || s.name;
  ['area', 'address', 'phone', 'city', 'notice'].forEach((k) => { if (k in b) s[k] = str(b[k], k === 'address' || k === 'notice' ? 300 : 80); });
  if ('upi' in b) { const u = str(b.upi, 80); if (u && !/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(u)) throw new Error('UPI ID should look like name@bank'); s.upi = u; }
  if ('upiName' in b) s.upiName = str(b.upiName, 60);
  if ('acceptingOrders' in b) s.acceptingOrders = !!b.acceptingOrders;
  if ('leadMinutes' in b) s.leadMinutes = Math.min(240, Math.max(0, parseInt(b.leadMinutes, 10) || 0));
  if ('slotMinutes' in b) s.slotMinutes = [5, 10, 15, 20, 30, 60].includes(+b.slotMinutes) ? +b.slotMinutes : 15;
  if ('gstPct' in b) s.gstPct = Math.min(28, Math.max(0, +b.gstPct || 0));
  if ('image' in b) s.image = str(b.image, 300);
  for (const k of ['lat', 'lng']) if (k in b) {
    if (b[k] === '' || b[k] == null) { s[k] = null; continue; }
    const v = Number(b[k]); if (!Number.isFinite(v) || Math.abs(v) > (k === 'lat' ? 90 : 180)) throw new Error('Latitude/longitude is not valid.'); s[k] = Math.round(v * 1e6) / 1e6;
  }
  if ('dir' in b) s.dir = str(b.dir, 500);
  if (!s.dir || b.autoDir) s.dir = s.lat != null && s.lng != null ? 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Das Khaman ' + s.name + ', ' + s.address);
  if (b.hours) DAYS.forEach((d) => {
    const h = b.hours[d]; if (!h) return;
    if (!h.closed && (!isTime(h.open) || !isTime(h.close) || mins(h.open) >= mins(h.close))) throw new Error(`Check the opening hours for ${d.toUpperCase()}: closing time must be after opening time.`);
    s.hours[d] = { closed: !!h.closed, open: h.open || s.hours[d].open, close: h.close || s.hours[d].close };
  });
  if (Array.isArray(b.closedDates)) s.closedDates = [...new Set(b.closedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (Array.isArray(b.addons)) s.addons = b.addons.slice(0, 20).map((a, i) => ({ id: str(a.id, 40) || slugify(a.name) + '-' + i, name: str(a.name, 60), price: Math.max(0, Math.round(+a.price || 0)), active: a.active !== false })).filter((a) => a.name);
}
admin.patch('/stores/:id', guardStore, (req, res) => {
  const s = findStore(req.params.id), b = { ...req.body };
  if (req.user.role !== 'super') delete b.name; // only head office renames / changes tax
  if (req.user.role !== 'super') delete b.gstPct;
  try { applyStore(s, b); } catch (e) { return bad(res, e.message); }
  save(); res.json({ ...s, ...status(s) });
});
admin.post('/stores', superOnly, (req, res) => {
  const b = req.body || {}, name = str(b.name, 80);
  if (!name) return bad(res, 'Store name is required.');
  let id = slugify(name); while (findStore(id)) id += '-2';
  const def = { open: '09:00', close: '21:00', closed: false }, hours = {}; DAYS.forEach((d) => { hours[d] = { ...def }; });
  const s = { id, name, area: '', address: '', phone: '', city: 'Ahmedabad', dir: '', lat: null, lng: null, image: '', rating: '', hours, closedDates: [], notice: '', acceptingOrders: true, leadMinutes: 30, slotMinutes: 15, upi: '', active: true, gstPct: 5, addons: [] };
  try { applyStore(s, b); } catch (e) { return bad(res, e.message); }
  s.dir = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Das Khaman ' + s.name + ', ' + s.address);
  db.stores.push(s);
  const from = b.copyMenuFrom && findStore(b.copyMenuFrom) ? b.copyMenuFrom : null;
  if (from) copyMenu(from, id);
  const pw = crypto.randomBytes(6).toString('base64url');
  db.users.push({ id: crypto.randomUUID(), username: id, name: name + ' manager', role: 'store', storeId: id, active: true, ...hashPassword(pw), createdAt: new Date().toISOString() });
  save(); res.status(201).json({ store: s, login: { username: id, password: pw } });
});
admin.delete('/stores/:id', superOnly, (req, res) => {
  const s = findStore(req.params.id); if (!s) return bad(res, 'Store not found', 404);
  if (db.orders.some((o) => o.storeId === s.id)) { s.active = false; s.acceptingOrders = false; save(); return res.json({ ok: true, archived: true }); } // keep order history
  db.stores = db.stores.filter((x) => x.id !== s.id); db.items = db.items.filter((i) => i.storeId !== s.id); db.users = db.users.filter((u) => u.storeId !== s.id); save(); res.json({ ok: true });
});
function copyMenu(from, to) {
  db.items = db.items.filter((i) => i.storeId !== to);
  db.items.push(...db.items.filter((i) => i.storeId === from).map((i) => ({ ...i, id: to + '__' + i.slug, storeId: to })));
}
admin.post('/stores/:id/copy-menu', guardStore, (req, res) => {
  const from = str(req.body && req.body.from, 80);
  if (!findStore(from) || from === req.params.id) return bad(res, 'Choose a different store to copy from.');
  if (!allowed(req, from)) return bad(res, 'You can only copy from your own store.', 403);
  copyMenu(from, req.params.id); save(); res.json(menuFor(req.params.id, true));
});

// menu items
admin.get('/stores/:id/items', guardStore, (req, res) => res.json(menuFor(req.params.id, true)));
function applyItem(it, b) {
  if ('name' in b) { it.name = str(b.name, 80); if (!it.name) throw new Error('Item name is required.'); }
  if ('cat' in b) it.cat = str(b.cat, 40) || 'Other';
  if ('desc' in b) it.desc = str(b.desc, 300);
  if ('kind' in b && SIZES[b.kind]) it.kind = b.kind;
  if ('price' in b) { const p = Math.round(+b.price); if (!(p >= 0 && p <= 100000)) throw new Error('Price must be a number.'); it.price = p; }
  if ('badge' in b) it.badge = str(b.badge, 20);
  if ('bestSeller' in b) it.bestSeller = !!b.bestSeller;
  if ('image' in b) it.image = str(b.image, 300);
  if ('blob' in b && /^#[0-9a-f]{6}$/i.test(b.blob)) it.blob = b.blob;
  if ('available' in b) it.available = !!b.available;
}
admin.post('/stores/:id/items', guardStore, (req, res) => {
  const storeId = req.params.id, b = req.body || {};
  const it = { id: '', storeId, slug: '', name: '', cat: 'Other', image: '', blob: '#f6b823', desc: '', kind: 'k', price: 0, badge: '', bestSeller: false, available: true, sort: 0 };
  try { applyItem(it, b); } catch (e) { return bad(res, e.message); }
  it.slug = slugify(it.name); let n = 1; while (db.items.some((i) => i.id === storeId + '__' + it.slug + (n > 1 ? '-' + n : ''))) n++;
  if (n > 1) it.slug += '-' + n; it.id = storeId + '__' + it.slug;
  it.sort = Math.max(-1, ...db.items.filter((i) => i.storeId === storeId).map((i) => i.sort)) + 1;
  db.items.push(it); save(); res.status(201).json(itemOut(it));
});
const guardItem = (req, res, next) => {
  const it = db.items.find((i) => i.id === req.params.itemId);
  if (!it) return bad(res, 'Item not found', 404);
  if (!allowed(req, it.storeId)) return bad(res, 'You can only manage your own store.', 403);
  req.item = it; next();
};
admin.patch('/items/:itemId', guardItem, (req, res) => { try { applyItem(req.item, req.body || {}); } catch (e) { return bad(res, e.message); } save(); res.json(itemOut(req.item)); });
admin.delete('/items/:itemId', guardItem, (req, res) => { db.items = db.items.filter((i) => i !== req.item); save(); res.json({ ok: true }); });
admin.post('/stores/:id/items/availability', guardStore, (req, res) => {
  const on = !!(req.body && req.body.available);
  db.items.filter((i) => i.storeId === req.params.id).forEach((i) => { i.available = on; }); save(); res.json(menuFor(req.params.id, true));
});
admin.post('/stores/:id/items/reorder', guardStore, (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids : [];
  ids.forEach((id, n) => { const it = db.items.find((i) => i.id === id && i.storeId === req.params.id); if (it) it.sort = n; }); save(); res.json(menuFor(req.params.id, true));
});

// image upload (stored on disk, served from /uploads)
admin.post('/upload', (req, res) => {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec((req.body && req.body.dataUrl) || '');
  if (!m) return bad(res, 'Please upload a PNG, JPG or WebP image.');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 2.5e6) return bad(res, 'Image is too large (max 2.5 MB).');
  const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  fs.writeFileSync(path.join(UPLOADS, name), buf); res.json({ url: '/uploads/' + name });
});

// orders
function orderFilter(req) {
  const q = req.query, term = str(q.q, 60).toLowerCase();
  return db.orders.filter((o) => allowed(req, o.storeId)
    && (!q.storeId || o.storeId === q.storeId)
    && (!q.status || (q.status === 'open' ? !['collected', 'cancelled'].includes(o.status) : o.status === q.status))
    && (!q.payment || o.payment === q.payment)
    && (!q.from || o.createdAt.slice(0, 10) >= q.from) && (!q.to || o.createdAt.slice(0, 10) <= q.to)
    && (!term || (o.ref + ' ' + o.customer.name + ' ' + o.customer.phone + ' ' + o.storeName).toLowerCase().includes(term)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
admin.get('/orders', (req, res) => {
  const all = orderFilter(req), limit = Math.min(500, +req.query.limit || 100), off = +req.query.offset || 0;
  res.json({ total: all.length, orders: all.slice(off, off + limit), newCount: db.orders.filter((o) => allowed(req, o.storeId) && o.status === 'new').length });
});
admin.get('/orders.csv', (req, res) => {
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Order', 'Date', 'Store', 'Customer', 'Phone', 'Pickup', 'Status', 'Payment', 'Items', 'Subtotal', 'Tax', 'Total']];
  orderFilter(req).forEach((o) => rows.push([o.ref, o.createdAt, o.storeName, o.customer.name, o.customer.phone, o.pickup.label, o.status, o.payment, o.lines.map((l) => l.qty + 'x ' + l.name + ' (' + l.size + ')').join('; '), o.sub, o.tax, o.total]));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="orders.csv"' }).send(rows.map((r) => r.map(esc).join(',')).join('\n'));
});
admin.patch('/orders/:id', (req, res) => {
  const o = db.orders.find((x) => x.id === req.params.id); if (!o) return bad(res, 'Order not found', 404);
  if (!allowed(req, o.storeId)) return bad(res, 'You can only manage your own store.', 403);
  const b = req.body || {}, by = req.user.username;
  if (b.status) { if (!ORDER_STATUS.includes(b.status)) return bad(res, 'Unknown status'); if (b.status !== o.status) { o.status = b.status; o.history.push({ at: new Date().toISOString(), status: b.status, by }); } }
  if (b.payment) { if (!['awaiting', 'claimed', 'paid', 'rejected'].includes(b.payment)) return bad(res, 'Unknown payment status'); if (b.payment !== o.payment) { o.payment = b.payment; o.history.push({ at: new Date().toISOString(), status: 'payment ' + b.payment, by }); } }
  save(); broadcast(); res.json(o);
});

// stats
admin.get('/stats', (req, res) => {
  const days = Math.min(365, Math.max(1, +req.query.days || 30)), since = nowIST(-days + 1).date, today = nowIST().date;
  const mine = db.orders.filter((o) => allowed(req, o.storeId));
  const inRange = mine.filter((o) => o.createdAt.slice(0, 10) >= since && o.status !== 'cancelled');
  const sum = (a) => a.reduce((s, o) => s + o.total, 0);
  const byStore = db.stores.filter((s) => allowed(req, s.id)).map((s) => {
    const os = inRange.filter((o) => o.storeId === s.id);
    return { storeId: s.id, name: s.name, orders: os.length, revenue: sum(os), open: mine.filter((o) => o.storeId === s.id && !['collected', 'cancelled'].includes(o.status)).length };
  }).sort((a, b) => b.revenue - a.revenue);
  const daily = {}; for (let i = days - 1; i >= 0; i--) daily[nowIST(-i).date] = { orders: 0, revenue: 0 };
  inRange.forEach((o) => { const d = daily[o.createdAt.slice(0, 10)]; if (d) { d.orders++; d.revenue += o.total; } });
  const top = {}; inRange.forEach((o) => o.lines.forEach((l) => { const t = top[l.name] = top[l.name] || { name: l.name, qty: 0, revenue: 0 }; t.qty += l.qty; t.revenue += l.amount; }));
  const todays = mine.filter((o) => o.createdAt.slice(0, 10) === today && o.status !== 'cancelled');
  res.json({
    days, totals: { orders: inRange.length, revenue: sum(inRange), avg: inRange.length ? Math.round(sum(inRange) / inRange.length) : 0, today: todays.length, todayRevenue: sum(todays), open: mine.filter((o) => !['collected', 'cancelled'].includes(o.status)).length, awaitingPayment: mine.filter((o) => o.payment === 'claimed' && o.status !== 'cancelled').length },
    byStore, daily: Object.entries(daily).map(([date, v]) => ({ date, ...v })), topItems: Object.values(top).sort((a, b) => b.qty - a.qty).slice(0, 8),
  });
});

// team (head office)
admin.get('/users', superOnly, (_q, res) => res.json(db.users.map(userOut)));
admin.post('/users', superOnly, (req, res) => {
  const b = req.body || {}, username = slugify(b.username), role = b.role === 'super' ? 'super' : 'store';
  if (db.users.some((u) => u.username === username)) return bad(res, 'That username is taken.');
  if (role === 'store' && !findStore(b.storeId)) return bad(res, 'Choose a store for this user.');
  const pw = String(b.password || '').length >= 8 ? b.password : crypto.randomBytes(6).toString('base64url');
  const u = { id: crypto.randomUUID(), username, name: str(b.name, 80) || username, role, storeId: role === 'store' ? b.storeId : null, active: true, ...hashPassword(pw), createdAt: new Date().toISOString() };
  db.users.push(u); save(); res.status(201).json({ user: userOut(u), password: pw });
});
admin.patch('/users/:id', superOnly, (req, res) => {
  const u = db.users.find((x) => x.id === req.params.id); if (!u) return bad(res, 'User not found', 404);
  const b = req.body || {}; let password;
  if ('name' in b) u.name = str(b.name, 80) || u.name;
  if ('active' in b) { if (u.id === req.user.id && !b.active) return bad(res, 'You cannot disable your own login.'); u.active = !!b.active; }
  if (b.resetPassword) { password = crypto.randomBytes(6).toString('base64url'); Object.assign(u, hashPassword(password)); }
  save(); res.json({ user: userOut(u), password });
});
admin.delete('/users/:id', superOnly, (req, res) => {
  if (req.params.id === req.user.id) return bad(res, 'You cannot delete your own login.');
  db.users = db.users.filter((u) => u.id !== req.params.id); save(); res.json({ ok: true });
});

// enquiries (head office)
admin.get('/messages', superOnly, (_q, res) => res.json([...db.messages].reverse().map((m) => ({ ...m, data: { ...m.data, website: undefined } }))));
admin.patch('/messages/:id', superOnly, (req, res) => { const m = db.messages.find((x) => x.id === req.params.id); if (!m) return bad(res, 'Not found', 404); m.read = !!(req.body && req.body.read); save(); res.json(m); });
admin.delete('/messages/:id', superOnly, (req, res) => { db.messages = db.messages.filter((x) => x.id !== req.params.id); save(); res.json({ ok: true }); });

app.use('/api/admin', admin);
app.use('/api', (_q, res) => bad(res, 'Not found', 404));
app.use((err, _q, res, _n) => { if (res.headersSent) return; const code = err && err.status >= 400 && err.status < 500 ? err.status : 500; res.status(code).json({ error: code === 500 ? 'Something went wrong' : 'Invalid request' }); });

// ---------- serve the built React app in production
const dist = path.join(here, '..', 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (_q, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => console.log(`Das Khaman API on http://localhost:${PORT}`));
