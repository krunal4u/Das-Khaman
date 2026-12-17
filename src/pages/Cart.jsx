import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import { rs } from '../lib/api.js';
import { Icon } from '../components/Icons.jsx';
import { Button, IconButton, TextField } from '../components/m3/index.jsx';
import { PickupPicker, StepHeader, StoreAlert, StoreCard, Summary, Thumb, optText } from '../components/ShopBits.jsx';

export function EmptyCart() {
  return (
    <div className="op-wrap op-emptycart"><div className="op-panel"><span className="op-tick op-tick-o">{Icon.cart}</span><h2>Your cart is empty</h2><p>Pick a few favourites from the menu and they will show up here.</p>
      <Button to="/shop" trailing={Icon.arrow}>Browse the menu</Button></div></div>
  );
}

export default function Cart() {
  const { cart, items, addons, unit, totals, data, store, changeQty, removeLine, addLine } = useShop();
  const nav = useNavigate();
  const [note, setNote] = useState(() => sessionStorage.getItem('dk_note') || '');
  const nameOf = (id) => (addons[id] ? addons[id].name : '');
  const extras = data ? data.menu.filter((m) => m.available !== false && !cart.some((l) => l.itemId === m.id)).slice(0, 4) : [];
  const blocked = !store || !store.acceptingOrders;
  return (
    <>
      <StepHeader step={1} title="Your box" />
      {!cart.length ? <EmptyCart /> : (
        <div className="op-pagewrap"><div className="op-wrap op-cols">
          <section className="op-panel">
            <StoreCard /><StoreAlert />
            <h2 className="ct-h">Your items <small>{totals.n} {totals.n === 1 ? 'item' : 'items'}</small></h2>
            <ul className="op-lineitems">{cart.map((l, k) => { const m = items[l.itemId]; if (!m) return null; return (
              <li key={k}><Thumb m={m} large /><div className="op-li-main"><h3>{m.name}</h3><p>{optText(m, l, nameOf)}{l.note ? ' · “' + l.note + '”' : ''}</p>
                <div className="op-li-act"><div className="fq" role="group" aria-label={'Quantity of ' + m.name}><IconButton label="Decrease quantity" onClick={() => changeQty(k, -1)}>{Icon.minus}</IconButton><output>{l.qty}</output><IconButton label="Increase quantity" onClick={() => changeQty(k, 1)}>{Icon.plus}</IconButton></div>
                  <Button variant="text" onClick={() => removeLine(k)} aria-label={'Remove ' + m.name}>Remove</Button></div></div>
                <div className="op-li-p"><b>{rs(unit(l) * l.qty)}</b><small>{rs(unit(l))} each</small></div></li>); })}</ul>
            <h2 className="ct-h">When will you collect?</h2>
            <PickupPicker />
            {extras.length > 0 && (
              <div className="op-extra"><h2>Add something extra</h2><div className="op-extra-row">{extras.map((m) => (
                <article key={m.id}><Thumb m={m} /><b>{m.name}</b><small>{rs(m.price)} · {m.sizes[0][1]}</small>
                  <Button variant="tonal" onClick={() => addLine({ itemId: m.id, size: 0, add: [], qty: 1 })} icon={Icon.plus}>Add</Button></article>))}</div></div>)}
            <TextField className="op-note" multiline rows={2} maxLength={300} label="Order note" placeholder="Anything we should know?" value={note} onChange={(v) => { setNote(v); sessionStorage.setItem('dk_note', v); }} />
          </section>
          <div className="op-side">
            <Summary lines={cart} totals={totals} gstPct={store ? store.gstPct : 5} showItems={false} />
            <Button className="cta-full" disabled={blocked} onClick={() => nav('/checkout')} trailing={Icon.arrow}>Continue to details · {rs(totals.total)}</Button>
            <p className="op-fine">Prices include taxes. You can pay by UPI on the next steps.</p>
          </div>
        </div></div>)}
    </>
  );
}
