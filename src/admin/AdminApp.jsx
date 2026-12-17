import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Route, Routes, Link, useLocation, useNavigate } from 'react-router-dom';
import { adminApi, api, getToken, setToken } from '../lib/api.js';
import Dashboard from './Dashboard.jsx';
import Orders from './Orders.jsx';
import MenuAdmin from './MenuAdmin.jsx';
import Settings from './Settings.jsx';
import { StoresAdmin, TeamAdmin, Messages } from './SuperPages.jsx';
import { AI, ConfirmHost } from './ui.jsx';
import { Button, IconButton, Menu, MenuItem, NavBar, NavTab, Select, Spinner, TextField, Ripple, Divider } from '../components/m3/index.jsx';
import './admin.css';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

function Login({ onDone }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api.post('/api/admin/login', { username: u, password: p }); setToken(r.token); onDone(r.user); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="ad-login ad"><form className="m3-card ad-loginbox" onSubmit={submit}>
      <img src="/assets/img/logo.webp" alt="Das Khaman" width="120" />
      <h1 className="t-headline-m">Store admin</h1><p className="ad-muted">Sign in to manage orders, menu and opening hours.</p>
      <TextField label="Username" name="username" autoComplete="username" value={u} onChange={setU} required />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" value={p} onChange={setP} required />
      {err && <p className="ad-err" role="alert">{err}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      <Button variant="text" to="/">Back to website</Button>
    </form></div>
  );
}

function Account() {
  const [f, setF] = useState({ current: '', next: '', again: '' }), [msg, setMsg] = useState(null);
  const { user } = useAdmin();
  const save = async (e) => {
    e.preventDefault();
    if (f.next !== f.again) return setMsg({ bad: true, t: 'The two new passwords do not match.' });
    try { await adminApi.post('/password', { current: f.current, next: f.next }); setMsg({ t: 'Password changed.' }); setF({ current: '', next: '', again: '' }); }
    catch (x) { setMsg({ bad: true, t: x.message }); }
  };
  return (
    <div className="ad-page"><h1>My account</h1>
      <form className="ad-card ad-narrow" onSubmit={save}>
        <p className="ad-muted">Signed in as <b>{user.name}</b> ({user.username}) · {user.role === 'super' ? 'Head office' : 'Store manager'}</p>
        <TextField label="Current password" type="password" autoComplete="current-password" value={f.current} onChange={(v) => setF({ ...f, current: v })} required />
        <TextField label="New password (8+ characters)" type="password" autoComplete="new-password" minLength={8} value={f.next} onChange={(v) => setF({ ...f, next: v })} required />
        <TextField label="Repeat new password" type="password" autoComplete="new-password" value={f.again} onChange={(v) => setF({ ...f, again: v })} required />
        {msg && <p className={msg.bad ? 'ad-err' : 'ad-ok'} role="status">{msg.t}</p>}
        <div className="ad-btns"><Button type="submit">Change password</Button></div>
      </form></div>
  );
}

const beep = () => {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.25, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.5);
    o.start(); o.stop(a.currentTime + 0.55);
  } catch { /* audio blocked */ }
};

