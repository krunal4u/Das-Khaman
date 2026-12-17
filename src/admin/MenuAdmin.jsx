import { useEffect, useMemo, useRef, useState } from 'react';
import { adminApi, imgSrc, rs } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { AI, Dlg, useConfirm } from './ui.jsx';
import { Badge, Button, ChipFilter, IconButton, Select, Spinner, SwitchField, TextField } from '../components/m3/index.jsx';

const KINDS = { k: ['By weight', '250 g'], d: ['By the dozen', '6 pcs'], p: ['By the piece (packs of 5)', '5 pcs'], g: ['By the glass', '1 glass'] };
const MULT = [1, 2, 3, 4];
const SZ = { k: ['250 g', '500 g', '750 g', '1 kg'], d: ['6 pcs', '12 pcs', '18 pcs', '24 pcs'], p: ['5 pcs', '10 pcs', '15 pcs', '20 pcs'], g: ['1 glass', '2 glasses', '3 glasses', '4 glasses'] };
const LIBRARY = ['menu-sada-khaman', 'menu-mariwala-khaman', 'menu-dahiwala-khaman', 'menu-tam-tam-khaman', 'menu-greenfry-khaman', 'menu-dahi-tam-tam-khaman', 'menu-sandwich-dhokla', 'menu-sev-khamni', 'menu-fulwadi', 'menu-buffwada', 'menu-chinese-samosa', 'menu-toast-khaman', 'hero-patra', 'hero-idada', 'hero-samosa', 'hero-khaman-bowl', 'hero-sev-khamni'];
const BLOBS = ['#f6b823', '#e8a21c', '#ffcf4d', '#2a6e3e', '#3d8b52', '#d8541f', '#c8553a', '#a60f27'];
const blank = { name: '', cat: '', price: '', kind: 'k', desc: '', badge: '', image: '', blob: '#f6b823', available: true, bestSeller: false };

function Editor({ item, cats, storeId, onClose, onSaved }) {
  const { showToast } = useAdmin();
  const [f, setF] = useState(item ? { ...item } : { ...blank, cat: cats[0] || '' }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const file = useRef(), form = useRef();
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const upload = (e) => {
    const file0 = e.target.files[0]; if (!file0) return;
    if (file0.size > 2.4e6) return setErr('Image is too large (max 2.5 MB).');
    const r = new FileReader();
    r.onload = async () => { try { const u = await adminApi.post('/upload', { dataUrl: r.result }); setF((x) => ({ ...x, image: u.url })); setErr(''); } catch (x) { setErr(x.message); } };
    r.readAsDataURL(file0);
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const body = { name: f.name, cat: f.cat, price: f.price, kind: f.kind, desc: f.desc, badge: f.badge, image: f.image, blob: f.blob, available: f.available, bestSeller: !!f.bestSeller };
    try { const r = item ? await adminApi.patch('/items/' + item.id, body) : await adminApi.post('/stores/' + storeId + '/items', body); showToast(item ? 'Item saved' : 'Item added'); onSaved(r); }
    catch (x) { setErr(x.message); setBusy(false); }
  };
  const p = +f.price || 0;
  return (
    <Dlg wide title={item ? 'Edit item' : 'Add a new item'} onClose={onClose} formId="edForm"
      actions={<><Button variant="text" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => form.current && form.current.requestSubmit()}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add item'}</Button></>}>
      <form slot="content" id="edForm" ref={form} onSubmit={save} noValidate={false}>
        <div className="ad-form2">
          <TextField className="wide" label="Item name" required maxLength={80} value={f.name} onChange={set('name')} />
          <TextField label="Category" required maxLength={40} placeholder="e.g. Fresh Varieties" supportingText={cats.length ? 'Existing: ' + cats.join(', ') : ''} value={f.cat} onChange={set('cat')} />
          <Select label="Sold" value={f.kind} onChange={set('kind')} options={Object.entries(KINDS).map(([k, v]) => ({ value: k, label: v[0] }))} />
          <TextField label={'Price for ' + SZ[f.kind][0] + ' (₹)'} type="number" min="0" step="1" required value={f.price} onChange={set('price')} />
          <TextField label="Badge (optional)" maxLength={20} placeholder="Signature, New…" value={f.badge} onChange={set('badge')} />
          <p className="ad-hint wide">Customers can pick: {SZ[f.kind].map((s, i) => s + ' ' + rs(Math.round(p * MULT[i]))).join(' · ')}</p>
          <TextField className="wide" label="Description" multiline rows={3} maxLength={300} value={f.desc} onChange={set('desc')} />
          <div className="ad-f wide"><span>Photo</span>
            <div className="ad-imgpick">
              <span className="ad-thumb big" style={{ '--c': f.blob }}><img src={imgSrc(f.image)} alt="" /></span>
              <div><div className="ad-btns"><Button variant="outlined" onClick={() => file.current.click()}>Upload photo</Button><Button variant="text" onClick={() => setF({ ...f, image: '' })}>Use logo</Button></div>
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} />
                <div className="ad-lib" role="listbox" aria-label="Photo library">{LIBRARY.map((n) => <button key={n} type="button" className={f.image === `/assets/img/${n}.webp` ? 'on' : ''} onClick={() => setF({ ...f, image: `/assets/img/${n}.webp` })}><img src={`/assets/img/${n}.webp`} alt={n} loading="lazy" /></button>)}</div></div></div></div>
          <div className="ad-f wide"><span>Card colour</span><div className="ad-swatches">{BLOBS.map((c) => <button key={c} type="button" aria-label={c} className={f.blob === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, blob: c })} />)}</div></div>
          <SwitchField className="wide" label="Available to order now" selected={!!f.available} onChange={(v) => setF({ ...f, available: v })} />
          <SwitchField className="wide" label="Best seller" hint="Pinned to the home page Best sellers section when there are too few real orders to rank by." selected={!!f.bestSeller} onChange={(v) => setF({ ...f, bestSeller: v })} />
        </div>
        {err && <p className="ad-err" role="alert">{err}</p>}
      </form>
    </Dlg>
  );
}

