import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { adminApi, imgSrc } from '../lib/api.js';
import { Button, TextField } from '../components/m3/index.jsx';

const custom = (x) => (x.dirCustom != null ? x.dirCustom : !!x.dir && !x.dir.includes('google.com/maps/dir/?api=1&destination='));
const icon = L.divIcon({ className: 'ad-pin', html: '<svg viewBox="-24 -44 48 56" width="40" height="48" overflow="visible"><path d="M0-36c-11.6 0-20 8.4-20 20 0 15 20 33 20 33s20-18 20-33c0-11.6-8.4-20-20-20z" fill="#c8102e" stroke="#fff" stroke-width="3"/><circle cy="-16" r="7" fill="#fff"/></svg>', iconSize: [40, 48], iconAnchor: [20, 46] });

// Edit a store's map location: click the map, drag the pin, search an address, or use the device location.
export default function LocationPicker({ f, setF, showToast }) {
  const el = useRef(null), map = useRef(null), pin = useRef(null);
  const [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const place = (lat, lng, zoom) => {
    lat = Math.round(lat * 1e6) / 1e6; lng = Math.round(lng * 1e6) / 1e6;
    setF((x) => ({ ...x, lat, lng, dir: custom(x) ? x.dir : '', autoDir: !custom(x) }));
    if (zoom && map.current) map.current.setView([lat, lng], zoom);
  };
  useEffect(() => {
    const has = f.lat != null && f.lng != null && f.lat !== '' && f.lng !== '';
    const m = L.map(el.current, { scrollWheelZoom: false }).setView(has ? [f.lat, f.lng] : [23.03, 72.57], has ? 16 : 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
    m.on('click', (e) => place(e.latlng.lat, e.latlng.lng));
    m.getContainer().addEventListener('click', () => m.scrollWheelZoom.enable()); m.getContainer().addEventListener('mouseleave', () => m.scrollWheelZoom.disable());
    map.current = m; const inv = setTimeout(() => m.invalidateSize(), 200);
    return () => { clearTimeout(inv); m.stop(); m.remove(); map.current = null; pin.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current; if (!m) return;
    const has = f.lat !== '' && f.lat != null && f.lng !== '' && f.lng != null && Number.isFinite(+f.lat) && Number.isFinite(+f.lng);
    if (!has) { if (pin.current) { pin.current.remove(); pin.current = null; } return; }
    if (!pin.current) { pin.current = L.marker([+f.lat, +f.lng], { icon, draggable: true }).addTo(m); pin.current.on('dragend', () => { const p = pin.current.getLatLng(); place(p.lat, p.lng); }); }
    else pin.current.setLatLng([+f.lat, +f.lng]);
    const pt = L.latLng(+f.lat, +f.lng); if (!m.getBounds().contains(pt)) m.setView(pt, Math.max(m.getZoom(), 15)); // typed coordinates outside the view: follow them
  }, [f.lat, f.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Try the full address first, then shorter and shorter versions (street-level details often are not in OpenStreetMap)
  const search = async () => {
    setBusy(true); setNote("");
    const parts = (f.address || "").split(",").map((x) => x.replace(/\s*-\s*\d{6}$/, "").trim()).filter(Boolean), city = f.city || "Ahmedabad";
    const tries = [];
    for (let i = 0; i < parts.length && tries.length < 4; i++) tries.push(parts.slice(i).join(", "));
    if (f.area) tries.push(f.area + ", " + city);
    try {
      for (let i = 0; i < tries.length; i++) {
        if (i) await new Promise((r) => setTimeout(r, 1100));
        const q = encodeURIComponent(tries[i] + (new RegExp(city, "i").test(tries[i]) ? "" : ", " + city));
        const r = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=" + q)).json();
        if (r.length) { place(+r[0].lat, +r[0].lon, i === 0 ? 17 : 16); setNote(i === 0 ? "Pin placed from the address. Drag it if it is not exact." : "Only the area could be found, so the pin is approximate. Drag it onto the shop (zoom in first)."); return; }
      }
      setNote("Address not found. Click the map to place the pin.");
    } catch { setNote("Address search is unavailable. Click the map to place the pin."); } finally { setBusy(false); }
  };
  const mine = () => {
    if (!navigator.geolocation) return setNote('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition((p) => place(p.coords.latitude, p.coords.longitude, 17), () => setNote('Could not get your location. Allow location access, or click the map.'), { timeout: 8000 });
  };
  const file = useRef();
  const upload = (e) => {
    const g = e.target.files[0]; if (!g) return; if (g.size > 2.4e6) return showToast('Image is too large (max 2.5 MB).');
    const r = new FileReader(); r.onload = async () => { try { const u = await adminApi.post('/upload', { dataUrl: r.result }); setF((x) => ({ ...x, image: u.url })); } catch (x) { showToast(x.message); } }; r.readAsDataURL(g);
  };
  const dir = f.dir || (f.lat !== '' && f.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}` : '');
  return (
    <section className="ad-card"><h2>Location on the map</h2>
      <p className="ad-hint" style={{ marginTop: 0 }}>This is where customers see the store on the map and the pin that “Directions” opens. Click the map, drag the pin, or type the coordinates.</p>
      <div className="ad-btns" style={{ margin: '.6rem 0' }}>
        <Button variant="tonal" onClick={search} disabled={busy}>{busy ? 'Searching…' : 'Find the address on the map'}</Button>
        <Button variant="outlined" onClick={mine}>Use my current location</Button>
        <Button variant="text" onClick={() => { setF((x) => ({ ...x, lat: '', lng: '', dir: custom(x) ? x.dir : '', autoDir: !custom(x) })); setNote(''); }}>Remove pin</Button></div>
      {note && <p className="ad-hint">{note}</p>}
      <div ref={el} className="ad-map" aria-label="Pick the store location" />
      <div className="ad-form2" style={{ marginTop: '.8rem' }}>
        <TextField label="Latitude" type="number" step="0.000001" placeholder="23.0395" value={f.lat ?? ''} onChange={(v) => setF((x) => ({ ...x, lat: v, dir: custom(x) ? x.dir : '', autoDir: !custom(x) }))} />
        <TextField label="Longitude" type="number" step="0.000001" placeholder="72.5645" value={f.lng ?? ''} onChange={(v) => setF((x) => ({ ...x, lng: v, dir: custom(x) ? x.dir : '', autoDir: !custom(x) }))} />
        <TextField className="wide" label="Directions link (filled from the pin; edit to use your own link)" placeholder={dir} value={f.dir || ''} onChange={(v) => setF((x) => ({ ...x, dir: v, dirCustom: !!v.trim(), autoDir: !v.trim() }))} />
        {dir && <a className="ad-hint wide" href={dir} target="_blank" rel="noopener noreferrer">Test the directions link ↗</a>}
        <div className="ad-f wide"><span>Store photo (shown on the map card)</span>
          <div className="ad-imgpick"><span className="ad-thumb big"><img src={imgSrc(f.image)} alt="" /></span>
            <div className="ad-btns"><Button variant="outlined" onClick={() => file.current.click()}>Upload photo</Button><Button variant="text" onClick={() => setF({ ...f, image: '' })}>Remove</Button></div>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} /></div></div>
      </div>
    </section>
  );
}