function Shell({ user, onSignOut }) {
  const [stores, setStores] = useState([]);
  const [storeId, setStoreIdRaw] = useState(() => (user.role === 'store' ? user.storeId : sessionStorage.getItem('dk_admin_store') || ''));
  const [newCount, setNewCount] = useState(0), [sound, setSound] = useState(() => localStorage.getItem('dk_sound') !== '0');
  const [toast, setToastMsg] = useState(''), [um, setUm] = useState(false), [more, setMore] = useState(false);
  const tt = useRef(), lastNew = useRef(null);
  const { pathname } = useLocation(); const nav = useNavigate();
  const showToast = useCallback((m) => { setToastMsg(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToastMsg(''), 2600); }, []);
  const refreshStores = useCallback(() => adminApi.get('/stores').then((s) => { setStores(s); setStoreIdRaw((cur) => (cur && s.some((x) => x.id === cur) ? cur : user.role === 'store' ? user.storeId : s[0] ? s[0].id : '')); }).catch(() => {}), [user]);
  useEffect(() => { refreshStores(); }, [refreshStores]);
  const setStoreId = (id) => { setStoreIdRaw(id); sessionStorage.setItem('dk_admin_store', id); };
  useEffect(() => { window.scrollTo(0, 0); setUm(false); setMore(false); }, [pathname]);
  // poll for new orders so a ringing counter never misses one
  useEffect(() => {
    const f = () => adminApi.get('/orders?limit=1&status=new').then((r) => {
      if (lastNew.current != null && r.newCount > lastNew.current) { showToast('New order received'); if (sound) beep(); }
      lastNew.current = r.newCount; setNewCount(r.newCount);
    }).catch(() => {});
    f(); const t = setInterval(f, 10000); return () => clearInterval(t);
  }, [sound, showToast]);
  const store = stores.find((s) => s.id === storeId) || null;
  const v = { user, stores, store, storeId, setStoreId, refreshStores, newCount, showToast, sound, setSound: (x) => { setSound(x); localStorage.setItem('dk_sound', x ? '1' : '0'); } };
  const sup = user.role === 'super';
  const MAIN = [['/admin', 'Dashboard', AI.dash], ['/admin/orders', 'Orders', AI.orders, newCount], ['/admin/menu', 'Menu & stock', AI.menu], ['/admin/settings', 'Settings & hours', AI.settings]];
  const HEAD = sup ? [['/admin/stores', 'All stores', AI.store], ['/admin/team', 'Team & logins', AI.team], ['/admin/messages', 'Enquiries', AI.mail]] : [];
  const ACC = [['/admin/account', 'My account', AI.user]];
  const on = (to) => (to === '/admin' ? pathname === '/admin' || pathname === '/admin/' : pathname.startsWith(to));
  const rail = (to, label, ic, badge) => <NavLink key={to} to={to} end={to === '/admin'} className={'ad-rail-i' + (on(to) ? ' on' : '')} aria-current={on(to) ? 'page' : undefined}><Ripple /><span className="ad-rail-ic">{ic}{badge > 0 && <b className="ad-badge">{badge}</b>}</span><span className="ad-rail-t">{label}</span></NavLink>;
  const moreActive = [...HEAD, ...ACC].some(([to]) => on(to));
  return (
    <Ctx.Provider value={v}>
      <ConfirmHost>
      <div className="ad">
        <header className="ad-top">
          <Link to="/admin" className="ad-brand"><img src="/assets/img/logo.webp" alt="" width="54" /><span>Das Khaman <small>{sup ? 'Head office' : 'Store admin'}</small></span></Link>
          {(sup || stores.length > 1) ? (
            <Select className="ad-store" label="Store" aria-label="Store" value={storeId} onChange={setStoreId} options={stores.map((s) => ({ value: s.id, label: s.name + (s.active === false ? ' (archived)' : '') }))} />
          ) : store && <span className="ad-store ad-storename">{store.name}</span>}
          <div className="ad-topr">
            <IconButton label={sound ? 'Sound on: beep for new orders. Turn off' : 'Sound off. Turn on'} aria-pressed={sound} title="Beep when a new order arrives" onClick={() => v.setSound(!sound)}>{sound ? AI.bell : AI.bellOff}</IconButton>
            <div className="ad-menuwrap">
              <IconButton id="ad-user-btn" label="Account menu" aria-haspopup="menu" aria-expanded={um} onClick={() => setUm((x) => !x)}>{AI.user}</IconButton>
              <Menu anchor="ad-user-btn" open={um} positioning="popover" menu-corner="start-end" anchor-corner="end-end" onClosed={() => setUm(false)}>
                <MenuItem onClick={() => window.open('/', '_blank', 'noopener')}><div slot="headline">View site</div><span slot="end">{AI.ext}</span></MenuItem>
                <MenuItem onClick={() => nav('/admin/account')}><div slot="headline">My account</div></MenuItem>
                <Divider />
                <MenuItem onClick={onSignOut}><div slot="headline">Sign out</div><span slot="end">{AI.out}</span></MenuItem>
              </Menu>
            </div>
          </div>
        </header>
        <div className="ad-body">
          <nav className="ad-rail" aria-label="Admin">
            {MAIN.map((m) => rail(...m))}
            {sup && <><p className="ad-navh">Head office</p>{HEAD.map((m) => rail(...m))}</>}
            <p className="ad-navh">Account</p>{ACC.map((m) => rail(...m))}
          </nav>
          <main className="ad-main">
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="menu" element={<MenuAdmin />} />
              <Route path="settings" element={<Settings />} />
              <Route path="stores" element={sup ? <StoresAdmin /> : <Navigate to="/admin" replace />} />
              <Route path="team" element={sup ? <TeamAdmin /> : <Navigate to="/admin" replace />} />
              <Route path="messages" element={sup ? <Messages /> : <Navigate to="/admin" replace />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </main>
        </div>
        <div className="ad-bnav-wrap">
          <NavBar className="ad-bnav" aria-label="Admin sections">
            {MAIN.map(([to, label, ic, badge]) => <NavTab key={to} label={label.replace(' & stock', '').replace(' & hours', '')} active={on(to)} showBadge={badge > 0} badgeValue={String(badge || '')} aria-label={label} onClick={() => nav(to)}><span slot="inactive-icon">{ic}</span><span slot="active-icon">{ic}</span></NavTab>)}
            <NavTab id="ad-more-tab" label="More" active={moreActive} aria-label="More" onClick={() => setMore((x) => !x)}><span slot="inactive-icon">{AI.more}</span><span slot="active-icon">{AI.more}</span></NavTab>
          </NavBar>
          <Menu anchor="ad-more-tab" open={more} positioning="fixed" menu-corner="end-end" anchor-corner="start-end" onClosed={() => setMore(false)}>
            {[...HEAD, ...ACC].map(([to, label, ic]) => <MenuItem key={to} onClick={() => nav(to)}><span slot="start">{ic}</span><div slot="headline">{label}</div></MenuItem>)}
            <Divider /><MenuItem onClick={() => window.open('/', '_blank', 'noopener')}><span slot="start">{AI.ext}</span><div slot="headline">View site</div></MenuItem>
            <MenuItem onClick={onSignOut}><span slot="start">{AI.out}</span><div slot="headline">Sign out</div></MenuItem>
          </Menu>
        </div>
        <div className={'m3-snack' + (toast ? ' on' : '')} role="status" aria-live="polite">{toast}</div>
      </div>
      </ConfirmHost>
    </Ctx.Provider>
  );
}

export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    document.body.className = 'adm-body';
    if (!getToken()) { setUser(null); return undefined; }
    adminApi.get('/me').then((r) => setUser(r.user)).catch(() => setUser(null));
    const out = () => setUser(null); window.addEventListener('dk:signout', out);
    return () => window.removeEventListener('dk:signout', out);
  }, []);
  if (user === undefined) return <div className="ad-login ad"><Spinner aria-label="Loading" /></div>;
  if (!user) return <Login onDone={setUser} />;
  return <Shell user={user} onSignOut={() => { setToken(''); setUser(null); }} />;
}
