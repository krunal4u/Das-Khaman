import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminApi, rs } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { AI, Dlg, useConfirm } from './ui.jsx';
import { Button, ChipFilter, ElevatedCard, Spinner, TabBar, TextField, Select, Ripple } from '../components/m3/index.jsx';

// Order lifecycle: one obvious primary action per state.
const NEXT = { new: ['accepted', 'Accept order'], accepted: ['preparing', 'Start preparing'], preparing: ['ready', 'Mark ready'], ready: ['collected', 'Mark collected'] };
const LABEL = { new: 'New', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', collected: 'Collected', cancelled: 'Cancelled' };
const PAY = { awaiting: 'Awaiting payment', claimed: 'Customer says paid', paid: 'Paid', rejected: 'Payment rejected' };
const COLS = [['new', 'New', ['new']], ['kitchen', 'In the kitchen', ['accepted', 'preparing']], ['ready', 'Ready for pickup', ['ready']]];
const IST = { timeZone: 'Asia/Kolkata' };
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, ...IST });
const clock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, ...IST });
const istDate = (offset = 0) => new Intl.DateTimeFormat('en-CA', { ...IST, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 864e5));
const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; };
function useMQ(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const l = window.matchMedia(q), f = () => setM(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f); }, [q]);
  return m;
}

// Primary + payment + cancel actions, shared by the card and the detail sheet
function Actions({ o, onChange, busy, onDone }) {
  const confirm = useConfirm();
  const next = NEXT[o.status];
  const live = !['collected', 'cancelled'].includes(o.status);
  const cancel = async () => { if (await confirm({ title: 'Cancel order ' + o.ref + '?', text: 'The customer will see the order as cancelled.', confirmLabel: 'Cancel order', cancelLabel: 'Keep order', danger: true })) { await onChange(o, { status: 'cancelled' }); onDone && onDone(); } };
  return (
    <div className="ad-oacts">
      {next && <Button className="ad-go" variant="filled" disabled={busy} onClick={() => onChange(o, { status: next[0] })}>{next[1]}</Button>}
      {live && (o.payment === 'claimed' || o.payment === 'awaiting') && <Button variant="tonal" disabled={busy} onClick={() => onChange(o, { payment: 'paid' })}>Confirm payment</Button>}
      {live && o.payment === 'claimed' && <Button variant="outlined" disabled={busy} onClick={() => onChange(o, { payment: 'rejected' })}>Not received</Button>}
      {live && <Button variant="text" className="ad-danger" disabled={busy} onClick={cancel}>Cancel order</Button>}
    </div>
  );
}

function OrderCard({ o, onChange, busy, showStore, fresh, onOpen }) {
  const shown = o.lines.slice(0, 4), more = o.lines.length - shown.length;
  return (
    <ElevatedCard className={'ad-oc st-' + o.status + (fresh ? ' fresh' : '')} aria-label={'Order ' + o.ref}>
      <div className="ad-oc-in">
        <div className="ad-oc-top">
          <div><b className="ad-ref">{o.ref}</b><small className="ad-muted"> {clock(o.createdAt)} · {ago(o.createdAt)}</small></div>
          <span className={'ad-pill ' + o.status}>{LABEL[o.status]}</span>
        </div>
        <p className="ad-pickup">{AI.clock}<span>Pickup <b>{o.pickup.label}</b></span></p>
        <div className="ad-oc-cust"><b>{o.customer.name}</b>{showStore && <small className="ad-muted"> · {o.storeName}</small>}
          <a className="ad-tel" href={'tel:' + o.customer.phone} aria-label={'Call ' + o.customer.name}>{AI.phone}<span>{o.customer.phone}</span></a></div>
        <ul className="ad-oc-items">{shown.map((l, i) => <li key={i}><b>{l.qty} ×</b> <span>{l.name}<small>{' ' + l.size}{l.addons.length ? ' + ' + l.addons.join(', ') : ''}</small></span>{l.note ? <em>“{l.note}”</em> : null}</li>)}{more > 0 && <li className="ad-muted">+ {more} more item{more > 1 ? 's' : ''}</li>}</ul>
        {o.note && <p className="ad-oc-note">{AI.note}<span>{o.note}</span></p>}
        <div className="ad-oc-foot"><span className={'ad-pill pay-' + o.payment}>{PAY[o.payment]}</span><b className="ad-otot">{rs(o.total)}</b></div>
        <Actions o={o} onChange={onChange} busy={busy} />
        <Button className="ad-oc-more" variant="text" onClick={() => onOpen(o)}>Details and history</Button>
      </div>
    </ElevatedCard>
  );
}

