import { useCallback, useEffect, useRef, useState } from 'react';

// "Near me" helpers. Coordinates live only in React state: never stored, logged or sent anywhere.
export const haversineKm = (a, b) => {
  const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
export const hasPin = (s) => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)) && s.lat !== null && s.lng !== null && s.lat !== '' && s.lng !== '';
export const distTo = (s, coords) => (coords && hasPin(s) ? haversineKm(coords, [Number(s.lat), Number(s.lng)]) : null);
export const fmtKm = (d) => (d < 1 ? Math.max(0.1, Math.round(d * 10) / 10).toFixed(1) : d.toFixed(1)) + ' km';

// Branches with a pin sorted nearest first; branches without a pin follow, without a distance.
export function sortByDistance(stores, coords) {
  const rows = stores.map((s) => ({ s, d: distTo(s, coords) }));
  return rows.sort((a, b) => (a.d == null && b.d == null ? 0 : a.d == null ? 1 : b.d == null ? -1 : a.d - b.d));
}
export const nearestOpen = (stores, coords, isOpen = (s) => s.openNow && s.acceptingOrders !== false) => sortByDistance(stores, coords).filter((r) => r.d != null && isOpen(r.s));

export const NEAR_TEXT = {
  denied: 'Location permission is blocked for this site. Allow it in your browser settings, or search for your area below.',
  dismissed: 'The location prompt was dismissed. Tap the button to try again, or search for your area below.',
  timeout: 'Finding your location took too long. Try again, or search for your area below.',
  unavailable: 'Your device could not work out where you are. Search for your area or pick a branch below.',
  insecure: 'Location only works on a secure (https) connection. Search for your area or pick a branch below.',
  unsupported: 'This browser does not support location. Search for your area or pick a branch below.',
};

export function useNearMe() {
  const [st, setSt] = useState({ state: 'idle', coords: null, accuracy: null });
  const rid = useRef(0), dog = useRef(0);
  useEffect(() => () => { rid.current++; clearTimeout(dog.current); }, []);
  const clear = useCallback(() => { rid.current++; clearTimeout(dog.current); setSt({ state: 'idle', coords: null, accuracy: null }); }, []);
  const request = useCallback(() => {
    const id = ++rid.current; clearTimeout(dog.current);
    const fail = (state) => { if (id === rid.current) { clearTimeout(dog.current); setSt({ state, coords: null, accuracy: null }); } };
    if (typeof window !== 'undefined' && window.isSecureContext === false) return fail('insecure');
    if (typeof navigator === 'undefined' || !navigator.geolocation) return fail('unsupported');
    setSt({ state: 'loading', coords: null, accuracy: null });
    // the browser's own timeout does not count time spent on the permission prompt, so a prompt left open is treated as dismissed
    dog.current = setTimeout(() => fail('dismissed'), 30000);
    navigator.geolocation.getCurrentPosition(
      (p) => { if (id !== rid.current) return; clearTimeout(dog.current); setSt({ state: 'granted', coords: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy }); },
      (e) => fail(e && e.code === 1 ? (/dismiss/i.test(e.message || '') ? 'dismissed' : 'denied') : e && e.code === 3 ? 'timeout' : 'unavailable'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }, []);
  return { state: st.state, coords: st.coords, accuracy: st.accuracy, request, clear };
}
