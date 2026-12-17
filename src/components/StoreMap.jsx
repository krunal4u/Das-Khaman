import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Button, ChipFilter, ConfirmDialog, IconButton, Spinner, TextField } from './m3/index.jsx';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import { useScrollLock } from '../lib/scrollLock.js';
import { useDialog } from '../lib/useDialog.js';
import { DAY_KEYS, fmtTime } from '../lib/api.js';
import { NEAR_TEXT, fmtKm, hasPin, haversineKm, nearestOpen, sortByDistance, useNearMe } from '../lib/nearMe.js';

export const PIN = '<svg viewBox="-24 -44 48 56" width="48" height="56" overflow="visible" aria-hidden="true"><path d="M0-36c-11.6 0-20 8.4-20 20 0 15 20 33 20 33s20-18 20-33c0-11.6-8.4-20-20-20z" class="pn-b"/><circle cy="-16" r="8" class="pn-c"/></svg>';
const STAR = <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z" /></svg>;
const km = haversineKm;

// Next time the store opens, as { when: 'today'|'tomorrow'|'Mon'…, at: 'HH:MM' } (Indian time)
function nextOpen(s) {
  const now = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000), mins = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getTime() + i * 864e5), key = DAY_KEYS[(d.getDay() + 6) % 7], h = s.hours && s.hours[key];
    if (!h || h.closed) continue;
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if ((s.closedDates || []).includes(iso)) continue;
    const [oh, om] = h.open.split(':').map(Number);
    if (i === 0 && mins >= oh * 60 + om) continue;
    return { when: i === 0 ? 'today' : i === 1 ? 'tomorrow' : key[0].toUpperCase() + key.slice(1), at: h.open };
  }
  return null;
}
export function storeStatus(s) {
  if (!s.acceptingOrders) return { cls: 'no', text: 'Not taking online orders', open: false };
  if (s.openNow) return { cls: 'ok', text: 'Open now · until ' + fmtTime(s.today.close), open: true };
  const n = nextOpen(s), closedToday = !!(s.today && s.today.closed);
  // today's status only, never the weekly timetable
  return { cls: 'no', text: closedToday ? 'Closed today' : n ? 'Closed · opens ' + (n.when === 'today' ? '' : n.when + ' ') + fmtTime(n.at) : 'Closed', open: false, next: n };
}

// Inline tonal message for the near-me flow (loading / error with a fallback).
export function NearNote({ nm, onRetry }) {
  if (nm.state === 'loading') return <p className="nm-note" role="status"><Spinner style={{ '--md-circular-progress-size': '20px' }} aria-label="Finding your location" />Finding your location…</p>;
  const txt = NEAR_TEXT[nm.state]; if (!txt) return null;
  return <div className="nm-note err" role="alert"><span>{txt}</span>{onRetry && nm.state !== 'insecure' && nm.state !== 'unsupported' && <Button variant="text" onClick={onRetry}>Try again</Button>}</div>;
}

