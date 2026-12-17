import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useShop } from '../lib/shop.jsx';
import BestSellers from '../components/BestSellers.jsx';
import HomeNearMap from '../components/HomeNearMap.jsx';
import AhmedabadArt from '../components/AhmedabadArt.jsx';
import { Button } from '../components/m3/index.jsx';
import { Icon } from '../components/Icons.jsx';
// Dishes featured on the home page. `slug` is the menu item opened on /shop?item=<slug>.
const DISHES = [
  { name: 'Khaman', slug: 'sada-khaman', img: 'hero-khaman-bowl', color: '#f2b01e', w: 720, h: 670 },
  { name: 'Patra', slug: 'patra', img: 'hero-patra', color: '#3d8b52', w: 720, h: 701 },
  { name: 'Idada', slug: 'idada', img: 'hero-idada', color: '#d8541f', w: 720, h: 711 },
  { name: 'Sev Khamni', slug: 'sev-khamni', img: 'hero-sev-khamni', color: '#e8a21c', w: 631, h: 720 },
  { name: 'Samosa', slug: 'navtad-samosa', img: 'hero-samosa', color: '#c8553a', w: 670, h: 720 },
];
const HERO_MS = 4500;
const STEPS = [
  ['Pick your store', 'Menus and opening hours differ by branch, so choose the Das Khaman you will collect from.'],
  ['Build your box', 'Add dishes, choose a portion and an exact pickup time, or ask for it as soon as possible.'],
  ['Pay and collect', 'Pay from your phone, then pick the order up fresh from the counter. Pickup only, no delivery.'],
];