// Order detail: side sheet on desktop, bottom sheet on phones (md-dialog, scroll lock always released)
function Detail({ o, onChange, busy, onClose, showStore }) {
  return (
    <Dlg className="ad-side" title={<span className="ad-side-t"><b>{o.ref}</b><span className={'ad-pill ' + o.status}>{LABEL[o.status]}</span></span>} onClose={onClose}
      actions={<Button variant="text" onClick={() => { const d = document.querySelector('md-dialog.ad-side'); d ? d.close() : onClose(); }}>Close</Button>}>
      <p className="ad-pickup">{AI.clock}<span>Pickup <b>{o.pickup.label}</b></span></p>
      <h3 className="ad-side-h">Customer</h3>
      <p className="ad-side-p"><b>{o.customer.name}</b>{showStore ? ' · ' + o.storeName : ''}<br /><a className="ad-tel" href={'tel:' + o.customer.phone}>{AI.phone}<span>{o.customer.phone}</span></a>{o.customer.email ? <><br /><a href={'mailto:' + o.customer.email}>{o.customer.email}</a></> : null}</p>
      <h3 className="ad-side-h">Items</h3>
      <ul className="ad-olines">{o.lines.map((l, i) => <li key={i}><b>{l.qty} × {l.name}</b><span>{[l.size].concat(l.addons.map((a) => '+ ' + a)).join(' · ')}{l.note ? ' · “' + l.note + '”' : ''}</span><em>{rs(l.amount)}</em></li>)}</ul>
      {o.note && <p className="ad-oc-note">{AI.note}<span>{o.note}</span></p>}
      <p className="ad-muted ad-side-p">Subtotal {rs(o.sub)} · GST {rs(o.tax)}<br />Total <b>{rs(o.total)}</b> · <span className={'ad-pill pay-' + o.payment}>{PAY[o.payment]}</span></p>
      <Actions o={o} onChange={onChange} busy={busy} onDone={() => { const d = document.querySelector('md-dialog.ad-side'); d && d.close(); }} />
      <h3 className="ad-side-h">History</h3>
      <ul className="ad-hist-l">{o.history.map((h, i) => <li key={i}><span>{when(h.at)}</span> {h.status} <small>({h.by})</small></li>)}</ul>
    </Dlg>
  );
}

