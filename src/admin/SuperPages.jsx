import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { AI, Dlg, useConfirm } from './ui.jsx';
import { Button, Select, SwitchField, TextField, Spinner } from '../components/m3/index.jsx';

function Secret({ title, rows, onClose }) {
  return (
    <Dlg title={title} onClose={onClose} actions={<><Button variant="outlined" onClick={() => navigator.clipboard && navigator.clipboard.writeText(rows.map(([k, v]) => k + ': ' + v).join('\n'))}>Copy</Button><Button onClick={onClose}>Done</Button></>}>
      <p className="ad-muted">Copy this now. It is shown only once and cannot be looked up later.</p>
      <dl className="ad-secret">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><code>{v}</code></dd></div>)}</dl>
    </Dlg>
  );
}

export function StoresAdmin() {
  const { stores, refreshStores, setStoreId, showToast } = useAdmin();
  const nav = useNavigate(); const confirm = useConfirm();
  const [name, setName] = useState(''), [from, setFrom] = useState(''), [secret, setSecret] = useState(null), [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const r = await adminApi.post('/stores', { name, copyMenuFrom: from || undefined }); await refreshStores(); setStoreId(r.store.id); setSecret({ title: 'Store created: ' + r.store.name, rows: [['Username', r.login.username], ['Password', r.login.password]] }); setName(''); setFrom(''); }
    catch (x) { showToast(x.message); } finally { setBusy(false); }
  };
  const remove = async (s) => {
    if (!(await confirm({ title: 'Remove ' + s.name + '?', text: 'If it has orders it will be archived (hidden from customers, history kept); otherwise it is deleted with its menu and logins.', confirmLabel: 'Remove', danger: true }))) return;
    try { const r = await adminApi.del('/stores/' + s.id); showToast(r.archived ? s.name + ' archived' : s.name + ' deleted'); refreshStores(); } catch (x) { showToast(x.message); }
  };
  const toggle = async (s) => { try { await adminApi.patch('/stores/' + s.id, { acceptingOrders: !s.acceptingOrders }); refreshStores(); } catch (x) { showToast(x.message); } };
  return (
    <div className="ad-page"><h1>All stores</h1>
      <form className="ad-card ad-addstore" onSubmit={add}><h2>Add a store</h2>
        <div className="ad-filters"><TextField className="grow" label="Store name" required placeholder="e.g. Vastrapur" value={name} onChange={setName} />
          <Select label="Start menu from" value={from} onChange={setFrom} options={[{ value: '', label: 'Empty menu' }, ...stores.map((s) => ({ value: s.id, label: s.name }))]} />
          <Button type="submit" disabled={busy}>Create store</Button></div>
        <p className="ad-hint">A login for the store manager is created automatically. Then open Store settings to add its address, hours and UPI ID.</p></form>
      <div className="ad-card"><div className="ad-tablewrap"><table className="ad-table"><thead><tr><th>Store</th><th>Status</th><th className="r">Items</th><th className="r">Sold out</th><th>Online orders</th><th /></tr></thead>
        <tbody>{stores.map((s) => (
          <tr key={s.id} className={s.active === false ? 'faded' : ''}><td><b>{s.name}</b><br /><small className="ad-muted">{s.area}</small></td>
            <td>{s.active === false ? 'Archived' : s.openNow ? <span className="ad-dot ok">Open now</span> : <span className="ad-dot">Closed</span>}</td>
            <td className="r">{s.itemCount}</td><td className="r">{s.soldOut || '–'}</td>
            <td><SwitchField label={'Online orders for ' + s.name} className="ad-swsm" selected={!!s.acceptingOrders} disabled={s.active === false} onChange={() => toggle(s)} /></td>
            <td className="r"><div className="ad-btns end"><Button variant="text" onClick={() => { setStoreId(s.id); nav('/admin/menu'); }}>Menu</Button><Button variant="text" onClick={() => { setStoreId(s.id); nav('/admin/settings'); }}>Hours & settings</Button><Button variant="text" className="ad-danger" onClick={() => remove(s)}>Remove</Button></div></td></tr>))}</tbody></table></div></div>
      {secret && <Secret title={secret.title} rows={secret.rows} onClose={() => setSecret(null)} />}
    </div>
  );
}

