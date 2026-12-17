// Builds the first database from the old site's data (stores, Zomato details, per-branch menus).
// Run `npm run seed` to wipe and rebuild (this resets orders and passwords).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DK_DATA_DIR || path.join(here, 'data');
export const DB_FILE = path.join(DATA_DIR, 'db.json');
const src = JSON.parse(fs.readFileSync(path.join(here, 'stores.seed.json'), 'utf8'));

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const pad = (n) => String(n).padStart(2, '0');

// "8:30am – 9pm" -> ['08:30', '21:00']
function parseTiming(t) {
  const m = String(t || '').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[–-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (!m) return null;
  const conv = (h, mi, ap) => { h = +h % 12; if (/pm/i.test(ap)) h += 12; return pad(h) + ':' + pad(mi || 0); };
  return [conv(m[1], m[2], m[3]), conv(m[4], m[5], m[6])];
}

// ---- menu (same items, descriptions and prices as the old site's menus.js)
const FR = 'Fresh Varieties', HT = 'Hot Varieties', SM = 'Samosa & Rolls', DR = 'Drinks';
const IMG = { sada: 'menu-sada-khaman', mari: 'menu-mariwala-khaman', curd: 'menu-dahiwala-khaman', tam: 'menu-tam-tam-khaman', green: 'menu-greenfry-khaman', dtam: 'menu-dahi-tam-tam-khaman', sand: 'menu-sandwich-dhokla', sev: 'menu-sev-khamni', jsev: 'menu-sev-khamni', patra: 'hero-patra', idada: 'hero-idada', ful: 'menu-fulwadi', buff: 'menu-buffwada', toast: 'menu-toast-khaman', nood: 'menu-chinese-samosa', jnood: 'menu-chinese-samosa', navtad: 'hero-samosa' };
const C = {
  sada: ['sada-khaman', 'Sada Khaman', FR, '#f6b823', 'The original. Soft, spongy steamed khaman finished with mustard seeds and fresh coriander.'],
  mari: ['mariwala-khaman', 'Mariwala Khaman', FR, '#e8a21c', 'Our classic khaman with a bold black-pepper kick.'],
  nylon: ['nylon-khaman', 'Nylon Khaman', FR, '#ffcf4d', 'Extra-soft, light khaman.'],
  khand: ['khandvi', 'Khandvi', FR, '#e8a21c', 'Soft rolled khandvi (Dahiwadi style).'],
  sand: ['sandwich-dhokla', 'Sandwich Dhokla', FR, '#2a6e3e', 'Layers of soft dhokla with a chutney filling.'],
  idada: ['idada', 'Idada', FR, '#d8541f', 'Idada, the white dhokla.'],
  sev: ['sev-khamni', 'Sev Khamni', FR, '#e8a21c', 'Crumbled, seasoned khaman finished with crisp sev. Made with garlic and ginger.'],
  jsev: ['jain-sev-khamni', 'Jain Sev Khamni', FR, '#e8a21c', 'Sev Khamni made without garlic and ginger.'],
  ful: ['fulwadi', 'Fulwadi', FR, '#2a6e3e', 'Crisp, soft-centred fulwadi.'],
  curd: ['dahiwala-khaman', 'Dahiwala Khaman', HT, '#ffcf4d', 'Khaman served with cool, creamy curd.'],
  tam: ['tam-tam-khaman', 'Tam Tam Khaman', HT, '#f6b823', 'Hot and spicy khaman with plenty of punch.'],
  dtam: ['dahi-tam-tam-khaman', 'Dahi Tam Tam Khaman', HT, '#ffcf4d', 'Our spicy Tam Tam khaman topped with curd.'],
  green: ['greenfry-khaman', 'Green Fry Khaman', HT, '#e8a21c', 'Khaman tossed with a green, herby masala.'],
  toast: ['toast-khaman', 'Toast Khaman', HT, '#a60f27', 'Khaman, toasted and served hot.'],
  bgtam: ['butter-garlic-tam-tam-khaman', 'Butter Garlic Tam Tam Khaman', HT, '#d8541f', 'Tam Tam khaman finished with butter and garlic.'],
  patra: ['patra', 'Patra', HT, '#3d8b52', 'Hot, spiced colocasia-leaf rolls.'],
  buff: ['buffwada', 'Farali Buffwada', HT, '#e8a21c', 'Farali buffwada, best eaten fast and hot.'],
  locho: ['surti-locho', 'Surti Locho', HT, '#d8541f', 'The Surti street-food favourite.'],
  bloch: ['butter-locho', 'Butter Locho', HT, '#d8541f', 'Surti Locho finished with butter.'],
  live: ['hot-live-dhokla', 'Hot Live Dhokla', HT, '#2a6e3e', 'Dhokla served hot, fresh from the steamer.'],
  rasa: ['rasa-khaman', 'Rasa Khaman', HT, '#c8553a', 'Khaman in a spicy, garlicky rasa.'],
  nav: ['navtad-samosa', 'Navtad Samosa', SM, '#c8553a', 'Crisp Navtad samosa. Priced per dozen.'],
  nood: ['chinese-samosa', 'Hot & Spicy Noodles Samosa', SM, '#c8553a', 'Samosa filled with hot and spicy noodles. Priced per dozen.'],
  jnood: ['jain-noodles-samosa', 'Jain Hot & Spicy Noodles Samosa', SM, '#c8553a', 'Noodles samosa made Jain style. Priced per dozen.'],
  cock: ['cocktail-samosa', 'Cocktail Samosa', SM, '#c8553a', 'Bite-sized cocktail samosa. Priced per dozen.'],
  kela: ['kela-vatana-samosa', 'Kela Vatana Samosa', SM, '#c8553a', 'Samosa with a banana and green-pea filling. Priced per dozen.'],
  corn: ['corn-samosa', 'Corn Samosa', SM, '#c8553a', 'Corn samosa. Priced per dozen.'],
  roll: ['cheese-corn-roll', 'Cheese Corn Roll', SM, '#c8553a', 'Cheese and corn roll. Priced per piece.'],
  chaas: ['masala-chaas', 'Masala Chaas', DR, '#2a6e3e', 'Spiced buttermilk, 200 ml glass.'],
};
// [key, price, kind]  kind: k per kg, d per dozen, p per piece, g 200 ml glass
const STD = [['sada', 250], ['mari', 280], ['nylon', 250], ['khand', 280], ['sand', 260], ['idada', 260], ['sev', 320], ['jsev', 320], ['ful', 320],
  ['curd', 280], ['tam', 320], ['dtam', 320], ['green', 320], ['toast', 320], ['bgtam', 340], ['patra', 320], ['buff', 340], ['locho', 300], ['bloch', 320], ['live', 260],
  ['nav', 78, 'd'], ['cock', 114, 'd'], ['nood', 90, 'd'], ['jnood', 90, 'd'], ['roll', 15, 'p']];
const BOARD = (sada) => [['sada', sada], ['mari', 280], ['nylon', 240], ['khand', 280], ['sand', 280], ['idada', 280], ['sev', 320], ['jsev', 320], ['ful', 320],
  ['curd', 300], ['tam', 320], ['dtam', 320], ['green', 320], ['toast', 340], ['rasa', 300], ['locho', 320], ['bloch', 400], ['patra', 300], ['buff', 340],
  ['nav', 78, 'd'], ['nood', 90, 'd'], ['corn', 96, 'd'], ['chaas', 20, 'g']];
const ASTODIA = [['sada', 280], ['mari', 300], ['nylon', 260], ['khand', 300], ['sand', 290], ['idada', 280], ['sev', 340], ['jsev', 340], ['ful', 340],
  ['curd', 320], ['tam', 340], ['dtam', 340], ['green', 340], ['toast', 340], ['patra', 340], ['buff', 360], ['locho', 300], ['bloch', 340], ['live', 290],
  ['nood', 96, 'd'], ['jnood', 96, 'd'], ['kela', 102, 'd'], ['nav', 84, 'd'], ['roll', 15, 'p']];
const MENU = { astodia: ASTODIA, navrangpura: BOARD(260), paldi: BOARD(260), 'mani-nagar': BOARD(240), sola: BOARD(240) };
const SIGN = { sada: 1, tam: 1, sev: 1, sand: 1 };

const EXTRA_STORES = [
  ['astodia', 'Astodia', 'Danapith Road', 'Shop 633, Vishwas City 1, Danapith Road, Astodia, Ahmedabad', ['08:00', '19:30']],
  ['thaltej', 'Thaltej', 'Shilaj Circle', 'Shop 5, Ground Floor, Avaneesh Heights, Near Shilaj Circle, Thaltej, Ahmedabad', ['08:00', '20:30']],
  ['mani-nagar', 'Mani Nagar', 'Jawahar Chowk', '9, Shivani Avenue, Jawahar Chowk, Mani Nagar, Ahmedabad', ['08:00', '21:00']],
];

function weeklyHours(open, close, override) {
  const h = {};
  DAYS.forEach((d, i) => { h[d] = { closed: false, open, close: override && override[i] ? override[i] : close }; });
  return h;
}

export function buildSeed() {
  const stores = [];
  const gm = (n, a) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Das Khaman ' + n + ', ' + a);
  const all = src.stores.map((s) => ({ ...s }));
  EXTRA_STORES.forEach(([id, name, area, address, hours]) => {
    if (!all.some((s) => s.id === id)) all.push({ id, name, area, address, phone: '', city: 'Ahmedabad', dir: gm(name, address), hours });
  });
  all.forEach((s) => {
    const z = src.zom[s.id] || {};
    const t = parseTiming(z.hours && z.hours[0] && z.hours[0].timing) || s.hours || ['09:00', '21:00'];
    const over = s.hours && s.hours[2] ? s.hours[2] : null;
    const phone = s.phone || (z.phone && z.phone[0] ? String(z.phone[z.phone.length - 1]).replace(/^\+91/, '') : '');
    stores.push({
      id: s.id, name: s.name, area: s.area, address: s.address, phone, city: s.city, dir: s.dir,
      lat: z.lat || null, lng: z.lng || null, image: z.img ? '/' + z.img : '', rating: z.rating || '',
      hours: weeklyHours(t[0], t[1], over), closedDates: [], notice: '',
      acceptingOrders: true, leadMinutes: 30, slotMinutes: 15, upi: '', active: true, gstPct: 5,
      addons: [
        { id: 'chutney', name: 'Extra green chutney', price: 10, active: true },
        { id: 'curd', name: 'Extra curd', price: 15, active: true },
        { id: 'sev', name: 'Extra sev', price: 10, active: true },
        { id: 'chilli', name: 'Fried green chilli', price: 10, active: true },
      ],
    });
  });

  const items = [];
  const SZ_KIND = { k: 'k', d: 'd', p: 'p', g: 'g' };
  stores.forEach((st) => {
    (MENU[st.id] || STD).forEach((r, n) => {
      const c = C[r[0]], kind = SZ_KIND[r[2] || 'k'];
      const base = kind === 'k' ? r[1] / 4 : kind === 'd' ? r[1] / 2 : kind === 'p' ? r[1] * 5 : r[1];
      items.push({
        id: st.id + '__' + c[0], storeId: st.id, slug: c[0], name: c[1], cat: c[2],
        image: IMG[r[0]] ? '/assets/img/' + IMG[r[0]] + '.webp' : '', blob: c[3], desc: c[4],
        kind, price: Math.round(base), badge: SIGN[r[0]] ? 'Signature' : '', available: true, sort: n,
      });
    });
  });

  // First-run logins. Random passwords, written once to server/data/credentials.local.txt (never committed).
  const users = [];
  const creds = [];
  const mk = (username, name, role, storeId) => {
    const pw = crypto.randomBytes(6).toString('base64url');
    users.push({ id: crypto.randomUUID(), username, name, role, storeId: storeId || null, active: true, ...hashPassword(pw), createdAt: new Date().toISOString() });
    creds.push(`${role === 'super' ? 'SUPER ADMIN ' : 'STORE ADMIN '} ${username}  /  ${pw}`);
  };
  mk('admin', 'Head office admin', 'super', null);
  stores.forEach((s) => mk(s.id, s.name + ' manager', 'store', s.id));

  return { db: { version: 1, stores, items, users, orders: [], messages: [], counters: { order: 1000 } }, creds };
}

export function writeSeed() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const { db, creds } = buildSeed();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 1));
  fs.writeFileSync(path.join(DATA_DIR, 'credentials.local.txt'),
    'First-run logins for the admin area (/admin). Change them from Admin > Team, then delete this file.\n\n' + creds.join('\n') + '\n');
  return db;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (fs.existsSync(DB_FILE) && !process.argv.includes('--reset')) {
    console.log('Database already exists. Use `npm run seed` (which passes --reset) to wipe and rebuild it.');
  } else {
    writeSeed();
    console.log('Database created. Logins are in server/data/credentials.local.txt');
  }
}