export default function Orders() {
  const { user, stores, showToast } = useAdmin();
  const [f, setF] = useState({ status: 'open', storeId: '', q: '', from: '', to: '', payment: '' });
  const [res, setRes] = useState({ orders: [], total: 0 }), [err, setErr] = useState(''), [loading, setLoading] = useState(true), [limit, setLimit] = useState(200);
  const [busyId, setBusyId] = useState(''), [detail, setDetail] = useState(null), [col, setCol] = useState('new');
  const [freshIds, setFreshIds] = useState(() => new Set());
  const known = useRef(null);
  const narrow = useMQ('(max-width: 900px)');
  const qs = useCallback((withStatus) => { const p = new URLSearchParams(); const x = { ...f, limit }; if (!withStatus) delete x.status; else if (f.status === '') delete x.status; Object.entries(x).forEach(([k, v]) => v && p.set(k, v)); return p.toString(); }, [f, limit]);
  // one fetch of everything matching the non-status filters; status counts and the board are derived from it
  const load = useCallback(() => adminApi.get('/orders?' + qs(false)).then((r) => {
    setRes(r); setErr('');
    const ids = new Set(r.orders.map((o) => o.id));
    if (known.current) { const nu = r.orders.filter((o) => !known.current.has(o.id) && o.status === 'new'); if (nu.length) { setFreshIds((s) => new Set([...s, ...nu.map((o) => o.id)])); showToast('New order ' + nu.map((o) => o.ref).join(', ')); } }
    known.current = ids;
  }).catch((e) => setErr(e.message)).finally(() => setLoading(false)), [qs, showToast]);
  useEffect(() => { known.current = null; setLoading(true); load(); }, [f.storeId, f.payment, f.from, f.to, f.q, limit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  const change = async (o, patch) => {
    setBusyId(o.id);
    try { const u = await adminApi.patch('/orders/' + o.id, patch); setRes((r) => ({ ...r, orders: r.orders.map((x) => (x.id === u.id ? u : x)) })); setDetail((d) => (d && d.id === u.id ? u : d)); setFreshIds((s) => { const n = new Set(s); n.delete(o.id); return n; }); showToast(o.ref + ' updated'); load(); }
    catch (e) { showToast(e.message); } finally { setBusyId(''); }
  };
  const exportCsv = async () => { try { const b = await adminApi.csv(qs(true)); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'orders.csv'; a.click(); URL.revokeObjectURL(a.href); } catch (e) { showToast(e.message); } };
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const all = res.orders;
  const count = useMemo(() => { const c = { all: all.length, open: 0 }; all.forEach((o) => { c[o.status] = (c[o.status] || 0) + 1; if (!['collected', 'cancelled'].includes(o.status)) c.open += 1; }); return c; }, [all]);
  const statusKey = f.status === '' ? 'all' : f.status;
  const list = all.filter((o) => (statusKey === 'all' ? true : statusKey === 'open' ? !['collected', 'cancelled'].includes(o.status) : o.status === statusKey));
  const opts = [['open', 'Open'], ['new', 'New'], ['accepted', 'Accepted'], ['preparing', 'Preparing'], ['ready', 'Ready'], ['collected', 'Collected'], ['cancelled', 'Cancelled'], ['all', 'All']].map(([value, label]) => ({ value, label, count: count[value] || 0 }));
  const today = istDate(0), week = istDate(-6);
  const preset = !f.from && !f.to ? 'any' : f.from === today && f.to === today ? 'today' : f.from === week && f.to === today ? 'week' : '';
  const setPreset = (v) => setF((x) => ({ ...x, from: v === 'today' ? today : v === 'week' ? week : '', to: v === 'any' ? '' : today }));
  const card = (o) => <OrderCard key={o.id} o={o} onChange={change} busy={busyId === o.id} showStore={user.role === 'super'} fresh={freshIds.has(o.id)} onOpen={setDetail} />;
  const colList = (k) => list.filter((o) => COLS.find((c) => c[0] === k)[2].includes(o.status));
  const board = statusKey === 'open';
  return (
    <div className="ad-page ad-orders-pg">
      <div className="ad-row"><div><h1>Orders <span className="ad-live"><i />Live</span></h1><p className="ad-muted ad-small">Updates every 10 seconds. Sound alerts are controlled from the bell in the top bar.</p></div>
        <Button variant="outlined" icon={AI.download} onClick={exportCsv}>Export CSV</Button></div>
      <div className="ad-ofilters ad-card">
        <div className="ad-ofrow"><span className="ad-flab">Status</span><ChipFilter label="Order status" className="ad-statuschips" value={statusKey} onChange={(v) => setF((x) => ({ ...x, status: v === 'all' ? '' : v }))} options={opts} /></div>
        <div className="ad-ofrow"><span className="ad-flab">Dates</span><ChipFilter label="Date range" className="ad-statuschips" value={preset} onChange={setPreset} options={[{ value: 'any', label: 'Any time' }, { value: 'today', label: 'Today' }, { value: 'week', label: 'Last 7 days' }]} /></div>
        <div className="ad-filters">
          {user.role === 'super' && <Select label="Store" value={f.storeId} onChange={set('storeId')} options={[{ value: '', label: 'All stores' }, ...stores.map((s) => ({ value: s.id, label: s.name }))]} />}
          <Select label="Payment" value={f.payment} onChange={set('payment')} options={[{ value: '', label: 'Any' }, { value: 'claimed', label: 'Customer says paid' }, { value: 'awaiting', label: 'Awaiting' }, { value: 'paid', label: 'Paid' }, { value: 'rejected', label: 'Rejected' }]} />
          <TextField label="From" type="date" value={f.from} onChange={set('from')} />
          <TextField label="To" type="date" value={f.to} onChange={set('to')} />
          <TextField className="grow" label="Search" type="search" placeholder="Order no., name or phone" value={f.q} onChange={set('q')} has-leading-icon><span slot="leading-icon">{AI.search}</span></TextField>
        </div>
      </div>
      {err && <p className="ad-err">{err}</p>}
      {loading ? <div className="ad-loading"><Spinner aria-label="Loading" /></div> : !list.length ? (
        <div className="ad-card ad-empty ad-oempty"><span aria-hidden="true">{AI.orders}</span><h2>{board ? 'No open orders right now' : 'No orders here'}</h2><p>{board ? 'New orders appear here the moment customers place them.' : 'Try another status or widen the dates and search.'}</p></div>
      ) : board && narrow ? (
        <>
          <TabBar className="ad-otabs" label="Order stages" value={col} onChange={setCol} items={COLS.map(([k, label]) => ({ value: k, label: (k === 'kitchen' ? 'Kitchen' : label.split(' ')[0]) + ' (' + colList(k).length + ')' }))} />
          <div className="ad-orders">{colList(col).length ? colList(col).map(card) : <p className="ad-muted ad-small ad-nothing">Nothing in this stage.</p>}</div>
        </>
      ) : board ? (
        <div className="ad-board ad-rise" key={statusKey + col}>{COLS.map(([k, label]) => (
          <section key={k} className={'ad-col ' + k} aria-label={label}><h2>{label}<b>{colList(k).length}</b></h2>{colList(k).length ? colList(k).map(card) : <p className="ad-muted ad-small">Nothing here.</p>}</section>))}</div>
      ) : <div className="ad-orders ad-ogrid ad-rise" key={statusKey + col}>{list.map(card)}</div>}
      {res.total > res.orders.length && <Button variant="outlined" onClick={() => setLimit(limit + 200)}>Show more ({res.total - res.orders.length} more)</Button>}
      <p className="ad-muted ad-small">{list.length} shown · {res.total} {res.total === 1 ? 'order' : 'orders'} match the dates and search.</p>
      {detail && <Detail key={detail.id} o={detail} onChange={change} busy={busyId === detail.id} showStore={user.role === 'super'} onClose={() => setDetail(null)} />}
    </div>
  );
}
