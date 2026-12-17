import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { useShop } from '../lib/shop.jsx';
import { fmtTime, rs, imgSrc } from '../lib/api.js';
import { Icon } from './Icons.jsx';
import { Button, ChipSet, FilterChip, IconButton, Progress, Radio, TabBar, TextField } from './m3/index.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import TimePicker, { CLOCK_ICON } from './m3/TimePicker.jsx';

export function Thumb({ m, large }) {
  return <span className={'op-th' + (large ? ' op-th-l' : '') + (m && m.image ? '' : ' noimg')} style={{ '--c': (m && m.blob) || '#f6b823' }}><img src={imgSrc(m && m.image)} alt="" width="485" height="380" loading="lazy" /></span>;
}

// Today's status only, e.g. "Open today until 9:00 pm" / "Closed today"
export function todayText(store) {
  if (!store || !store.today) return '';
  if (store.today.closed) return 'Closed today';
  return (store.openNow ? 'Open today until ' : 'Today ') + (store.openNow ? fmtTime(store.today.close) : fmtTime(store.today.open) + ' – ' + fmtTime(store.today.close));
}

const TRAIL = [[], [{ label: 'Menu', to: '/shop' }, { label: 'Cart' }], [{ label: 'Menu', to: '/shop' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' }],
  [{ label: 'Menu', to: '/shop' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout', to: '/checkout' }, { label: 'Payment' }],
  [{ label: 'Menu', to: '/shop' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout', to: '/checkout' }, { label: 'Payment', to: '/payment' }, { label: 'Confirmed' }]];

export function StepHeader({ step, title, crumbs }) {
  const steps = ['Box', 'Details', 'Pay', 'Done'];
  return (
    <header className="ct-top"><div className="op-wrap">
      <Breadcrumbs items={crumbs || TRAIL[step]} />
      <div className="ct-bar"><h1>{title}</h1><span className="ct-stepno">Step {step} of 4</span></div>
      <Progress className="ct-prog" value={step / 4} aria-label={'Order progress, step ' + step + ' of 4'} />
      <ol className="ct-steps" aria-label="Order progress">{steps.map((s, i) => <li key={s} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''} aria-current={i + 1 === step ? 'step' : undefined}><i>{i + 1}</i>{s}</li>)}</ol>
    </div></header>
  );
}

export function StoreCard() {
  const { store } = useShop();
  if (!store) return null;
  const st = store.openNow ? 'Open today until ' + fmtTime(store.today.close) : store.today && store.today.closed ? 'Closed today' : 'Closed now' + (store.today ? ' · opens ' + fmtTime(store.today.open) : '');
  return (
    <div className="sc2 m3-card outlined">
      <span className="sc2-av" aria-hidden="true">{Icon.pin || Icon.store || null}</span>
      <div className="sc2-b"><div className="sc2-h"><div><small>Pickup from</small><h2>{store.name}{store.area ? <em> · {store.area}</em> : null}</h2></div><Button variant="text" to="/shop?change=1">Change</Button></div>
        <p className={'sc2-st ' + (store.openNow ? 'ok' : 'no')}><i />{st}</p>
        <p className="sc2-a">{store.address}</p></div>
    </div>
  );
}

// warns when the store is closed / not accepting orders / has a notice
export function StoreAlert() {
  const { store, stores, chooseStore } = useShop();
  if (!store) return null;
  const others = stores.filter((s) => s.id !== store.id && s.openNow && s.acceptingOrders).slice(0, 2);
  let msg = null, cls = 'warn';
  if (!store.acceptingOrders) { cls = 'bad'; msg = <><b>{store.name} is not taking online orders right now.</b> Please try another store{store.phone ? <> or call <a href={'tel:' + store.phone}>{store.phone}</a></> : null}.</>; }
  else if (!store.openNow) { cls = 'bad'; msg = <><b>{store.name} is closed right now.</b> {store.today && !store.today.closed ? 'Choose a pickup time for when it opens, or ' : ''}order from another open store.</>; }
  else if (store.notice) msg = <><b>Note from {store.name}:</b> {store.notice}</>;
  if (!msg) return null;
  return (
    <div className={'sa ' + cls} role="alert"><span className="sa-i" aria-hidden="true">!</span><div><p>{msg}</p>
      {(!store.openNow || !store.acceptingOrders) && others.length > 0 && <div className="sa-b">{others.map((o) => <Button key={o.id} variant="tonal" onClick={() => chooseStore(o.id)}>Switch to {o.name} · open now</Button>)}</div>}
    </div></div>
  );
}

export function Summary({ lines, totals, gstPct, showItems = true }) {
  const { items, unit, addons } = useShop();
  const nameOf = (id) => (addons[id] ? addons[id].name : "");
  return (
    <aside className="op-sum" aria-label="Order summary"><h2>Order summary</h2>
      {showItems && <ul className="op-sum-items">{lines.map((l, k) => { const m = items[l.itemId]; return m ? <li key={k}><Thumb m={m} /><div><b>{m.name} <em>× {l.qty}</em></b><small>{optText(m, l, nameOf)}</small></div><span>{rs(unit(l) * l.qty)}</span></li> : null; })}</ul>}
      <dl className="op-lines"><div><dt>Subtotal</dt><dd>{rs(totals.sub)}</dd></div><div><dt>Taxes (GST {gstPct}%)</dt><dd>{rs(totals.tax)}</dd></div></dl>
      <div className="op-total"><span>Total</span><b>{rs(totals.total)}</b></div>
    </aside>
  );
}
export function optText(m, l, nameOf) {
  const sz = m.sizes[l.size];
  return [sz[0] + ' · ' + sz[1]].concat((l.add || []).map((a) => '+ ' + (nameOf ? nameOf(a) : a))).join(' · ');
}

// Pickup time chooser: an "ASAP" card plus day tabs and a grid of time chips. Slots come from the store's real opening hours.
const dayLabel = (n) => { const d = new Date(Date.now() + n * 864e5); return { wk: n === 0 ? 'Today' : 'Tomorrow', dt: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }; };
const part = (t) => { const h = parseInt(t, 10); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };
export function PickupPicker() {
  const { store, data, pickup, setPickup } = useShop();
  const lead = store ? store.leadMinutes : 30;
  const [readyAt, setReadyAt] = useState(''), [tpOpen, setTpOpen] = useState(false);
  useEffect(() => {
    const f = () => { const d = new Date(Date.now() + lead * 60000), m = Math.ceil((d.getHours() * 60 + d.getMinutes()) / 5) * 5; setReadyAt(fmtTime(String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'))); };
    f(); const t = setInterval(f, 30000); return () => clearInterval(t);
  }, [lead]);
  const today = data ? data.slots.today : [], tom = data ? data.slots.tomorrow : [];
  const day = pickup.day === 'tomorrow' || !today.length ? 'tomorrow' : 'today';
  const slots = day === 'today' ? today : tom;
  const time = slots.includes(pickup.time) ? pickup.time : slots[0] || '';
  useEffect(() => { if (pickup.mode === 'time' && (pickup.day !== day || pickup.time !== time)) setPickup({ ...pickup, day, time }); }, [pickup.mode, day, time]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!store) return <div className="pk-box pk-none"><b>No store chosen yet</b><p>Pick the Das Khaman store you will collect from.</p><Button to="/shop">Choose a store</Button></div>;
  const mode = pickup.mode === 'time' || !store.openNow ? 'time' : 'asap';
  const closedToday = store.today && store.today.closed;
  // quick picks: up to 5 real slots spread evenly across the day (no popularity claims)
  const quickPicks = slots.length <= 5 ? slots : [0, 1, 2, 3, 4].map((i) => slots[Math.round((i * (slots.length - 1)) / 4)]).filter((v, i, arr) => arr.indexOf(v) === i);
  const summary = mode === 'asap' ? 'Ready in about ' + lead + ' min · around ' + readyAt : time ? dayLabel(day === 'today' ? 0 : 1).wk + ' at ' + fmtTime(time) : 'Choose a time';
  return (
    <div className="pk2">
      <div className="pk2-branch"><span className="pk2-pin">{Icon.store}</span><div><small>Pickup only · collect from</small><b>{store.name} · {store.area}</b></div><Button variant="text" to="/shop?change=1">Change</Button></div>
      <div className="pk2-modes" role="radiogroup" aria-label="Pickup time">
        <label className={'pk2-card' + (mode === 'asap' ? ' on' : '') + (!store.openNow ? ' off' : '')}><Radio name="pk-mode" value="asap" checked={mode === 'asap'} disabled={!store.openNow} aria-label="As soon as possible" onChange={() => setPickup({ ...pickup, mode: 'asap' })} />
          <span className="pk2-tx"><b>As soon as possible</b><small>{store.openNow ? 'About ' + lead + ' min · around ' + readyAt : 'Store is closed right now'}</small></span></label>
        <label className={'pk2-card' + (mode === 'time' ? ' on' : '')}><Radio name="pk-mode" value="time" checked={mode === 'time'} aria-label="Schedule for later" onChange={() => setPickup({ ...pickup, mode: 'time', day, time })} />
          <span className="pk2-tx"><b>Schedule for later</b><small>Pick the exact time you will arrive</small></span></label>
      </div>
      {mode === 'time' && (
        <div className="pk2-later">
          <TabBar className="pk2-days" label="Pickup day" value={day} items={[['today', 0, today], ['tomorrow', 1, tom]].map(([k, n, arr]) => { const l = dayLabel(n); return { value: k, label: l.wk + ' · ' + (arr.length ? l.dt : 'Closed') }; })} onChange={(k) => { if ((k === 'today' ? today : tom).length) setPickup({ mode: 'time', day: k, time: '' }); }} />
          {slots.length ? (
            <>
              <TextField className="pk2-time" readOnly label="Pickup time" aria-label={'Pickup time, ' + (time ? fmtTime(time) : 'not chosen') + '. Open time picker'} value={time ? fmtTime(time) : ''} has-trailing-icon
                onClick={() => setTpOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTpOpen(true); } }}><span slot="trailing-icon" aria-hidden="true">{CLOCK_ICON}</span></TextField>
              <div className="pk2-quick"><span id="pkq">Quick pick</span>
                <ChipSet className="pk2-chips" role="group" aria-labelledby="pkq">
                  {quickPicks.map((t) => <FilterChip key={t} label={fmtTime(t)} selected={time === t} onClick={() => setPickup({ mode: 'time', day, time: t })} />)}
                </ChipSet></div>
              <TimePicker open={tpOpen} value={time} slots={slots} onCancel={() => setTpOpen(false)} onConfirm={(v) => { setTpOpen(false); setPickup({ mode: 'time', day, time: v }); }} />
            </>) : <p className="pk2-none">No pickup slots left for this day.</p>}
        </div>
      )}
      <div className="pk2-sum"><span>Your pickup</span><b>{summary}</b></div>
      <p className="pk2-note">{closedToday && day === 'today' ? 'This store is closed today. ' : ''}Times are every {store.slotMinutes} min inside opening hours{todayText(store) ? ' (' + todayText(store) + ')' : ''}. Your order is made fresh for that time.</p>
    </div>
  );
}

// Branch picker used on /shop before a store is chosen
export function StorePicker() {
  const { stores, storesErr, chooseStore } = useShop();
  const [q, setQ] = useState('');
  const list = useMemo(() => stores.filter((s) => (s.name + ' ' + s.area + ' ' + s.address).toLowerCase().includes(q.trim().toLowerCase())), [stores, q]);
  return (
    <section className="pk-branches" id="branches"><div className="op-wrap">
      <div className="pk-top"><h2>Choose your store</h2><TextField className="op-search" type="search" label="Search by area, e.g. Bopal" aria-label="Search stores" value={q} onChange={setQ} has-leading-icon><span slot="leading-icon" aria-hidden="true">{Icon.search}</span></TextField></div>
      {storesErr && <p className="op-empty">{storesErr}</p>}
      <div className="pk-grid" data-branches>
        {list.map((s, i) => (
          <article className="pk-br m3-card" key={s.id} style={{ '--i': Math.min(i, 12) }}>
            <span className="pk-pin">{Icon.pin}</span>
            <h3>{s.name}</h3><p className="pk-area">{s.area}</p><address>{s.address}</address>
            <p className={'pk-hrs' + (s.openNow ? ' open' : '')}>{!s.acceptingOrders ? 'Not taking online orders' : s.openNow ? 'Open now · until ' + fmtTime(s.today.close) : s.today && !s.today.closed ? 'Closed · today ' + fmtTime(s.today.open) + ' – ' + fmtTime(s.today.close) : 'Closed today'}</p>
            <div className="pk-acts"><Button variant="filled" disabled={!s.acceptingOrders} onClick={() => chooseStore(s.id)} trailing={Icon.arrow}>Order from here</Button>{s.phone && <Button variant="outlined" href={'tel:' + s.phone} aria-label={'Call ' + s.name}>Call</Button>}</div>
          </article>))}
        {!list.length && stores.length > 0 && <p className="op-empty">No store matches that search. Try an area like Bopal or Navrangpura.</p>}
      </div>
    </div></section>
  );
}
