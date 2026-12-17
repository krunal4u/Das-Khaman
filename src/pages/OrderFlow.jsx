import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api, rs } from '../lib/api.js';
import { Icon } from '../components/Icons.jsx';
import { Button, CheckField, ConfirmDialog, Spinner, TextField } from '../components/m3/index.jsx';
import { StepHeader } from '../components/ShopBits.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { useShop } from '../lib/shop.jsx';

const rd = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

function useOrder(ref, phone, poll) {
  const { tick } = useShop(); // bumps on every server `change` event and the 60s poll
  const [order, setOrder] = useState(null), [err, setErr] = useState(''), [loading, setLoading] = useState(!!ref);
  const load = useCallback(async () => {
    if (!ref || !phone) return;
    try { setOrder(await api.get('/api/orders/' + encodeURIComponent(ref) + '?phone=' + encodeURIComponent(phone))); setErr(''); }
    catch (e) { setErr(e.message); } finally { setLoading(false); }
  }, [ref, phone]);
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { if (!poll) return undefined; const t = setInterval(load, 15000); return () => clearInterval(t); }, [load, poll]);
  return { order, err, loading, reload: load, setOrder };
}

function OrderSummary({ o }) {
  return (
    <aside className="op-sum" aria-label="Order summary"><h2>Order summary</h2>
      <ul className="op-sum-items">{o.lines.map((l, k) => <li key={k}><div><b>{l.name} <em>× {l.qty}</em></b><small>{[l.size].concat(l.addons.map((a) => '+ ' + a)).join(' · ')}</small></div><span>{rs(l.amount)}</span></li>)}</ul>
      <dl className="op-lines"><div><dt>Subtotal</dt><dd>{rs(o.sub)}</dd></div><div><dt>Taxes (GST)</dt><dd>{rs(o.tax)}</dd></div></dl>
      <div className="op-total"><span>Total</span><b>{rs(o.total)}</b></div>
    </aside>
  );
}

