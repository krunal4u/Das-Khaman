import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { adminApi, DAY_KEYS, DAY_NAMES } from '../lib/api.js';
import LocationPicker from './LocationPicker.jsx';
import { useAdmin } from './AdminApp.jsx';
import { AI } from './ui.jsx';
import { Button, IconButton, Select, Spinner, SwitchField, TextField } from '../components/m3/index.jsx';

function DefaultUpi({ showToast }) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { adminApi.get('/settings').then(setD).catch((e) => setErr(e.message)); }, []);
  if (!d) return err ? <p className="ad-hint">{err}</p> : null;
  const save = async () => { setBusy(true); setErr(''); try { setD(await adminApi.patch('/settings', { defaultUpi: d.defaultUpi, defaultUpiName: d.defaultUpiName })); showToast('Default payment details saved'); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return (
    <div className="ad-stack"><h3>Default for all branches (head office)</h3>
      <TextField label="Default UPI ID" placeholder="name@bank" autoComplete="off" value={d.defaultUpi || ''} onChange={(v) => setD({ ...d, defaultUpi: v })} />
      <TextField label="Default payee name" maxLength={60} value={d.defaultUpiName || ''} onChange={(v) => setD({ ...d, defaultUpiName: v })} />
      <p className="ad-hint">Used for the payment QR at every branch that has no UPI ID of its own.</p>{err && <p className="ad-err">{err}</p>}
      <div><Button variant="tonal" disabled={busy} onClick={save}>Save default</Button></div></div>
  );
}

function UpiPreview({ upi, name }) {
  const [svg, setSvg] = useState('');
  const ok = /^[\w.\-]{2,}@[\w.\-]{2,}$/.test(upi || '');
  useEffect(() => { if (ok) QRCode.toString('upi://pay?pa=' + encodeURIComponent(upi) + '&pn=' + encodeURIComponent(name || 'Das Khaman') + '&am=1.00&cu=INR&tn=Test', { type: 'svg', margin: 0 }).then(setSvg); else setSvg(''); }, [upi, name, ok]);
  if (!ok) return null;
  return <div className="ad-upi-prev"><div className="ad-upi-qr" dangerouslySetInnerHTML={{ __html: svg }} /><p className="ad-hint"><b>Test it:</b> scan this with Google Pay. It should open a pay screen for <b>{name || 'Das Khaman'}</b> with ₹1.00. Do not pay unless you want to test (the money goes to this UPI ID). Customers get the same QR with their real order total.</p></div>;
}

export default function Settings() {
  const { store, user, refreshStores, showToast } = useAdmin();
  const [f, setF] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [date, setDate] = useState('');
  useEffect(() => { if (store) { setF(JSON.parse(JSON.stringify(store))); setErr(''); } }, [store && store.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (f && window.location.hash === '#payments') { const el = document.getElementById('payments'); if (el) el.scrollIntoView({ block: 'start' }); } }, [!!f]);
  if (!store || !f) return <div className="ad-page ad-loading"><Spinner aria-label="Loading" /></div>;
  const sup = user.role === 'super';
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const setDay = (d, k, v) => setF({ ...f, hours: { ...f.hours, [d]: { ...f.hours[d], [k]: v } } });
  const copyMon = () => setF({ ...f, hours: Object.fromEntries(DAY_KEYS.map((d) => [d, { ...f.hours.mon }])) });
  const setAddon = (i, k, v) => setF({ ...f, addons: f.addons.map((a, n) => (n === i ? { ...a, [k]: v } : a)) });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      await adminApi.patch('/stores/' + store.id, { name: f.name, area: f.area, address: f.address, phone: f.phone, city: f.city, notice: f.notice, upi: f.upi, upiName: f.upiName || '', acceptingOrders: f.acceptingOrders, leadMinutes: f.leadMinutes, slotMinutes: f.slotMinutes, gstPct: f.gstPct, lat: f.lat, lng: f.lng, dir: f.dir, autoDir: f.autoDir, image: f.image, hours: f.hours, closedDates: f.closedDates, addons: f.addons });
      showToast('Store settings saved'); refreshStores();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const addDate = () => { if (!date || f.closedDates.includes(date)) return; setF({ ...f, closedDates: [...f.closedDates, date].sort() }); setDate(''); };
  return (
    <form className="ad-page" onSubmit={save}>
      <div className="ad-row"><div><h1>Store settings & hours</h1><p className="ad-muted">{store.name}</p></div><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button></div>
      {err && <p className="ad-err" role="alert">{err}</p>}

      <section className="ad-card"><h2>Online ordering</h2>
        <SwitchField label="Accepting online orders" hint="Turn this off when the kitchen is overloaded or you are closing early. Customers see the store as unavailable." selected={!!f.acceptingOrders} onChange={(v) => setF({ ...f, acceptingOrders: v })} />
        <div className="ad-form2">
          <TextField label="Minimum prep time (minutes)" type="number" min="0" max="240" value={f.leadMinutes} onChange={set('leadMinutes')} />
          <Select label="Pickup slots every" value={String(f.slotMinutes)} onChange={set('slotMinutes')} options={[5, 10, 15, 20, 30, 60].map((m) => ({ value: String(m), label: m + ' minutes' }))} />
          <TextField className="wide" label="Notice shown to customers (optional)" maxLength={300} placeholder="e.g. Fresh sev khamni sells out by 6 pm" value={f.notice} onChange={set('notice')} />
        </div></section>

      <section className="ad-card"><div className="ad-row"><h2>Opening hours</h2><Button variant="tonal" onClick={copyMon}>Copy Monday to all days</Button></div>
        <ul className="ad-hours">{DAY_KEYS.map((d) => { const h = f.hours[d]; return (
          <li key={d}><b>{DAY_NAMES[d]}</b>
            <SwitchField label={h.closed ? 'Closed' : 'Open'} selected={!h.closed} onChange={(v) => setDay(d, 'closed', !v)} />
            <TextField type="time" label="Opens" aria-label={DAY_NAMES[d] + ' opens'} value={h.open} disabled={!!h.closed} onChange={(v) => setDay(d, 'open', v)} /><span className="ad-to">to</span>
            <TextField type="time" label="Closes" aria-label={DAY_NAMES[d] + ' closes'} value={h.close} disabled={!!h.closed} onChange={(v) => setDay(d, 'close', v)} /></li>); })}</ul>
        <h3>Holidays & special closures</h3>
        <div className="ad-btns"><TextField type="date" label="Closed date" aria-label="Closed date" value={date} onChange={setDate} /><Button variant="outlined" onClick={addDate} disabled={!date}>Add closed day</Button></div>
        <ul className="ad-chips">{f.closedDates.map((d) => <li key={d}>{new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}<IconButton label={'Remove ' + d} onClick={() => setF({ ...f, closedDates: f.closedDates.filter((x) => x !== d) })}>{AI.close}</IconButton></li>)}{!f.closedDates.length && <li className="ad-muted none">No special closures set.</li>}</ul></section>

      <section className="ad-card"><h2>Store details</h2>
        <div className="ad-form2">
          <TextField label={'Store name' + (sup ? '' : ' (head office can change this)')} value={f.name} onChange={set('name')} disabled={!sup} />
          <TextField label="Area" value={f.area} onChange={set('area')} />
          <TextField className="wide" label="Address" value={f.address} onChange={set('address')} />
          <TextField label="Phone" inputMode="tel" value={f.phone} onChange={set('phone')} />
          <TextField label="City" value={f.city} onChange={set('city')} />
          {sup && <TextField label="GST % on orders" type="number" min="0" max="28" step="0.5" value={f.gstPct} onChange={set('gstPct')} />}
        </div></section>

      <LocationPicker f={f} setF={setF} showToast={showToast} />

      <section className="ad-card" id="payments"><h2>Payments</h2>
        {!(f.upi || '').trim() && <p className="ad-hint">No UPI ID for this store, so its payment QR uses the head-office default UPI ID{sup ? ' below' : ''}.</p>}
        <div className="ad-stack">
          <TextField label="UPI ID for this store (used for the payment QR)" placeholder="storename@bank" autoComplete="off" value={f.upi} onChange={set('upi')} />
          <TextField label="Name shown on Google Pay (payee name)" placeholder={'Das Khaman ' + f.name} maxLength={60} value={f.upiName || ''} onChange={set('upiName')} />
        </div>
        {sup && <DefaultUpi showToast={showToast} />}
        <UpiPreview upi={f.upi} name={f.upiName || 'Das Khaman ' + f.name} />
        <p className="ad-hint">Customers always pay by scanning this QR. A UPI QR cannot confirm payment by itself — you confirm each payment from the Orders page.</p></section>

      <section className="ad-card"><div className="ad-row"><h2>Add-ons (extras)</h2><Button variant="tonal" icon={AI.plus} onClick={() => setF({ ...f, addons: [...f.addons, { id: 'x' + Date.now().toString(36), name: '', price: 10, active: true }] })}>Add an extra</Button></div>
        <ul className="ad-addons">{f.addons.map((a, i) => (
          <li key={a.id}><TextField className="grow" label="Extra name" aria-label="Extra name" value={a.name} onChange={(v) => setAddon(i, 'name', v)} /><TextField className="ad-price" label="₹" aria-label="Extra price" type="number" min="0" value={a.price} onChange={(v) => setAddon(i, 'price', v)} />
            <SwitchField label="Offered" selected={a.active !== false} onChange={(v) => setAddon(i, 'active', v)} />
            <IconButton label={'Remove extra ' + (a.name || i + 1)} className="ad-danger" onClick={() => setF({ ...f, addons: f.addons.filter((_, n) => n !== i) })}>{AI.del}</IconButton></li>))}
          {!f.addons.length && <li className="ad-muted">No extras. Customers will not see an extras section.</li>}</ul></section>
      <div className="ad-btns end"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button></div>
    </form>
  );
}