function PriceField({ it, patch }) {
  const [v, setV] = useState(String(it.price));
  useEffect(() => setV(String(it.price)), [it.price]);
  return <TextField className="ad-price" label={'₹ / ' + it.sizes[0][1]} aria-label={'Price for ' + it.name} type="number" min="0" value={v} onChange={setV}
    onBlur={() => { const n = Math.round(+v); if (v !== '' && n !== it.price && n >= 0) patch(it, { price: n }, 'Price updated'); else setV(String(it.price)); }} />;
}

export default function MenuAdmin() {
  const { storeId, store, stores, showToast, refreshStores } = useAdmin();
  const confirm = useConfirm();
  const [items, setItems] = useState(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [cat, setCat] = useState('All'), [stock, setStock] = useState('all'), [edit, setEdit] = useState(null), [copyFrom, setCopyFrom] = useState('');
  const load = () => { if (!storeId) return; setItems(null); adminApi.get('/stores/' + storeId + '/items').then((r) => { setItems(r); setErr(''); }).catch((e) => setErr(e.message)); };
  useEffect(load, [storeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = useMemo(() => { const c = []; (items || []).forEach((i) => { if (!c.includes(i.cat)) c.push(i.cat); }); return c; }, [items]);
  const shown = (items || []).filter((i) => (cat === 'All' || i.cat === cat) && (stock === 'all' || (stock === 'sold') === (i.available === false)) && i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const patch = async (it, body, msg) => {
    const prev = items; setItems((l) => l.map((x) => (x.id === it.id ? { ...x, ...body } : x)));
    try { const r = await adminApi.patch('/items/' + it.id, body); setItems((l) => l.map((x) => (x.id === it.id ? r : x))); if (msg) showToast(msg); refreshStores(); } catch (e) { setItems(prev); showToast(e.message); }
  };
  const remove = async (it) => { if (!(await confirm({ title: 'Remove item?', text: `Remove "${it.name}" from ${store.name}'s menu? Customers will no longer see it.`, confirmLabel: 'Remove', danger: true }))) return; try { await adminApi.del('/items/' + it.id); setItems((l) => l.filter((x) => x.id !== it.id)); showToast('Item removed'); refreshStores(); } catch (e) { showToast(e.message); } };
  const bulk = async (on) => { if (!(await confirm({ title: on ? 'Mark all available?' : 'Mark all sold out?', text: on ? 'Mark every item available?' : 'Mark EVERY item sold out?', confirmLabel: on ? 'All available' : 'All sold out', danger: !on }))) return; try { setItems(await adminApi.post('/stores/' + storeId + '/items/availability', { available: on })); refreshStores(); } catch (e) { showToast(e.message); } };
  const copy = async () => { if (!copyFrom) return; if (!(await confirm({ title: 'Replace the whole menu?', text: `Replace ${store.name}'s whole menu with a copy of ${stores.find((s) => s.id === copyFrom).name}'s menu? Current items will be lost.`, confirmLabel: 'Copy menu', danger: true }))) return; try { setItems(await adminApi.post('/stores/' + storeId + '/copy-menu', { from: copyFrom })); showToast('Menu copied'); setCopyFrom(''); refreshStores(); } catch (e) { showToast(e.message); } };
  if (!store) return <div className="ad-page"><p className="ad-muted">Choose a store.</p></div>;
  const sold = (items || []).filter((i) => i.available === false).length;
  return (
    <div className="ad-page">
      <div className="ad-row"><div><h1>Menu & stock</h1><p className="ad-muted">{store.name} · {items ? items.length : '…'} items · {sold} sold out</p></div><Button icon={AI.plus} onClick={() => setEdit('new')}>Add item</Button></div>
      <ChipFilter label="Stock filter" className="ad-stock" value={stock} onChange={setStock} options={[{ value: 'all', label: 'All items', count: (items || []).length }, { value: 'in', label: 'Available', count: (items || []).length - sold }, { value: 'sold', label: 'Sold out', count: sold }]} />
      <div className="ad-filters">
        <TextField className="grow" label="Search" type="search" placeholder="Find an item" value={q} onChange={setQ} has-leading-icon><span slot="leading-icon">{AI.search}</span></TextField>
        <Select label="Category" value={cat} onChange={setCat} options={['All', ...cats]} />
        <div className="ad-btns"><Button variant="tonal" onClick={() => bulk(true)}>All available</Button><Button variant="outlined" onClick={() => bulk(false)}>All sold out</Button></div>
      </div>
      {err && <p className="ad-err">{err}</p>}
      {!items ? <div className="ad-loading"><Spinner aria-label="Loading" /></div> : (
        <ul className="ad-items ad-rise" key={stock}>{shown.map((it) => (
          <li key={it.id} className={'ad-item' + (it.available === false ? ' off' : '')}>
            <span className="ad-thumb" style={{ '--c': it.blob }}><img src={imgSrc(it.image)} alt="" loading="lazy" /></span>
            <div className="ad-iname"><b>{it.name}</b>{it.bestSeller && <em className="ad-chip bs">Best seller</em>}{it.badge && <em className="ad-chip">{it.badge}</em>}<small>{it.cat} · {it.sizes[0][1]}</small></div>
            <PriceField it={it} patch={patch} />
            <SwitchField className="ad-stk" label={it.available === false ? 'Sold out' : 'In stock'} selected={it.available !== false} onChange={() => patch(it, { available: it.available === false })} />
            <div className="ad-btns"><IconButton label={'Edit ' + it.name} onClick={() => setEdit(it)}>{AI.edit}</IconButton><IconButton label={'Remove ' + it.name} className="ad-danger" onClick={() => remove(it)}>{AI.del}</IconButton></div>
          </li>))}
          {!shown.length && <li className="ad-empty">{items.length ? 'No items match.' : 'This store has no items yet. Add your first item above.'}</li>}
        </ul>)}
      {stores.length > 1 && (
        <details className="ad-card ad-copy"><summary>Copy another store's menu</summary>
          <p className="ad-muted">Starts this store from a copy of another store's menu, prices and stock. This replaces the current menu.</p>
          <div className="ad-btns"><Select label="Copy from" value={copyFrom} onChange={setCopyFrom} options={[{ value: '', label: 'Choose a store…' }, ...stores.filter((s) => s.id !== storeId).map((s) => ({ value: s.id, label: s.name }))]} /><Button variant="outlined" disabled={!copyFrom} onClick={copy}>Copy menu</Button></div></details>)}
      {edit && <Editor item={edit === 'new' ? null : edit} cats={cats} storeId={storeId} onClose={() => setEdit(null)} onSaved={(r) => { setEdit(null); setItems((l) => (l.some((x) => x.id === r.id) ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r])); refreshStores(); }} />}
    </div>
  );
}