export default function StoreMap({ onPicked, browse, sel: selP, onSel, hoverId, visible, near: nearP }) {
  const { stores, store: current, chooseStore, cart } = useShop();
  const nav = useNavigate();
  const own = useNearMe(), nm = nearP || own, me = nm.coords;
  const mapEl = useRef(null), map = useRef(null), markers = useRef({}), youRef = useRef(null), listRef = useRef(null);
  const [q, setQ] = useState(''), [filt, setFilt] = useState('all'), [selI, setSelI] = useState(null), [msg, setMsg] = useState(''), [modal, setModal] = useState(null);
  const sel = onSel ? selP : selI, setSel = onSel || setSelI;
  const mdlRef = useRef(null);
  useScrollLock(!!modal); useDialog(mdlRef, !!modal);
  const located = useMemo(() => stores.filter(hasPin), [stores]);
  const dist = (s) => (me && hasPin(s) ? km(me, [Number(s.lat), Number(s.lng)]) : null);
  const rows = useMemo(() => stores.filter((s) => (s.name + ' ' + s.area + ' ' + s.address).toLowerCase().includes(q.trim().toLowerCase()) && (filt === 'all' || storeStatus(s).open))
    .map((s) => ({ s, d: dist(s), st: storeStatus(s) })).sort((a, b) => (me ? (a.d ?? 1e9) - (b.d ?? 1e9) : 0)), [stores, q, filt, me]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => (visible ? new Set(visible) : null), [visible]);

  // create the map once
  useEffect(() => {
    // One-finger drag is off on touch screens so the map never traps a vertical page scroll; pinch and the store list still work.
    const m = L.map(mapEl.current, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false }).setView([23.03, 72.57], 11);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    m.on('click', () => setSel(null));
    const c = m.getContainer(); c.addEventListener('click', () => m.scrollWheelZoom.enable()); c.addEventListener('mouseleave', () => m.scrollWheelZoom.disable());
    map.current = m; const inv = setTimeout(() => m.invalidateSize(), 300);
    return () => { clearTimeout(inv); m.stop(); m.remove(); map.current = null; markers.current = {}; };
  }, []);

  // (re)draw the pins when store data changes
  useEffect(() => {
    const m = map.current; if (!m) return;
    Object.values(markers.current).forEach((x) => x.remove()); markers.current = {};
    located.forEach((s, i) => {
      const open = storeStatus(s).open;
      markers.current[s.id] = L.marker([s.lat, s.lng], { title: s.name + ', ' + s.area, riseOnHover: true, icon: L.divIcon({ className: 'sm-pin' + (current && current.id === s.id ? ' mine' : '') + (open ? '' : ' closed'), html: '<span class="pn-pulse"></span><span class="pn-g" style="animation-delay:' + i * 70 + 'ms">' + PIN + '</span><span class="pn-t"></span>', iconSize: [48, 56], iconAnchor: [24, 52] }) })
        .addTo(m).on('click', (e) => { L.DomEvent.stopPropagation(e); setSel(s.id, 'pin'); });
      const t = markers.current[s.id].getElement().querySelector('.pn-t'); if (t) t.textContent = s.name.replace(/ \(.*/, '');
    });
    if (located.length) m.fitBounds(L.latLngBounds(located.map((s) => [s.lat, s.lng])), { padding: [60, 60], animate: false });
  }, [located, current]);

  // highlight / dim pins (selected, hovered card, or filtered out)
  useEffect(() => {
    Object.entries(markers.current).forEach(([id, mk]) => { const el = mk.getElement(); if (!el) return; el.classList.toggle('on', id === sel || id === hoverId); el.classList.toggle('dim', shown ? !shown.has(id) : !rows.some((r) => r.s.id === id)); mk.setZIndexOffset(id === sel || id === hoverId ? 1000 : 0); });
  }, [sel, hoverId, rows, shown, located]);

  const picked = stores.find((s) => s.id === sel) || null;
  useEffect(() => {
    const m = map.current; if (!m || !picked || !hasPin(picked)) return;
    const pt = m.project([picked.lat, picked.lng], 15); m.flyTo(m.unproject(pt.add([0, innerWidth <= 860 ? 110 : 80]), 15), 15, { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.8 });
    const row = !browse && listRef.current && listRef.current.querySelector('.sm-row.on'); if (row) listRef.current.scrollTo({ top: row.offsetTop - listRef.current.offsetTop - 8, behavior: 'smooth' });
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const showAll = () => { setSel(null); if (map.current && located.length) map.current.fitBounds(L.latLngBounds(located.map((s) => [s.lat, s.lng])), { padding: [60, 60] }); };

  const [pend, setPend] = useState(null);
  const commit = (id, pickup, ok) => {
    if (!ok && current && current.id !== id && cart.length) { setPend({ id, pickup }); return; }
    chooseStore(id);
    if (pickup) localStorage.setItem('dk_pickup', JSON.stringify(pickup));
    (onPicked || (() => nav('/shop')))(id);
  };
  const go = (s) => { const st = storeStatus(s); if (st.open) commit(s.id); else setModal(s); };
  // "you are here" marker + accuracy circle, then jump to the nearest open branch
  useEffect(() => {
    const m = map.current; if (!m) return undefined;
    if (youRef.current) { youRef.current.remove(); youRef.current = null; }
    if (!me) { setMsg(''); return undefined; }
    const g = L.layerGroup().addTo(m);
    if (nm.accuracy) L.circle(me, { radius: Math.min(nm.accuracy, 5000), color: '#2563eb', weight: 1, fillColor: '#2563eb', fillOpacity: 0.12, interactive: false }).addTo(g);
    L.circleMarker(me, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(g).bindTooltip('You are here');
    youRef.current = g;
    const sorted = sortByDistance(located, me);
    if (!sorted.length || sorted[0].d > 60) { setMsg('You seem to be far from Ahmedabad. Pick a store from the list.'); return undefined; }
    const open = nearestOpen(located, me, (x) => storeStatus(x).open)[0];
    setMsg('Nearest: ' + sorted[0].s.name + ' (' + fmtKm(sorted[0].d) + ')' + (open && open.s.id !== sorted[0].s.id ? '. Nearest open: ' + open.s.name + ' (' + fmtKm(open.d) + ')' : ''));
    setSel((open || sorted[0]).s.id);
    return undefined;
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const alts = modal ? located.concat(stores.filter((s) => !hasPin(s))).filter((s) => s.id !== modal.id && storeStatus(s).open).map((s) => ({ s, d: me && hasPin(s) ? km(me, [s.lat, s.lng]) : hasPin(modal) && hasPin(s) ? km([modal.lat, modal.lng], [s.lat, s.lng]) : null })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)).slice(0, 3) : [];
  const dirHref = (s) => s.dir || (hasPin(s) ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : '');

  return (
    <div className={'sm' + (browse ? ' browse' : '')} onKeyDown={(e) => { if (e.key === 'Escape') { if (modal) setModal(null); else if (sel) setSel(null); } }}>
      {!browse && <div className="sm-panel">
        <div className="sm-ph"><p className="sm-k">{browse ? 'Store locator' : 'Step 1 · Pickup'}</p><p className="sm-title">{browse ? 'Find a store near you' : 'Which store are you collecting from?'}</p><p>Each store has its own menu, stock and timings.</p></div>
        <div className="sm-tools">
          <TextField className="sm-q" type="search" label="Search area, e.g. Bopal" aria-label="Search stores" value={q} onChange={setQ} has-leading-icon><span slot="leading-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span></TextField>
          <Button className="sm-loc" variant="tonal" onClick={nm.request} disabled={nm.state === 'loading'} icon={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>}>Near me</Button>
        </div>
        <ChipFilter label="Filter" className="sm-filter" value={filt} onChange={setFilt} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open now' }]} />
        <ul className="sm-list" ref={listRef}>
          {rows.map(({ s, d, st }, i) => (
            <li key={s.id}><button type="button" className={'sm-row' + (sel === s.id ? ' on' : '')} style={{ '--i': Math.min(i, 14) }} onClick={() => setSel(s.id)}>
              <span className={'sm-dot ' + st.cls} /><span className="sm-t"><b>{s.name}</b><small>{s.area} &middot; {st.text}</small></span>
              {s.rating && <span className="sm-rt">{STAR}{s.rating}</span>}{d != null ? <span className="sm-km">{fmtKm(d)}</span> : me && !hasPin(s) ? <span className="sm-km">location not set yet</span> : null}{current && current.id === s.id && <em>Your store</em>}</button></li>))}
          {!rows.length && <li className="sm-none">No store matches. Try another area{filt === 'open' ? ' or show closed stores too' : ''}.</li>}
        </ul>
        <NearNote nm={nm} onRetry={nm.request} />
        {me && <p className="sm-msg" role="status">{msg}</p>}
      </div>}
      <div className="sm-map">
        {browse && me && msg && <p className="sm-toast" role="status">{msg}</p>}
        <div ref={mapEl} id="smmap" aria-label="Map of Das Khaman stores" />
        {picked && (
          <div className="sm-card">
            <IconButton className="sm-x" label="Close" onClick={() => setSel(null)}><span aria-hidden="true">&times;</span></IconButton>
            {picked.image && <img className="sm-ph-img" src={picked.image} alt="" width="640" height="420" />}
            <div className="sm-cb"><small>{picked.area}</small><h3>{picked.name}</h3>
              <p className="sm-meta">{picked.rating ? <span className="sm-rt">{STAR}{picked.rating}</span> : <span>No rating yet</span>}</p>
              <p className={'sm-st ' + storeStatus(picked).cls}><i />{storeStatus(picked).text}</p>
              {picked.notice && <p className="sm-hr">{picked.notice}</p>}
              <p className="sm-ad">{picked.address}</p>
              {!hasPin(picked) && <p className="sm-hr">Location not set yet.</p>}
              <div className="sm-cta"><Button className="sm-go" variant={storeStatus(picked).open ? 'filled' : 'tonal'} disabled={!picked.acceptingOrders} onClick={() => go(picked)} trailing={<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}>{storeStatus(picked).open ? 'Order from here' : 'Closed · see options'}</Button>
                {dirHref(picked) && <Button variant="outlined" href={dirHref(picked)} target="_blank" rel="noopener noreferrer">Directions</Button>}{picked.phone && <Button variant="outlined" href={'tel:' + picked.phone}>Call</Button>}</div></div>
          </div>)}
        {picked && located.length > 0 && <Button className="sm-all" variant="tonal" onClick={showAll}>Show all stores</Button>}
      </div>
      {modal && (
        <div className="sm-modal" role="dialog" aria-modal="true" aria-labelledby="smmt" ref={mdlRef}><div className="sm-mbg" onClick={() => setModal(null)} />
          <div className="sm-mbox"><span className="sm-mi">!</span><h3 id="smmt">{modal.name} is closed right now</h3>
            <p>{storeStatus(modal).next ? <>It opens {storeStatus(modal).next.when} at <b>{fmtTime(storeStatus(modal).next.at)}</b>. You can still order for later, or collect from a store that is open now.</> : 'Please collect from a store that is open now.'}</p>
            {alts.length ? <><p className="sm-mh">Open now near {me ? 'you' : modal.name}</p><ul className="sm-alt">{alts.map(({ s, d }) => <li key={s.id}><button type="button" onClick={() => { setModal(null); commit(s.id); }}><span className="sm-dot ok" /><span className="sm-t"><b>{s.name}</b><small>{s.area} &middot; {storeStatus(s).text}</small></span>{d != null && <span className="sm-km">{fmtKm(d)}</span>}</button></li>)}</ul></> : <p className="sm-mh">No other store is open at the moment.</p>}
            <div className="sm-macts">
              {storeStatus(modal).next && modal.acceptingOrders && <Button variant="filled" onClick={() => { const n = storeStatus(modal).next, [h, m] = n.at.split(':').map(Number), t = h * 60 + m + 15, slot = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); setModal(null); commit(modal.id, { mode: 'time', day: n.when === 'today' ? 'today' : 'tomorrow', time: slot }); }}>Order for later</Button>}
              <Button variant="text" onClick={() => setModal(null)}>Choose another store</Button></div></div></div>)}
      <ConfirmDialog open={!!pend} title="Change branch?" confirmLabel="Change branch" onConfirm={() => { const x = pend; setPend(null); commit(x.id, x.pickup, true); }} onClose={() => setPend(null)}>Changing store will empty your box because menus can differ.</ConfirmDialog>
    </div>
  );
}
