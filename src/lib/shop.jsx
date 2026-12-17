import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useShop = () => useContext(Ctx);
export const MULT = [1, 2, 3, 4];

const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export function ShopProvider({ children }) {
  const [stores, setStores] = useState([]);
  const [storesErr, setStoresErr] = useState('');
  const [storeId, setStoreId] = useState(() => rd('dk_store', null));
  const [data, setData] = useState(null); // { store, menu, addons, slots }
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState(() => rd('dk_cart', []));
  const [pickup, setPickupState] = useState(() => rd('dk_pickup', { mode: 'asap', day: 'today', time: '' }));
  const [toast, setToastMsg] = useState('');
  const tt = useRef();

  const showToast = useCallback((m) => { setToastMsg(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToastMsg(''), 2600); }, []);

  const [tick, setTick] = useState(0); // bumps whenever the server announces a change (live sections like best sellers refetch on it)
  const [ask, setAsk] = useState(null); // branch chooser prompt: { cb }
  const loadStores = useCallback(() => api.get('/api/stores').then((s) => { setStores(s); setStoresErr(''); }).catch((e) => setStoresErr(e.message)), []);
  useEffect(() => { loadStores(); }, [loadStores]);
  useEffect(() => { document.documentElement.classList.toggle('has-store', !!storeId); }, [storeId]);
  useEffect(() => { wr('dk_cart', cart); document.documentElement.classList.toggle('has-box', cart.length > 0); }, [cart]);

  const idRef = useRef(storeId); idRef.current = storeId;
  const reqId = useRef(0);
  const loadStore = useCallback(async (id, quiet) => {
    const my = ++reqId.current;
    if (!id) { setData(null); setLoading(false); return; }
    if (!quiet) { setLoading(true); setData((d) => (d && d.store && d.store.id === id ? d : null)); } // never show another branch's menu while this one loads
    try { const r = await api.get('/api/stores/' + id); if (my === reqId.current && idRef.current === id) setData(r); }
    catch (e) {
      if (my === reqId.current && e.status === 404) { // branch deleted or paused out of the list: reset everything that belonged to it
        setStoreId(null); wr('dk_store', null); setData(null); setCart([]);
        const reset = { mode: 'asap', day: 'today', time: '' }; wr('dk_pickup', reset); setPickupState(reset);
        showToast('That branch is no longer available. Please choose another one.');
      }
    }
    finally { if (my === reqId.current) setLoading(false); }
  }, [showToast]);
  useEffect(() => { loadStore(storeId); }, [storeId, loadStore]);
  // Live updates: the server pushes a "change" whenever an admin edits a store or menu; a slow poll + focus refresh is the fallback.
  useEffect(() => {
    const refresh = () => { setTick((n) => n + 1); loadStores(); if (idRef.current) loadStore(idRef.current, true); };
    let es; try { es = new EventSource('/api/events'); es.addEventListener('change', refresh); } catch { /* old browser */ }
    const t = setInterval(refresh, 60000);
    const vis = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('focus', vis);
    return () => { es && es.close(); clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', vis); };
  }, [loadStores, loadStore]);

  const items = useMemo(() => Object.fromEntries((data ? data.menu : []).map((m) => [m.id, m])), [data]);
  const addons = useMemo(() => Object.fromEntries((data ? data.addons : []).map((a) => [a.id, a])), [data]);

  // drop anything that is sold out / removed at this store
  useEffect(() => {
    if (!data || !cart.length) return;
    const gone = cart.filter((l) => !items[l.itemId] || items[l.itemId].available === false);
    if (gone.length) {
      setCart((c) => c.filter((l) => items[l.itemId] && items[l.itemId].available !== false));
      showToast('Some items are no longer available at this store and were removed from your order.');
    }
  }, [data, items]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseStore = useCallback((id) => {
    if (id !== storeId) { setCart([]); wr('dk_pickup', { mode: 'asap', day: 'today', time: '' }); setPickupState({ mode: 'asap', day: 'today', time: '' }); }
    wr('dk_store', id); setStoreId(id);
  }, [storeId]);
  const clearStore = useCallback(() => { setCart([]); wr('dk_store', null); setStoreId(null); setData(null); }, []);

  const unit = useCallback((l) => {
    const m = items[l.itemId]; if (!m) return 0;
    return Math.round(m.price * MULT[l.size]) + (l.add || []).reduce((s, id) => s + (addons[id] ? addons[id].price : 0), 0);
  }, [items, addons]);
  const gst = data ? data.store.gstPct || 0 : 0;
  const totals = useMemo(() => {
    const sub = cart.reduce((s, l) => s + unit(l) * l.qty, 0), tax = Math.round(sub * gst / 100);
    return { sub, tax, total: sub + tax, n: cart.reduce((s, l) => s + l.qty, 0) };
  }, [cart, unit, gst]);

  const sameLine = (a, b) => a.itemId === b.itemId && a.size === b.size && (a.add || []).join() === (b.add || []).join() && (a.note || '') === (b.note || '');
  const addLine = useCallback((line) => {
    setCart((c) => { const i = c.findIndex((x) => sameLine(x, line)); if (i > -1) return c.map((x, k) => (k === i ? { ...x, qty: Math.min(50, x.qty + line.qty) } : x)); return [...c, line]; });
    const m = items[line.itemId]; showToast(line.qty + ' × ' + (m ? m.name : 'item') + ' added to your order');
  }, [items, showToast]);
  const changeQty = useCallback((idx, d) => setCart((c) => c.flatMap((x, k) => { if (k !== idx) return [x]; const q = x.qty + d; return q < 1 ? [] : [{ ...x, qty: Math.min(50, q) }]; })), []);
  const removeLine = useCallback((idx) => setCart((c) => c.filter((_, k) => k !== idx)), []);
  const clearCart = useCallback(() => setCart([]), []);
  const setPickup = useCallback((p) => { wr('dk_pickup', p); setPickupState(p); }, []);
  const qtyOf = useCallback((itemId) => cart.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.qty, 0), [cart]);
  const quickQty = useCallback((itemId, d) => setCart((c) => { const i = c.map((l) => l.itemId).lastIndexOf(itemId); if (i < 0) return c; return c.flatMap((x, k) => { if (k !== i) return [x]; const q = x.qty + d; return q < 1 ? [] : [{ ...x, qty: q }]; }); }), []);

  const store = data ? data.store : (stores.find((s) => s.id === storeId) || null);
  const askBranch = useCallback((cb) => setAsk({ cb }), []);
  const value = { tick, ask, setAsk, askBranch, stores, storesErr, storeId, store, data, loading, items, addons, cart, totals, unit, pickup, setPickup, chooseStore, clearStore, addLine, changeQty, removeLine, clearCart, qtyOf, quickQty, toast, showToast, reload: () => loadStore(storeId, true) };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