export default function Home() {
  const { store, storeId, stores, askBranch } = useShop();
  const nav = useNavigate();
  const [i, setI] = useState(0), [prev, setPrev] = useState(-1), [hold, setHold] = useState(false), [still, setStill] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const d = DISHES[i];
  const reduce = useRef(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches).current;
  const show = (k) => { setPrev(i); setI((k + DISHES.length) % DISHES.length); };
  const go = (dish) => { const to = '/shop?item=' + dish.slug; if (storeId) nav(to); else askBranch(() => nav(to)); };
  useEffect(() => { const v = () => setHidden(document.hidden); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  const paused = hold || hidden;
  const touchT = useRef();
  const count = stores.length || 16;
  return (
    <>
      <section className="hero" style={{ '--dish': d.color, '--hero-play': paused ? 'paused' : 'running', '--hero-ms': HERO_MS + 'ms' }} aria-labelledby="heroT">
        <div className="wrap hero-in">
          <div className="hero-copy">
            <h1 id="heroT">Fresh khaman, <em>ready for pickup.</em></h1>
            <p className="hero-lead">Order ahead, collect it hot. Pickup only.</p>
            <div className="hero-cta">
              <Button variant="filled" to="/shop" trailing={Icon.arrow}>Order for pickup</Button>
            </div>
          </div>
          <div className="hero-art"
            onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
            onTouchStart={() => { clearTimeout(touchT.current); setHold(true); }} onTouchEnd={() => { clearTimeout(touchT.current); touchT.current = setTimeout(() => setHold(false), 2500); }}>
            <div className="hero-plate">
            <span className="hero-disc" aria-hidden="true" />
            <img className="hero-ing a" src="/assets/img/ing/chilli-a.webp" alt="" aria-hidden="true" width="120" height="120" />
            <img className="hero-ing b" src="/assets/img/ing/coriander-2.webp" alt="" aria-hidden="true" width="120" height="120" />
            <img className="hero-ing c" src="/assets/img/ing/cube-a.webp" alt="" aria-hidden="true" width="120" height="120" />
            <div className="hero-stage">
              {DISHES.map((x, k) => (
                <button key={x.slug} type="button" className={'hs' + (k === i ? ' on' : k === prev ? ' off' : '')} tabIndex={k === i ? 0 : -1} aria-hidden={k !== i} onClick={() => go(x)} aria-label={`Order ${x.name} for pickup`}>
                  <img src={`/assets/img/${x.img}.webp`} alt={k === i ? x.name : ''} width={x.w} height={x.h} fetchpriority={k === 0 ? 'high' : undefined} loading={k === 0 ? 'eager' : 'lazy'} decoding="async" />
                </button>))}
            </div>
            </div>
            <div className="hero-card"><div><small>Now showing</small><b>{d.name}</b></div><Button variant="tonal" onClick={() => go(d)} trailing={Icon.arrow}>Order this</Button></div>
            <div className={'hero-pick' + (reduce || still ? ' still' : '')} role="group" aria-label="Choose a dish to preview">
              {DISHES.map((x, k) => (
                <button key={x.slug} type="button" className={k === i ? 'on' : ''} aria-pressed={k === i} aria-label={x.name} onClick={() => { setStill(false); show(k); }}>
                  <img src={`/assets/img/${x.img}.webp`} alt="" width="44" height="44" loading="lazy" />
                  <i key={k === i ? 'a' + i : 'x'} onAnimationEnd={k === i && !reduce ? () => show(i + 1) : undefined} />
                </button>))}
            </div>
          </div>
        </div>
        <div className="wrap">
          <ul className="trust" aria-label="Why Das Khaman">
            <li><b>Since 1922</b><span>Four generations of the Thakkar family</span></li>
            <li><b>Fresh daily</b><span>Made fresh, collected hot</span></li>
            <li><b>About 30 min</b><span>Typical pickup time</span></li>
            <li><b>{count} stores</b><span>Ahmedabad &amp; Gandhinagar</span></li>
          </ul>
        </div>
      </section>

      <BestSellers fallback={
        <section className="sec" aria-labelledby="favT">
          <div className="wrap">
            <div className="sec-head"><p className="eyebrow">The menu</p><h2 id="favT">Start with a favourite</h2><p className="sec-lead">Tap a dish to order it. We will ask which store you are collecting from first.</p></div>
            <ul className="favs">
              {DISHES.map((x) => (
                <li key={x.slug}><button className="fav" type="button" style={{ '--c': x.color }} onClick={() => go(x)}>
                  <span className="fav-pic"><img src={`/assets/img/${x.img}.webp`} alt="" width={x.w} height={x.h} loading="lazy" /></span>
                  <span className="fav-n">{x.name}</span><span className="fav-go">Order{Icon.arrow}</span>
                </button></li>))}
            </ul>
            <p className="sec-more"><Button variant="outlined" to="/shop" trailing={Icon.arrow}>See the full menu</Button></p>
          </div>
        </section>
      } />

      <section className="sec sec-tint" aria-labelledby="howT">
        <div className="wrap">
          <div className="sec-head"><p className="eyebrow">How ordering works</p><h2 id="howT">Three steps, no queue</h2></div>
          <ol className="steps">
            {STEPS.map(([t, p], k) => <li key={t}><b>{k + 1}</b><h3>{t}</h3><p>{p}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="sec has-amap" id="pick" aria-labelledby="pickT">
        <AhmedabadArt className="bg-r" />
        <div className="wrap">
          <div className="sec-head"><p className="eyebrow">Pickup stores</p><h2 id="pickT">Find your nearest store</h2><p className="sec-lead">Tap a pin on the map, or pick a branch from the list.</p></div>
          {store && <div className="welcome"><span>{Icon.pin}</span><p>Welcome back. Ordering from <b>{store.name} &middot; {store.area}</b></p><Button variant="filled" to="/shop">Continue to menu</Button></div>}
          <div id="storeMap"><HomeNearMap /></div>
          <p className="sec-more"><Button variant="text" to="/stores" trailing={Icon.arrow}>Detailed map and all branches</Button></p>
        </div>
      </section>

      <section className="band" aria-labelledby="bandT">
        <div className="wrap band-in">
          <img src="/assets/img/event-3.webp" alt="" width="538" height="410" loading="lazy" />
          <div><p className="eyebrow">Live counters</p><h2 id="bandT">Hosting an event? Book a live khaman counter.</h2><p>Hot, fresh Gujarati farsan served live to your guests at weddings, birthdays and corporate events.</p></div>
          <Button variant="tonal" to="/live-counters" trailing={Icon.arrow}>Plan your event</Button>
        </div>
      </section>
    </>
  );
}
