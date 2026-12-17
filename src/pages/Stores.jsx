import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import { api } from '../lib/api.js';
import PageHero from '../components/PageHero.jsx';
import StoreMap, { NearNote, storeStatus } from '../components/StoreMap.jsx';
import AhmedabadArt from '../components/AhmedabadArt.jsx';
import { fmtKm, hasPin, sortByDistance, useNearMe } from '../lib/nearMe.js';
import { Icon } from '../components/Icons.jsx';
import { Button, ChipFilter, ConfirmDialog, Spinner, TextField } from '../components/m3/index.jsx';

const EMPTY = { first_name: '', last_name: '', email: '', phone: '', message: '', website: '' };
export function ContactForm() {
  const [f, setF] = useState(EMPTY), [st, setSt] = useState({ kind: '', text: '' }), [busy, setBusy] = useState(false), [err, setErr] = useState({});
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); setErr((e) => (e[k] ? { ...e, [k]: '' } : e)); };
  const validate = () => {
    const e = {};
    if (f.first_name.trim().length < 1) e.first_name = 'Enter your first name.';
    if (f.last_name.trim().length < 1) e.last_name = 'Enter your last name.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
    if (f.message.trim().length < 5) e.message = 'Tell us a little more (at least a few words).';
    setErr(e); return !Object.keys(e).length;
  };
  const send = async (e) => {
    e.preventDefault(); setSt({ kind: '', text: '' });
    if (!validate()) return;
    setBusy(true);
    try { await api.post('/api/contact', f); setSt({ kind: 'ok', text: 'Thank you. Your message has been sent and we will reply soon.' }); setF(EMPTY); }
    catch (x) { setSt({ kind: 'err', text: x.message }); } finally { setBusy(false); }
  };
  if (st.kind === 'ok') {
    return (
      <div className="ct-done" role="status"><span className="ct-tick">{Icon.check}</span><h3>Message sent</h3><p>{st.text}</p><Button variant="tonal" onClick={() => setSt({ kind: '', text: '' })}>Send another message</Button></div>
    );
  }
  return (
    <form className="form ct-form" onSubmit={send} noValidate>
      <div className="hp" aria-hidden="true"><label>Leave this field empty<input type="text" tabIndex="-1" autoComplete="off" value={f.website} onChange={(e) => set('website')(e.target.value)} /></label></div>
      <div className="row2"><TextField label="First name" required autoComplete="given-name" value={f.first_name} onChange={set('first_name')} error={!!err.first_name} errorText={err.first_name || ''} />
        <TextField label="Last name" required autoComplete="family-name" value={f.last_name} onChange={set('last_name')} error={!!err.last_name} errorText={err.last_name || ''} /></div>
      <div className="row2"><TextField label="Email" type="email" required autoComplete="email" value={f.email} onChange={set('email')} error={!!err.email} errorText={err.email || ''} />
        <TextField label="Phone (optional)" type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={set('phone')} /></div>
      <TextField label="Message" multiline rows={5} required value={f.message} onChange={set('message')} error={!!err.message} errorText={err.message || ''} />
      <div className="ct-actions"><Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</Button>
        {st.kind === 'err' && <p className="form-status err" role="alert">{st.text}</p>}</div>
    </form>
  );
}

const dirHref = (s) => s.dir || (hasPin(s) ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : '');

function BranchCard({ s, d, on, noPin, onOrder, onSelect, onHover }) {
  const st = storeStatus(s);
  return (
    <article className={'m3-card outlined sb-card' + (on ? ' on' : '')} id={'sb-' + s.id} onMouseEnter={() => onHover(s.id)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(s.id)} onBlur={() => onHover(null)}>
      <header><div><h3>{s.name}</h3><p className="sb-area">{s.area}{s.city ? ' · ' + s.city : ''}</p></div>
        <span className={'sb-chip ' + (s.openNow ? 'open' : 'shut')}><i aria-hidden="true" />{s.openNow ? 'Open' : 'Closed'}</span></header>
      <address>{s.address}</address>
      <p className="sb-hrs"><b>{st.text}</b>{d != null ? <span>{fmtKm(d)} from you</span> : noPin ? <span>Location not set yet</span> : null}</p>
      <div className="sb-acts">
        {s.acceptingOrders ? <Button variant="filled" onClick={() => onOrder(s.id)}>Order from here</Button> : <span className="sb-off">Not taking online orders</span>}
        {hasPin(s) ? <Button variant="tonal" onClick={() => onSelect(s.id)} aria-pressed={on}>Show on map</Button> : null}
        {s.phone && <Button variant="text" href={'tel:' + s.phone} aria-label={'Call ' + s.name}>Call</Button>}
        {dirHref(s) && <Button variant="text" href={dirHref(s)} target="_blank" rel="noopener noreferrer" aria-label={'Directions to ' + s.name}>Directions</Button>}
      </div>
    </article>
  );
}