export function TeamAdmin() {
  const { stores, user, showToast } = useAdmin(); const confirm = useConfirm();
  const [users, setUsers] = useState([]), [f, setF] = useState({ username: '', name: '', role: 'store', storeId: '' }), [secret, setSecret] = useState(null);
  const load = () => adminApi.get('/users').then(setUsers).catch((e) => showToast(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async (e) => {
    e.preventDefault();
    try { const r = await adminApi.post('/users', f); setSecret({ title: 'Login created', rows: [['Username', r.user.username], ['Password', r.password]] }); setF({ username: '', name: '', role: 'store', storeId: '' }); load(); }
    catch (x) { showToast(x.message); }
  };
  const reset = async (u) => { if (!(await confirm({ title: 'Reset password?', text: 'Reset the password for ' + u.username + '?', confirmLabel: 'Reset' }))) return; try { const r = await adminApi.patch('/users/' + u.id, { resetPassword: true }); setSecret({ title: 'New password for ' + u.username, rows: [['Username', u.username], ['Password', r.password]] }); } catch (x) { showToast(x.message); } };
  const toggle = async (u) => { try { await adminApi.patch('/users/' + u.id, { active: !u.active }); load(); } catch (x) { showToast(x.message); } };
  const del = async (u) => { if (!(await confirm({ title: 'Delete login?', text: 'Delete the login ' + u.username + '?', confirmLabel: 'Delete', danger: true }))) return; try { await adminApi.del('/users/' + u.id); load(); } catch (x) { showToast(x.message); } };
  const storeName = (id) => (stores.find((s) => s.id === id) || {}).name || id;
  return (
    <div className="ad-page"><h1>Team & logins</h1>
      <p className="ad-muted">Each store manager only sees and edits their own store's orders, menu and hours. Head office logins see everything.</p>
      <form className="ad-card" onSubmit={add}><h2>Add a login</h2>
        <div className="ad-filters">
          <TextField label="Username" required value={f.username} onChange={(v) => setF({ ...f, username: v })} />
          <TextField label="Name" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
          <Select label="Access" value={f.role} onChange={(v) => setF({ ...f, role: v })} options={[{ value: 'store', label: 'Single store' }, { value: 'super', label: 'Head office (all stores)' }]} />
          {f.role === 'store' && <Select label="Store" required value={f.storeId} onChange={(v) => setF({ ...f, storeId: v })} options={[{ value: '', label: 'Choose…' }, ...stores.map((s) => ({ value: s.id, label: s.name }))]} />}
          <Button type="submit">Create login</Button></div></form>
      <div className="ad-card"><div className="ad-tablewrap"><table className="ad-table"><thead><tr><th>Name</th><th>Username</th><th>Access</th><th>Status</th><th /></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id} className={u.active ? '' : 'faded'}><td>{u.name}</td><td><code>{u.username}</code></td><td>{u.role === 'super' ? 'Head office' : storeName(u.storeId)}</td><td>{u.active ? 'Active' : 'Disabled'}</td>
            <td className="r"><div className="ad-btns end"><Button variant="text" onClick={() => reset(u)}>Reset password</Button>
              {u.id !== user.id && <><Button variant="text" onClick={() => toggle(u)}>{u.active ? 'Disable' : 'Enable'}</Button><Button variant="text" className="ad-danger" onClick={() => del(u)}>Delete</Button></>}</div></td></tr>))}</tbody></table></div></div>
      {secret && <Secret title={secret.title} rows={secret.rows} onClose={() => setSecret(null)} />}
    </div>
  );
}

export function Messages() {
  const { showToast } = useAdmin(); const confirm = useConfirm();
  const [list, setList] = useState(null);
  const load = () => adminApi.get('/messages').then(setList).catch((e) => showToast(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const mark = async (m) => { await adminApi.patch('/messages/' + m.id, { read: !m.read }); load(); };
  const del = async (m) => { if (!(await confirm({ title: 'Delete message?', text: 'Delete this message?', confirmLabel: 'Delete', danger: true }))) return; await adminApi.del('/messages/' + m.id); load(); };
  const L = { first: 'First name', last: 'Last name', name: 'Name', email: 'Email', phone: 'Phone', message: 'Message', eventType: 'Event type', eventDate: 'Event date', guests: 'Guests', venue: 'Venue' };
  return (
    <div className="ad-page"><h1>Enquiries</h1><p className="ad-muted">Messages from the Contact form and Live Counter event enquiries.</p>
      {!list ? <div className="ad-loading"><Spinner aria-label="Loading" /></div> : !list.length ? <div className="ad-card ad-empty"><p>No enquiries yet.</p></div> : list.map((m) => (
        <article key={m.id} className={'ad-card ad-msg' + (m.read ? ' read' : '')}>
          <div className="ad-row"><h2>{m.kind === 'event' ? 'Event enquiry' : 'Contact message'} {!m.read && <span className="ad-pill new">New</span>}</h2><small className="ad-muted">{m.mail === 'sent' ? 'Emailed · ' : m.mail === 'failed' ? 'Email failed · ' : m.mail === 'not-configured' ? 'Email not set up · ' : ''}{new Date(m.createdAt).toLocaleString('en-IN')}</small></div>
          <dl className="ad-kv">{Object.entries(m.data).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{L[k] || k}</dt><dd>{String(v)}</dd></div>)}</dl>
          <div className="ad-btns"><Button variant="tonal" onClick={() => mark(m)}>{m.read ? 'Mark unread' : 'Mark as read'}</Button><Button variant="text" className="ad-danger" onClick={() => del(m)}>Delete</Button></div></article>))}
    </div>
  );
}