export function PayPage() {
  const last = rd('dk_lastorder');
  const nav = useNavigate();
  const { order, err, loading, setOrder } = useOrder(last && last.ref, last && last.phone);
  const [pay, setPay] = useState(null), [qr, setQr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { if (order) api.get('/api/stores/' + order.storeId + '/pay').then(setPay).catch(() => setPay({ upi: '' })); }, [order && order.storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Standard UPI payment link. Google Pay, PhonePe, Paytm etc. all read this QR; the amount and order number are pre-filled.
  const qs = order && pay && pay.upi ? 'pa=' + encodeURIComponent(pay.upi) + '&pn=' + encodeURIComponent(pay.name || 'Das Khaman') + '&am=' + order.total.toFixed(2) + '&cu=INR&tn=' + encodeURIComponent('Order ' + order.ref) : '';
  const link = qs ? 'upi://pay?' + qs : '';
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const gpay = qs ? (ios ? 'gpay://upi/pay?' : 'tez://upi/pay?') + qs : '';
  useEffect(() => { if (link) QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then(setQr); }, [link]);
  if (!last) return <Navigate to="/shop" replace />;
  const claim = async () => {
    setBusy(true); setMsg('');
    try { const o = await api.post('/api/orders/' + order.ref + '/paid', { phone: last.phone }); setOrder((x) => ({ ...x, ...o })); nav('/order-confirmed'); }
    catch (e) { setMsg(e.message); setBusy(false); }
  };
  const sent = order && order.payment !== 'awaiting' && order.payment !== 'rejected';
  return (
    <>
      <StepHeader step={3} title={pay && !pay.upi ? 'Order placed' : 'Scan to pay'} />
      <div className="op-pagewrap"><div className="op-wrap op-cols">
        {loading && <p className="op-empty"><Spinner aria-label="Loading" /> Loading your order…</p>}
        {err && <div className="op-panel"><h2>We could not load your order</h2><p>{err}</p><Button to="/shop">Back to menu</Button></div>}
        {order && (<>
          <div className="op-forms">
            <section className="op-panel pay3"><h2><i>1</i>{pay && !pay.upi ? 'Your order is placed' : 'Pay with any UPI app'}</h2>
              {link ? (
                <div className="pay2">
                  <p className="pay2-amt">{rs(order.total)}</p>
                  <p className="pay2-to">Paying <b>{pay.name}</b> · order <b>{order.ref}</b></p>
                  <div className="pay2-desk-only"><div className="pay2-qr pay3-qr" role="img" aria-label="UPI QR code. Scan with any UPI app" dangerouslySetInnerHTML={{ __html: qr }} /></div>
                  <div className="pay2-apps pay2-mob-only">
                    <Button className="pay2-gpay" variant="filled" href={gpay}>Pay with Google Pay</Button>
                    <Button className="pay2-other" variant="outlined" href={link}>Use another UPI app</Button>
                    <div className="pay2-qr pay3-qr" role="img" aria-label="UPI QR code. Scan with any UPI app" dangerouslySetInnerHTML={{ __html: qr }} />
                  </div>
                  <p className="pay3-how">Scan the QR with Google Pay, PhonePe, Paytm or any UPI app. The amount is already filled in. Once you have paid, tap <b>I have paid</b>.</p>
                </div>
              ) : pay ? (
                <div className="pay2"><p className="pay2-amt">{rs(order.total)}</p><p className="pay3-how">Your order is placed. Payment details will be shown by the store when you collect.</p></div>
              ) : <p className="op-empty"><Spinner aria-label="Loading" /> Preparing your QR…</p>}
            </section>
            {sent && <p className="sa ok" role="status"><span className="sa-i" aria-hidden="true">✓</span><span>{PAYTXT[order.payment]}.</span></p>}
            {order.payment === 'rejected' && <p className="sa bad" role="alert"><span className="sa-i" aria-hidden="true">!</span><span>{PAYTXT.rejected}</span></p>}
            {msg && <p className="op-err" role="alert">{msg}</p>}
            <div className="op-actions">{(!pay || pay.upi) && <Button variant="text" to={'/track?ref=' + order.ref}>Track this order</Button>}
              {link && !sent && <Button className="cta-full" disabled={busy} onClick={claim} trailing={Icon.arrow}>{busy ? 'Please wait…' : 'I have paid · ' + rs(order.total)}</Button>}
              {pay && !pay.upi && <Button className="cta-full" to={'/track?ref=' + order.ref} trailing={Icon.arrow}>Track my order</Button>}
              {sent && <Button className="cta-full" onClick={() => nav('/order-confirmed')} trailing={Icon.arrow}>View my order</Button>}</div>
          </div>
          <div className="op-side"><OrderSummary o={order} /><p className="op-fine op-secure">The store confirms your payment before preparing your order. Food is made fresh, so changes need a call to the store.</p></div>
        </>)}
      </div></div>
    </>
  );
}

const STEPS = [['new', 'Order placed'], ['accepted', 'Accepted'], ['preparing', 'Preparing'], ['ready', 'Ready to collect'], ['collected', 'Collected']];
const PAYTXT = { awaiting: 'Waiting for your payment', claimed: 'Payment sent, waiting for the store to confirm', paid: 'Payment confirmed', rejected: 'The store could not confirm your payment. Please call the branch' };

export function OrderStatus({ order, onCancel }) {
  const cancelled = order.status === 'cancelled', idx = STEPS.findIndex((s) => s[0] === order.status), ready = order.status === 'ready', done = order.status === 'collected';
  return (
    <div className="ost" data-status={order.status} data-payment={order.payment}>
      {cancelled && <p className="sa bad" role="status"><b>This order was cancelled.</b> Please call the branch if you have questions.</p>}
      {ready && <p className="sa ok ost-ready" role="status"><span className="sa-i" aria-hidden="true">✓</span><span><b>Your order is ready to collect.</b> Show order #{order.ref} at {order.storeName}.</span></p>}
      {done && <p className="sa ok" role="status"><span className="sa-i" aria-hidden="true">✓</span><span><b>Order collected.</b> Thank you for choosing Das Khaman.</span></p>}
      {!cancelled && (
        <ol className="ost-steps ost-tl" aria-label="Order progress">{STEPS.map((s, i) => <li key={s[0]} className={i < idx || done ? 'done' : i === idx ? 'now' : ''} aria-current={i === idx ? 'step' : undefined}><i>{i < idx || done ? '✓' : i + 1}</i><span>{s[1]}</span></li>)}</ol>)}
      {!cancelled && !done && <p className={'ost-pay ' + order.payment}>{PAYTXT[order.payment]}</p>}
      {!cancelled && order.payment === 'awaiting' && <Button variant="tonal" to="/payment">Scan &amp; pay now</Button>}
      <dl className="ost-facts">
        <div><dt>Pickup time</dt><dd>{order.pickup.label}</dd></div>
        <div><dt>Branch</dt><dd>{order.storeName}{order.storeAddress ? <small>{order.storeAddress}</small> : null}</dd></div>
      </dl>
      <div className="ost-acts">
        {order.storePhone && <Button variant={ready ? 'filled' : 'outlined'} href={'tel:' + order.storePhone}>Call branch</Button>}
        {order.status === 'new' && onCancel && <Button variant="text" className="m3-danger-text" onClick={onCancel}>Cancel this order</Button>}
      </div>
    </div>
  );
}

export function ConfirmedPage() {
  const [sp] = useSearchParams();
  const last = rd('dk_lastorder');
  const ref = sp.get('ref') || (last && last.ref), phone = sp.get('phone') || (last && last.phone);
  const { order, err, loading, setOrder } = useOrder(ref, phone, true);
  const [askCancel, setAskCancel] = useState(false), [cerr, setCerr] = useState('');
  if (!ref) return <Navigate to="/shop" replace />;
  const doCancel = async () => { setAskCancel(false); try { setOrder({ ...order, ...(await api.post('/api/orders/' + ref + '/cancel', { phone })) }); setCerr(''); } catch (e) { setCerr(e.message); } };
  const cancel = () => setAskCancel(true);
  return (
    <>
      <StepHeader step={4} title="All done" />
      {loading && <p className="op-empty">Loading your order…</p>}
      {err && <div className="op-wrap op-emptycart"><div className="op-panel"><h2>We could not load your order</h2><p>{err}</p><Button to="/track">Track an order</Button></div></div>}
      {order && (
        <div className="op-pagewrap"><div className="op-wrap op-done">
          <div className="op-done-hero"><span className="op-tick">{Icon.arrow && <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}</span>
            <h2>{order.status === 'cancelled' ? 'Order cancelled' : 'Your order is placed'}</h2><p>{order.payment === 'paid' ? 'Payment confirmed. The store is getting your order ready.' : 'The store will confirm your payment and start preparing your order.'}</p>
            <p className="op-orderno">Order <b>#{order.ref}</b></p></div>
          <div className="op-info-row"><article><small>Order total</small><b>{rs(order.total)}</b></article><article><small>Pickup</small><b>{order.pickup.label}</b></article><article><small>Store</small><b>{order.storeName}</b></article></div>
          <div className="op-cols op-cols-done">
            <section className="op-panel"><h2>Order status</h2><OrderStatus order={order} onCancel={cancel} />{cerr && <p className="op-err" role="alert">{cerr}</p>}
              <ConfirmDialog open={askCancel} title="Cancel this order?" confirmLabel="Cancel order" cancelLabel="Keep order" danger onConfirm={doCancel} onClose={() => setAskCancel(false)}><p>The store has not started preparing it yet.</p></ConfirmDialog>
              <p className="op-fine">Keep this page open or bookmark <Link to={`/track?ref=${order.ref}`}>the tracking page</Link>. You will need your mobile number to look the order up.</p></section>
            <div className="op-side"><OrderSummary o={order} /><div className="op-btnrow"><Button to="/shop">Order more</Button><Button variant="outlined" to="/">Back to home</Button></div></div>
          </div>
        </div></div>)}
    </>
  );
}

export function TrackPage() {
  const [sp] = useSearchParams();
  const last = rd('dk_lastorder') || {};
  const [ref, setRef] = useState(sp.get('ref') || last.ref || ''), [phone, setPhone] = useState(sp.get('phone') || last.phone || '');
  const initRef = sp.get('ref') || last.ref, initPhone = sp.get('phone') || last.phone;
  const [q, setQ] = useState(initRef && initPhone ? { ref: initRef.toUpperCase(), phone: initPhone } : null);
  const { order, err, loading, setOrder } = useOrder(q && q.ref, q && q.phone, true);
  const [fe, setFe] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const x = {}; if (!/^[A-Za-z]{2}-?\d+$/.test(ref.trim())) x.ref = 'Order numbers look like DK-1001.';
    if (phone.replace(/\D/g, '').length < 10) x.phone = 'Enter the 10-digit mobile number used for the order.';
    setFe(x); if (Object.keys(x).length) return;
    const nq = { ref: ref.trim().toUpperCase(), phone: phone.replace(/[\s-]/g, '') };
    if (!q || q.ref !== nq.ref || q.phone !== nq.phone) { setOrder(null); setQ(nq); }
  };
  const [askCancel, setAskCancel] = useState(false), [cerr, setCerr] = useState('');
  const doCancel = async () => { setAskCancel(false); try { setOrder({ ...order, ...(await api.post('/api/orders/' + q.ref + '/cancel', { phone: q.phone })) }); setCerr(''); } catch (e) { setCerr(e.message); } };
  return (
    <section className="sec"><div className="wrap narrow">
      <Breadcrumbs items={[{ label: 'Track order' }]} />
      <p className="eyebrow">Order tracking</p><h1 className="h1-s">Where is my order?</h1>
      <p className="sec-lead">Enter the order number from your confirmation and the mobile number you used. This page updates by itself.</p>
      <form className="form m3-card form-card" onSubmit={submit} noValidate>
        <div className="row2"><TextField label="Order number" placeholder="DK-1001" required value={ref} onChange={setRef} autoComplete="off" error={!!fe.ref} errorText={fe.ref} />
          <TextField label="Mobile number used for the order" type="tel" placeholder="98XXXXXXXX" required value={phone} onChange={setPhone} autoComplete="tel" error={!!fe.phone} errorText={fe.phone} /></div>
        <Button type="submit">Check status</Button>
      </form>
      {loading && !order && <p className="op-empty"><Spinner aria-label="Looking it up" /> Looking it up…</p>}
      {err && q && <p className="op-err" role="alert">{err}</p>}
      {order && <div className="op-panel track-res" aria-live="polite"><h2>Order #{order.ref} <small>· {rs(order.total)}</small></h2><OrderStatus order={order} onCancel={() => setAskCancel(true)} />{cerr && <p className="op-err" role="alert">{cerr}</p>}
        <ConfirmDialog open={askCancel} title="Cancel this order?" confirmLabel="Cancel order" cancelLabel="Keep order" danger onConfirm={doCancel} onClose={() => setAskCancel(false)}><p>The store has not started preparing it yet.</p></ConfirmDialog>
        <div className="ost-items"><h3>Your items</h3><ul className="op-sum-items">{order.lines.map((l, k) => <li key={k}><div><b>{l.name} <em>× {l.qty}</em></b><small>{[l.size].concat(l.addons.map((a) => '+ ' + a)).join(' · ')}</small></div><span>{rs(l.amount)}</span></li>)}</ul></div></div>}
    </div></section>
  );
}