export default function Stores() {
  const { stores, storesErr, chooseStore, cart, storeId } = useShop();
  const nav = useNavigate(), nm = useNearMe();
  const [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [pend, setPend] = useState(null), [sel, setSel] = useState(null), [hov, setHov] = useState(null);
  const t = q.trim().toLowerCase();
  const list = useMemo(() => {
    const base = stores.filter((s) => (flt !== 'open' || storeStatus(s).open) && (s.name + ' ' + s.area + ' ' + s.address + ' ' + s.city).toLowerCase().includes(t));
    return nm.coords ? sortByDistance(base, nm.coords) : base.map((s) => ({ s, d: null }));
  }, [stores, flt, t, nm.coords]);
  const order = (id, ok) => { if (!ok && storeId && storeId !== id && cart.length) { setPend(id); return; } chooseStore(id); nav('/shop'); };
  // pin click: bring its card into view inside the list without hijacking page scroll
  const pick = (id, from) => {
    setSel(id);
    if (from === 'pin' && id) { const el = document.getElementById('sb-' + id); if (el) el.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  };
  const cityText = [...new Set(stores.map((s) => s.city))].join(' and ');
  return (
    <>
      <div className="has-amap sb-hero"><AhmedabadArt className="bg-l" />
        <PageHero bg="#1f5a33" crumb="Stores" title={<>Find a Das Khaman<br /><em>near you.</em></>} lead={`${stores.length || 16} stores${cityText ? ' across ' + cityText : ''}. Search by area, check today's status, call ahead or get directions in one tap.`} dish="hero-sev-khamni" dishAlt="">
          <div className="btn-row"><Button className="on-dark" variant="tonal" href="#all-stores">Browse all stores</Button><Button className="on-dark-o" variant="outlined" href="#contact">Contact us</Button></div>
        </PageHero>
      </div>
      <section className="sec sec-tint" id="all-stores" aria-labelledby="allT"><div className="wrap">
        <div className="sec-head"><p className="eyebrow">All stores</p><h2 id="allT">Find a store and order for pickup</h2><p className="sec-lead">Pick a store from the list or the map. Tap near me to see the closest one first.</p></div>
        <div className="sb-tools">
          <TextField className="sb-search" type="search" label="Search by area, e.g. Bopal" aria-label="Search stores" autoComplete="off" value={q} onChange={setQ} has-leading-icon><span slot="leading-icon" aria-hidden="true">{Icon.search}</span></TextField>
          <ChipFilter label="Filter stores" value={flt} onChange={setFlt} options={[{ value: 'all', label: 'All stores' }, { value: 'open', label: 'Open now' }]} />
          <Button className="sb-near" variant="tonal" onClick={nm.request} disabled={nm.state === 'loading'} icon={nm.state === 'loading' ? <Spinner style={{ '--md-circular-progress-size': '18px' }} aria-label="Finding your location" /> : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>}>{nm.state === 'loading' ? 'Finding you…' : nm.coords ? 'Update my location' : 'Near me'}</Button>
          <span className="sb-count" aria-live="polite">{list.length} {list.length === 1 ? 'store' : 'stores'}{nm.coords ? ', nearest first' : ''}</span>
        </div>
        <NearNote nm={nm} onRetry={nm.request} />
        {storesErr && <p className="empty">{storesErr}</p>}
        <div className="sb-split">
          <div className="sb-listcol">
            <ul className="sb-grid">{list.map(({ s, d }) => <li key={s.id}><BranchCard s={s} d={d} noPin={!!nm.coords && !hasPin(s)} on={sel === s.id} onOrder={order} onSelect={(id) => pick(id)} onHover={setHov} /></li>)}</ul>
            {!list.length && stores.length > 0 && <p className="empty">{flt === 'open' ? 'No store is open right now. Clear the filter to see all stores.' : 'No stores match that search. Try an area name like Bopal or Navrangpura.'}</p>}
          </div>
          <div className="sb-mapcol"><StoreMap browse near={nm} sel={sel} onSel={pick} hoverId={hov} visible={list.map((r) => r.s.id)} onPicked={() => {}} /></div>
        </div>
        <ConfirmDialog open={pend != null} title="Change branch?" confirmLabel="Change branch" onConfirm={() => { const id = pend; setPend(null); order(id, true); }} onClose={() => setPend(null)}>Changing store will empty your cart because menus can differ.</ConfirmDialog>
      </div></section>
      <section className="sec" id="contact" aria-labelledby="ctT"><div className="wrap ct-grid">
        <div className="ct-main">
          <p className="eyebrow">Contact us</p><h2 id="ctT">Questions or feedback?</h2>
          <p className="sec-lead">Send us a message and we will reply by email. For an order that is already placed, call the branch directly.</p>
          <div className="m3-card outlined ct-card"><ContactForm /></div>
        </div>
        <aside className="ct-side" aria-label="Contact details">
          <div className="m3-card filled ct-info">
            <h3>Reach us directly</h3>
            <a className="cc" href="tel:8866179900"><span>{Icon.phone}</span><div><h4>Call</h4><p>8866179900</p></div></a>
            <a className="cc" href="mailto:daskhaman1922@gmail.com"><span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg></span><div><h4>Email</h4><p>daskhaman1922@gmail.com</p></div></a>
            <div className="cc"><span>{Icon.pin}</span><div><h4>Head office</h4><address>Khamanwala Food Products Pvt. Ltd., Plot No. 58/1, Sharon Silver Estate, B/H Silver Oak College, Prasang Party Plot Road, Off S.G. Highway, Gota, Ahmedabad - 382481, Gujarat, India</address></div></div>
          </div>
          <div className="m3-card outlined ct-event"><h3>Planning an event?</h3><p>Book a live khaman counter for your guests.</p><Button variant="tonal" to="/live-counters">Live counter enquiry</Button></div>
        </aside>
      </div></section>
    </>
  );
}
