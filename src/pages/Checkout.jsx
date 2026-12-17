import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import { api, rs } from '../lib/api.js';
import { Icon } from '../components/Icons.jsx';
import { Button, TextField } from '../components/m3/index.jsx';
import { PickupPicker, StepHeader, StoreAlert, Summary } from '../components/ShopBits.jsx';

const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };

export default function Checkout() {
  const { cart, totals, store, storeId, pickup, clearCart, showToast } = useShop();
  const nav = useNavigate();
  const [f, setF] = useState(() => rd('dk_contact', { name: '', phone: '', email: '' }));
  const [err, setErr] = useState({}), [busy, setBusy] = useState(false), [fail, setFail] = useState('');
  if (!cart.length) return <Navigate to="/cart" replace />;
  const set = (k) => (v) => setF({ ...f, [k]: v });

  const validate = () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Please enter your name.';
    if (!/^(\+?91)?[6-9]\d{9}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'That email address does not look right.';
    if (pickup.mode === 'time' && !pickup.time) e.pickup = 'Choose a pickup time.';
    setErr(e); return !Object.keys(e).length;
  };
  const place = async () => {
    setFail('');
    if (!validate()) return;
    setBusy(true);
    try {
      const r = await api.post('/api/orders', {
        storeId, customer: { name: f.name.trim(), phone: f.phone.replace(/[\s-]/g, ''), email: f.email.trim() }, pickup: { mode: pickup.mode, day: pickup.day, time: pickup.time },
        note: sessionStorage.getItem('dk_note') || '',
        lines: cart.map((l) => ({ itemId: l.itemId, size: l.size, addons: l.add || [], qty: l.qty, note: l.note || '' })),
      });
      localStorage.setItem('dk_contact', JSON.stringify(f));
      localStorage.setItem('dk_lastorder', JSON.stringify({ ref: r.ref, phone: f.phone.replace(/[\s-]/g, '') }));
      sessionStorage.removeItem('dk_note');
      clearCart();
      nav('/payment');
    } catch (e) { setFail(e.message); showToast(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <StepHeader step={2} title="Your details" />
      <div className="op-wrap op-alertwrap"><StoreAlert /></div>
      <div className="op-pagewrap"><div className="op-wrap op-cols">
        <div className="op-forms">
          <section className="op-panel"><h2><i>1</i>Contact</h2>
            <form className="op-fgrid" noValidate onSubmit={(e) => { e.preventDefault(); place(); }}>
              <TextField label="Full name" autoComplete="name" required value={f.name} onChange={set('name')} error={!!err.name} errorText={err.name} />
              <TextField label="Mobile number" type="tel" autoComplete="tel" inputMode="numeric" placeholder="98XXXXXXXX" required value={f.phone} onChange={set('phone')} error={!!err.phone} errorText={err.phone} />
              <TextField className="wide" label="Email (optional, for your receipt)" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={!!err.email} errorText={err.email} />
            </form></section>
          <section className="op-panel"><h2><i>2</i>Pickup</h2><PickupPicker />{err.pickup && <small className="op-err">{err.pickup}</small>}</section>
          {fail && <p className="op-err" role="alert">{fail}</p>}
          <div className="op-actions"><Button variant="text" to="/cart">← Back to cart</Button>
            <Button className="cta-full" disabled={busy || !store || !store.acceptingOrders} onClick={place} trailing={Icon.arrow}>{busy ? 'Placing order…' : 'Place order & pay · ' + rs(totals.total)}</Button></div>
        </div>
        <div className="op-side"><Summary lines={cart} totals={totals} gstPct={store ? store.gstPct : 5} />
          <p className="op-fine">Your details are only used to prepare this order for pickup.</p></div>
      </div></div>
    </>
  );
}
