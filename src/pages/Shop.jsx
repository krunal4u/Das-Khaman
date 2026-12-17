import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useShop, MULT } from '../lib/shop.jsx';
import { rs, imgSrc, fmtTime } from '../lib/api.js';
import { Icon } from '../components/Icons.jsx';
import StoreMap from '../components/StoreMap.jsx';
import { useSheet } from '../lib/useSheet.js';
import { Button, Checkbox, ChipFilter, ConfirmDialog, IconButton, Radio, TextField } from '../components/m3/index.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { StoreAlert, Thumb, optText } from '../components/ShopBits.jsx';

function ItemModal({ m, onClose }) {
  const { addons, addLine } = useShop();
  const [size, setSize] = useState(0), [add, setAdd] = useState([]), [note, setNote] = useState(''), [qty, setQty] = useState(1), [added, setAdded] = useState(false);
  const { ref, closing, close } = useSheet(onClose);
  const list = Object.values(addons);
  const unit = Math.round(m.price * MULT[size]) + add.reduce((s, id) => s + (addons[id] ? addons[id].price : 0), 0);
  const toggle = (id) => setAdd((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  return (
    <div className={'sheet-ov' + (closing ? ' closing' : '')} role="dialog" aria-modal="true" aria-labelledby="mdName" ref={ref}>
      <div className="sheet-bg" onClick={() => close()} />
      <div className="sheet sheet-item">
        <span className="sheet-grip" aria-hidden="true" />
        <IconButton className="sheet-x" label="Close" onClick={() => close()}>{Icon.close}</IconButton>
        <div className="sheet-media" style={{ '--c': m.blob }}><i /><img src={imgSrc(m.image)} alt={m.image ? m.name : ''} /></div>
        <div className="sheet-body" tabIndex={-1}>
          <span className="op-cat">{m.cat}{m.bestSeller ? ' · Best seller' : ''}</span><h2 id="mdName" className="sheet-h">{m.name}</h2><p className="sheet-p">{m.desc}</p>
          <fieldset className="op-opts op-opts-4"><legend>Portion</legend>
            {m.sizes.map((s, i) => (
              <label className="op-opt" key={i}><Radio name="size" value={String(i)} checked={size === i} aria-label={s[0] + ', ' + s[1]} onChange={() => setSize(i)} /><span><b>{s[1]}</b><small>{s[0]}</small></span><em>{i === 0 ? rs(m.price) : rs(Math.round(m.price * MULT[i]))}</em></label>))}
          </fieldset>
          {list.length > 0 && (
            <fieldset className="op-opts"><legend>Add extras <small>optional</small></legend>
              {list.map((a) => <label className="op-opt" key={a.id}><Checkbox checked={add.includes(a.id)} aria-label={a.name} onChange={() => toggle(a.id)} /><span><b>{a.name}</b></span><em>+ {rs(a.price)}</em></label>)}
            </fieldset>)}
          <TextField className="sheet-notes" multiline rows={2} maxLength={140} label="Special instructions" placeholder="Less spicy, extra coriander…" value={note} onChange={setNote} />
        </div>
        <div className="sheet-foot">
          <div className="qty" role="group" aria-label="Quantity"><IconButton label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>{Icon.minus}</IconButton><output>{qty}</output><IconButton label="Increase quantity" onClick={() => setQty(Math.min(50, qty + 1))}>{Icon.plus}</IconButton></div>
          <Button className={'sheet-add' + (added ? ' done' : '')} variant="filled" disabled={added} onClick={() => { if (added) return; setAdded(true); addLine({ itemId: m.id, size, add: [...add].sort(), note: note.trim(), qty }); close(null, 520); }}>{added ? <><span className="m3-ico" aria-hidden="true">{Icon.check}</span>Added to order</> : <>Add to order · {rs(unit * qty)}</>}</Button>
        </div>
      </div>
    </div>
  );
}

function CartPanel() {
  const { cart, items, addons, unit, totals, changeQty } = useShop();
  const nameOf = (id) => (addons[id] ? addons[id].name : '');
  return (
    <div className="mx-cart" id="spCart" aria-label="Your order">
      <div className="op-cart-h"><h2>Your order</h2></div>
      {!cart.length ? (
        <div className="op-cart-empty"><span>{Icon.cart}</span><p>Your cart is empty.<br />Tap <b>Add</b> on a dish to start.</p></div>
      ) : (
        <div>
          <ul className="op-cart-items">{cart.map((l, k) => { const m = items[l.itemId]; if (!m) return null; return (
            <li key={k}><Thumb m={m} /><div className="op-ci"><b>{m.name}</b><small>{optText(m, l, nameOf)}</small>
              <div className="qty" role="group" aria-label={'Quantity of ' + m.name}><IconButton label="Decrease quantity" onClick={() => changeQty(k, -1)}>{Icon.minus}</IconButton><output>{l.qty}</output><IconButton label="Increase quantity" onClick={() => changeQty(k, 1)}>{Icon.plus}</IconButton></div></div>
              <span className="op-ci-p">{rs(unit(l) * l.qty)}</span></li>); })}</ul>
          <dl className="op-lines"><div><dt>Subtotal</dt><dd>{rs(totals.sub)}</dd></div></dl>
          <Button className="mx-cta" variant="filled" to="/cart" trailing={Icon.arrow}>Review cart · {rs(totals.total)}</Button>
        </div>)}
    </div>
  );
}

export default function Shop() {
  const { store, data, loading, storeId, clearStore, cart, totals, qtyOf, quickQty } = useShop();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const [cat, setCat] = useState('All'), [q, setQ] = useState(''), [open, setOpen] = useState(null), [confirm, setConfirm] = useState(false);
  const menuRef = useRef(null);
  // after a filter/search the list gets shorter: bring the visitor back up to the top of the menu instead of leaving them in empty space
  const toMenuTop = useCallback(() => {
    const el = menuRef.current; if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 140;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, []);
  // tab / search change replays the rise-in animation ONCE; live refreshes, qty changes and Add clicks never touch it
  const [swap, setSwap] = useState(0), [animating, setAnimating] = useState(false);
  const swapT = useRef();
  const replay = () => { setSwap((n) => n + 1); setAnimating(true); clearTimeout(swapT.current); swapT.current = setTimeout(() => setAnimating(false), 1100); };
  useEffect(() => () => clearTimeout(swapT.current), []);
  const pickCat = (c) => { if (c === cat) return; setCat(c); setTimeout(toMenuTop, 30); replay(); };
  const onSearch = (v) => { setQ(v); setTimeout(toMenuTop, 30); replay(); };

  const wantChange = sp.get('change') === '1';
  useEffect(() => {
    if (!wantChange) return;
    if (cart.length) setConfirm(true); else { clearStore(); setSp({}, { replace: true }); }
  }, [wantChange]); // eslint-disable-line react-hooks/exhaustive-deps

  const menu = data ? data.menu : [];
  const cats = useMemo(() => { const c = []; menu.forEach((m) => { if (!c.includes(m.cat)) c.push(m.cat); }); return c; }, [menu]);
  useEffect(() => { if (cat !== 'All' && !cats.includes(cat)) setCat('All'); }, [cats, cat]);
  const shown = menu.filter((m) => (cat === 'All' || m.cat === cat) && (m.name + ' ' + m.desc).toLowerCase().includes(q.trim().toLowerCase()));
  // deep link from the home page: /shop?item=<dish>
  const want = sp.get('item');
  useEffect(() => {
    if (!want || !data) return;
    const w = want.toLowerCase();
    const m = menu.find((x) => x.slug === w) || menu.find((x) => x.name.toLowerCase() === w) || menu.find((x) => x.name.toLowerCase().includes(w.replace(/-/g, ' ')));
    if (m && m.available !== false) setOpen(m); else if (!m) { setQ(want.replace(/-/g, ' ')); }
    const n = new URLSearchParams(sp); n.delete('item'); setSp(n, { replace: true });
  }, [want, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (c) => menu.filter((m) => c === 'All' || m.cat === c).length;

  if (!storeId || !store) {
    return (
      <>
        <section className="sh-hero" aria-labelledby="shT"><div className="wrap sh-hero-in"><div className="sh-hero-t"><p className="pill"><i aria-hidden="true" />Pickup only &middot; Fresh daily &middot; Since 1922</p><h1 id="shT">Order ahead.<br /><em>Skip the queue.</em></h1><p className="sh-p">Choose your nearest Das Khaman, build your box, and collect it hot from the counter.</p>
          <ol className="sh-3"><li><b>1</b>Pick a store</li><li><b>2</b>Choose dishes</li><li><b>3</b>Collect fresh</li></ol></div>
          <div className="sh-hero-a" aria-hidden="true"><img className="a1" src="/assets/img/hero-khaman-bowl.webp" alt="" width="720" height="670" /><img className="a2" src="/assets/img/hero-patra.webp" alt="" width="720" height="701" /><img className="a3" src="/assets/img/hero-samosa.webp" alt="" width="670" height="720" /></div></div></section>
        <section className="sec pk-branches" id="branches"><div className="wrap"><div id="storeMap"><StoreMap /></div></div></section>
      </>
    );
  }

  return (
    <>
      <div className="mx-top"><div className="mx-wrap mx-top-in">
        <div><Breadcrumbs items={[{ label: 'Menu' }]} tone="dark" /><p className="mx-k">Order for pickup</p><h1>{store.name} <em>· {store.area}</em></h1>
          <p className={'mx-open' + (store.openNow ? ' on' : '')}><i />{store.openNow ? 'Open now' : 'Closed right now'}{store.today && !store.today.closed ? ' · ' + fmtTime(store.today.open) + ' – ' + fmtTime(store.today.close) : ''}</p></div>
        <Button className="mx-chg" variant="outlined" to="/shop?change=1">Change branch</Button>
      </div></div>
      <div className="mx-wrap"><StoreAlert /></div>
      <div className="mx-bar"><div className="mx-wrap mx-bar-in">
        <ChipFilter className="mx-cats" label="Categories" value={cat} onChange={pickCat} options={['All', ...cats].map((c) => ({ value: c, label: c, count: count(c) }))} />
        <TextField className="mx-search" type="search" id="spSearch" label="Search dishes" aria-label="Search the menu" value={q} onChange={onSearch} has-leading-icon><span slot="leading-icon" aria-hidden="true">{Icon.search}</span></TextField>
      </div></div>
      <div className="mx-wrap mx-layout">
        <div ref={menuRef} className="mx-menu" aria-label="Menu">
          {loading && !data && <p className="mx-empty">Loading the menu…</p>}
          <div className={'mx-list' + (animating ? ' rise' : '')} id="spGrid" key={swap}>
            {shown.map((m, idx) => {
              const inCart = qtyOf(m.id), sold = m.available === false;
              return (
                <article key={m.id} className={'mx-item' + (inCart ? ' in' : '') + (sold ? ' sold' : '')} style={{ '--c': m.blob, '--i': Math.min(idx, 9) }}>
                  <button className="mx-pic" type="button" disabled={sold} onClick={() => setOpen(m)} aria-label={'Choose options for ' + m.name}><i /><img src={imgSrc(m.image)} alt="" loading="lazy" /></button>
                  <div className="mx-txt"><div className="mx-nm"><h3>{m.name}</h3>{m.bestSeller ? <span className="mx-badge mx-bs">Best seller</span> : m.badge && <span className="mx-badge">{m.badge}</span>}</div><p>{m.desc}</p>
                    <div className="mx-pr"><b>{rs(m.price)}</b><small>{m.sizes[0][1]}</small></div></div>
                  <div className="mx-act">{sold ? <span className="mx-soldtag">Sold out</span>
                    : inCart ? <div className="qty" role="group" aria-label={'Quantity of ' + m.name}><IconButton label="Decrease quantity" onClick={() => quickQty(m.id, -1)}>{Icon.minus}</IconButton><output>{inCart}</output><IconButton label="Increase quantity" onClick={() => quickQty(m.id, 1)}>{Icon.plus}</IconButton></div>
                      : <Button className="mx-add" variant="tonal" onClick={() => setOpen(m)} aria-label={'Add ' + m.name}>Add</Button>}
                    {!sold && <Button className="mx-cust" variant="text" onClick={() => setOpen(m)}>Customise</Button>}</div>
                </article>);
            })}
          </div>
          {data && !shown.length && <p className="mx-empty">{menu.length ? 'Nothing matches that search. Try another dish.' : 'This store has not added its menu yet. Please check back soon.'}</p>}
        </div>
        <aside className="mx-side"><CartPanel /></aside>
      </div>
      <ConfirmDialog open={confirm} title="Change branch?" confirmLabel="Change branch" onConfirm={() => { setConfirm(false); clearStore(); setSp({}, { replace: true }); }} onClose={() => { setConfirm(false); setSp({}, { replace: true }); }}>Changing store will empty your cart because menus can differ.</ConfirmDialog>
      {open && <ItemModal m={open} onClose={() => setOpen(null)} />}
    </>
  );
}
