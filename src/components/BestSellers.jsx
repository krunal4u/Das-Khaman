import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, imgSrc, rs } from '../lib/api.js';
import { useShop } from '../lib/shop.jsx';
import { Button } from './m3/index.jsx';
import { Icon } from './Icons.jsx';

// Real data only: /api/popular ranks by units actually ordered and falls back to admin-flagged best sellers.
export default function BestSellers({ fallback = null }) {
  const { storeId, askBranch, tick } = useShop();
  const nav = useNavigate();
  const [items, setItems] = useState(null), [basis, setBasis] = useState('menu');
  useEffect(() => {
    let live = true;
    api.get('/api/popular' + (storeId ? '?storeId=' + encodeURIComponent(storeId) : '')).then((r) => { if (!live) return; setItems(r.items || []); setBasis(r.basis || 'menu'); }).catch(() => live && setItems((x) => x || []));
    return () => { live = false; };
  }, [storeId, tick]);
  if (!items) return null;
  if (!items.length) return fallback;
  const go = (it) => { const to = '/shop?item=' + it.slug; if (storeId) nav(to); else askBranch(() => nav(to)); };
  const real = basis !== 'menu';
  return (
    <section className="sec" aria-labelledby="bsT">
      <div className="wrap">
        <div className="sec-head row"><div><p className="eyebrow">{real ? 'Best sellers' : 'The menu'}</p><h2 id="bsT">{real ? 'Most loved right now' : 'Start with a favourite'}</h2></div><Button variant="text" to="/shop" trailing={Icon.arrow}>Full menu</Button></div>
        <ul className={'bs n' + items.length} aria-label={real ? 'Best sellers' : 'Menu picks'}>
          {items.map((it, k) => (
            <li key={it.slug}>
              <article className="bs-card" style={{ '--c': it.blob }}>
                <button className="bs-pic" type="button" onClick={() => go(it)} aria-label={'Order ' + it.name}>
                  <img src={imgSrc(it.image)} alt="" width="320" height="320" loading="lazy" />
                  {!it.pick && <span className="bs-rank" aria-hidden="true">{k + 1}</span>}
                  {it.bestSeller && <span className="bs-tag">Best seller</span>}
                </button>
                <div className="bs-body">
                  <h3>{it.name}</h3>
                  <p>{it.desc}</p>
                  <div className="bs-foot">
                    <span className="bs-price"><b>{storeId ? rs(it.price) : 'From ' + rs(it.price)}</b><small>{it.ordered ? it.ordered + ' ordered' : it.sizes[0][1]}</small></span>
                    <Button variant="filled" onClick={() => go(it)} aria-label={'Add ' + it.name + ' to your order'}>Add</Button>
                  </div>
                </div>
              </article>
            </li>))}
        </ul>
      </div>
    </section>
  );
}
