import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import { Button, ConfirmDialog, Spinner, TextField } from './m3/index.jsx';
import { NearNote, PIN, storeStatus } from './StoreMap.jsx';
import { fmtKm, hasPin, nearestOpen, sortByDistance, useNearMe } from '../lib/nearMe.js';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dirHref = (s) => s.dir || (hasPin(s) ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : '');

// Home page "nearest branch" map: real OpenStreetMap tiles, a one-tap near-me flow and an Open now switch.
export default function HomeNearMap() {
  const { stores, store: current, chooseStore, cart } = useShop();
  const nav = useNavigate();
  const nm = useNearMe(), me = nm.coords;
  const mapEl = useRef(null), map = useRef(null), pins = useRef({}), you = useRef(null);
  const [openOnly, setOpenOnly] = useState(false), [feat, setFeat] = useState(null), [q, setQ] = useState(''), [pend, setPend] = useState(null);

  const located = useMemo(() => stores.filter(hasPin), [stores]);
  const isOpen = (s) => storeStatus(s).open;
  const visible = useMemo(() => located.filter((s) => !openOnly || storeStatus(s).open), [located, openOnly, stores]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranked = useMemo(() => (me ? sortByDistance(visible, me) : []), [visible, me]);
  const nearest = ranked[0] || null;
  const f = stores.find((s) => s.id === feat) || null;
  const fd = f && me && hasPin(f) ? (ranked.find((r) => r.s.id === f.id) || sortByDistance([f], me)[0]).d : null;
  const next = ranked.filter((r) => r.s.id !== (f && f.id)).slice(0, 3);
  const matches = q.trim().length > 1 ? stores.filter((s) => (s.name + ' ' + s.area + ' ' + s.address).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 4) : [];

  // create the map once
  useEffect(() => {
    const m = L.map(mapEl.current, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false }).setView([23.03, 72.57], 11);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    // the wheel only zooms once the map has been clicked, so page scrolling is never trapped
    const c = m.getContainer(); c.addEventListener('click', () => m.scrollWheelZoom.enable()); c.addEventListener('mouseleave', () => m.scrollWheelZoom.disable());
    map.current = m; const inv = setTimeout(() => m.invalidateSize(), 300);
    return () => { clearTimeout(inv); m.stop(); m.remove(); map.current = null; pins.current = {}; };
  }, []);

  // pins follow the Open now switch
  useEffect(() => {
    const m = map.current; if (!m) return;
    Object.values(pins.current).forEach((x) => x.remove()); pins.current = {};
    visible.forEach((s, i) => {
      pins.current[s.id] = L.marker([Number(s.lat), Number(s.lng)], { title: s.name + ', ' + s.area, riseOnHover: true, icon: L.divIcon({ className: 'sm-pin' + (isOpen(s) ? '' : ' closed'), html: '<span class="pn-pulse"></span><span class="pn-g" style="animation-delay:' + i * 60 + 'ms">' + PIN + '</span><span class="pn-t"></span>', iconSize: [48, 56], iconAnchor: [24, 52] }) })
        .addTo(m).on('click', () => setFeat(s.id));
      const t = pins.current[s.id].getElement().querySelector('.pn-t'); if (t) t.textContent = s.name.replace(/ \(.*/, '');
    });
    if (!me && visible.length) m.fitBounds(L.latLngBounds(visible.map((s) => [Number(s.lat), Number(s.lng)])), { padding: [50, 50], animate: false });
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { Object.entries(pins.current).forEach(([id, mk]) => { const el = mk.getElement(); if (el) { el.classList.toggle('on', id === feat); mk.setZIndexOffset(id === feat ? 1000 : 0); } }); }, [feat, visible]);

  // "you are here" + accuracy circle; then feature the nearest branch
  useEffect(() => {
    const m = map.current; if (!m) return;
    if (you.current) { you.current.remove(); you.current = null; }
    if (!me) return;
    const g = L.layerGroup().addTo(m);
    if (nm.accuracy) L.circle(me, { radius: Math.min(nm.accuracy, 5000), color: '#2563eb', weight: 1, fillColor: '#2563eb', fillOpacity: 0.12, interactive: false }).addTo(g);
    L.circleMarker(me, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(g).bindTooltip('You are here');
    you.current = g;
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me && nearest) setFeat(nearest.s.id); }, [me, nearest && nearest.s.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // fly to the featured branch (with you in frame when known)
  useEffect(() => {
    const m = map.current; if (!m || !f || !hasPin(f)) return;
    const dur = reduced() ? 0 : 0.8, p = [Number(f.lat), Number(f.lng)];
    if (me && fd != null && fd < 60) m.flyToBounds(L.latLngBounds([me, p]), { padding: [70, 70], maxZoom: 15, duration: dur });
    else m.flyTo(p, 15, { duration: dur });
  }, [feat]); // eslint-disable-line react-hooks/exhaustive-deps

  const order = (id, ok) => {
    if (!ok && current && current.id !== id && cart.length) { setPend(id); return; }
    chooseStore(id); nav('/shop');
  };
  const far = me && ranked.length && ranked[0].d > 60;
  const fs = f ? storeStatus(f) : null;

  return (
    <div className="hm">
      <div className="hm-side">
        <p className="eyebrow">Find your branch</p>
        <h3 className="hm-h">Nearest Das Khaman, one tap away</h3>
        <Button className="hm-find" variant="filled" onClick={nm.request} disabled={nm.state === 'loading'}
          icon={nm.state === 'loading' ? <Spinner style={{ '--md-circular-progress-size': '18px' }} aria-label="Finding your location" /> : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>}>
          {nm.state === 'loading' ? 'Finding you…' : me ? 'Update my location' : 'Find my nearest branch'}
        </Button>
        <p className="hm-priv">Your location stays on this device. It is not saved or sent anywhere.</p>
        <NearNote nm={nm} onRetry={nm.request} />
        {me && !ranked.length && <p className="nm-note err" role="status">{openOnly ? 'No branch with a map pin is open right now. Switch off “Open now” to see all branches.' : 'No branch has a map pin yet. Search by area below.'}</p>}
        {far && <p className="nm-note" role="status">You seem to be far from Ahmedabad. Pick a branch on the map instead.</p>}
        {f && (
          <div className="hm-card" role="region" aria-label="Selected branch" aria-live="polite">
            <small>{me && nearest && f.id === nearest.s.id ? 'Nearest ' + (openOnly ? 'open ' : '') + 'branch' : 'Selected branch'}</small>
            <h4>{f.name}</h4>
            <p className="hm-meta">{f.area}{fd != null ? ' · ' + fmtKm(fd) + ' away' : ''}</p>
            <p className={'sm-st ' + fs.cls}><i />{fs.text}</p>
            <div className="hm-acts">
              <Button variant="filled" disabled={!fs.open} onClick={() => order(f.id)}>{fs.open ? 'Order here' : 'Closed right now'}</Button>
              {dirHref(f) && <Button variant="outlined" href={dirHref(f)} target="_blank" rel="noopener noreferrer">Directions</Button>}
            </div>
          </div>
        )}
        {next.length > 0 && (
          <div className="hm-next"><p className="sm-mh">Next nearest</p>
            <ul>{next.map(({ s, d }) => <li key={s.id}><button type="button" onClick={() => setFeat(s.id)}><span className={'sm-dot ' + storeStatus(s).cls} /><span className="sm-t"><b>{s.name}</b><small>{s.area} · {storeStatus(s).text}</small></span><span className="sm-km">{fmtKm(d)}</span></button></li>)}</ul>
          </div>
        )}
        <div className="hm-fb">
          <TextField type="search" label="Or search by area, e.g. Bopal" aria-label="Search branches by area" autoComplete="off" value={q} onChange={setQ} />
          {matches.length > 0 && <ul className="hm-matches">{matches.map((s) => <li key={s.id}><button type="button" onClick={() => { setQ(''); if (hasPin(s)) { setOpenOnly(openOnly && storeStatus(s).open); setFeat(s.id); } else order(s.id); }}><b>{s.name}</b><small>{s.area}{hasPin(s) ? '' : ' · location not set yet'}</small></button></li>)}</ul>}
          {q.trim().length > 1 && !matches.length && <p className="hm-none">No branch matches that area.</p>}
        </div>
      </div>
      <div className="hm-map"><div ref={mapEl} className="hm-canvas" aria-label="Map of Das Khaman branches" /></div>
      <ConfirmDialog open={pend != null} title="Change branch?" confirmLabel="Change branch" onConfirm={() => { const id = pend; setPend(null); order(id, true); }} onClose={() => setPend(null)}>Changing store will empty your box because menus can differ.</ConfirmDialog>
    </div>
  );
}
