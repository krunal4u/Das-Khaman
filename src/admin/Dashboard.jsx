import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, rs } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { Button, Ripple, Select, Spinner, SwitchField } from '../components/m3/index.jsx';

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.revenue)), w = 100 / data.length;
  return (
    <svg className="ad-chart" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Revenue per day">
      {data.map((d, i) => { const h = (d.revenue / max) * 36; return <rect key={d.date} x={i * w + w * 0.12} y={38 - h} width={w * 0.76} height={Math.max(h, d.revenue ? 0.6 : 0.25)} rx="0.6" className={d.revenue ? 'on' : ''}><title>{d.date}: {rs(d.revenue)} · {d.orders} orders</title></rect>; })}
    </svg>
  );
}

export default function Dashboard() {
  const { user, stores, store, setStoreId, newCount, refreshStores, showToast } = useAdmin();
  const [days, setDays] = useState(30), [s, setS] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    const f = () => adminApi.get('/stats?days=' + days).then((r) => live && setS(r)).catch((e) => live && setErr(e.message));
    f(); const t = setInterval(f, 30000); return () => { live = false; clearInterval(t); };
  }, [days]);
  if (err) return <div className="ad-page"><p className="ad-err">{err}</p></div>;
  if (!s) return <div className="ad-page ad-loading"><Spinner aria-label="Loading" /></div>;
  const t = s.totals, sup = user.role === 'super';
  const mineNo = store && !(store.upi || '').trim();
  return (
    <div className="ad-page">
      {mineNo && <p className="ad-hint">This store uses the head-office default UPI ID for its payment QR. <Link to="/admin/settings#payments">Payments settings</Link></p>}
      <div className="ad-row"><h1>{sup ? 'All stores' : 'Dashboard'}</h1>
        <Select className="ad-period" label="Period" value={String(days)} onChange={(v) => setDays(+v)} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last 12 months' }]} /></div>
      <div className="ad-quick" aria-label="Quick actions">
        <Link to="/admin/orders" className="ad-qa primary"><Ripple /><b>Live orders</b><span>{newCount ? newCount + ' waiting' : 'Accept and track'}</span></Link>
        <Link to="/admin/menu" className="ad-qa"><Ripple /><b>Mark sold out</b><span>Menu &amp; stock</span></Link>
        <Link to="/admin/settings" className="ad-qa"><Ripple /><b>Hours &amp; notice</b><span>Store settings</span></Link>
        <a href="/shop" className="ad-qa" target="_blank" rel="noopener noreferrer"><Ripple /><b>View the shop</b><span>Opens in a new tab</span></a>
        {store && <div className={'ad-qa toggle' + (store.acceptingOrders ? ' on' : ' off')}><SwitchField label={store.acceptingOrders ? 'Accepting orders' : 'Orders paused'} hint={(store.acceptingOrders ? 'Switch off to pause' : 'Switch on to resume') + ' · ' + store.name} selected={!!store.acceptingOrders} onChange={async (on) => { try { await adminApi.patch('/stores/' + store.id, { acceptingOrders: on }); await refreshStores(); showToast(on ? 'Accepting online orders' : 'Online orders paused'); } catch (e) { showToast(e.message); } }} /></div>}
      </div>
      <div className="ad-tiles">
        <Link to="/admin/orders" className={'ad-tile' + (newCount ? ' hot' : '')}><Ripple /><small>New orders waiting</small><b>{newCount}</b><span>Tap to accept</span></Link>
        <Link to="/admin/orders" className={'ad-tile' + (t.awaitingPayment ? ' warn' : '')}><Ripple /><small>Payments to confirm</small><b>{t.awaitingPayment}</b><span>Customer says paid</span></Link>
        <div className="ad-tile"><small>Today</small><b>{rs(t.todayRevenue)}</b><span>{t.today} orders</span></div>
        <div className="ad-tile"><small>Open orders</small><b>{t.open}</b><span>not yet collected</span></div>
        <div className="ad-tile"><small>Last {days} days</small><b>{rs(t.revenue)}</b><span>{t.orders} orders · avg {rs(t.avg)}</span></div>
      </div>
      <section className="ad-card"><h2>Revenue per day</h2><Bars data={s.daily} /><div className="ad-axis"><span>{s.daily[0].date}</span><span>{s.daily[s.daily.length - 1].date}</span></div></section>
      <div className="ad-grid2">
        {sup && <section className="ad-card"><h2>Stores</h2><div className="ad-tablewrap"><table className="ad-table"><thead><tr><th>Store</th><th className="r">Orders</th><th className="r">Revenue</th><th className="r">Open</th></tr></thead>
          <tbody>{s.byStore.map((r) => <tr key={r.storeId}><td><Button variant="text" onClick={() => { setStoreId(r.storeId); }}>{r.name}</Button></td><td className="r">{r.orders}</td><td className="r">{rs(r.revenue)}</td><td className="r">{r.open || '–'}</td></tr>)}</tbody></table></div></section>}
        <section className="ad-card"><h2>Best sellers</h2>{s.topItems.length ? <ol className="ad-top5">{s.topItems.map((i) => <li key={i.name}><span>{i.name}</span><b>{i.qty} sold</b><small>{rs(i.revenue)}</small></li>)}</ol> : <p className="ad-muted">No orders in this period yet.</p>}</section>
      </div>
    </div>
  );
}
