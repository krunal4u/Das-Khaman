import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import BranchModal from './BranchModal.jsx';
import { useShop } from '../lib/shop.jsx';
import { resetScrollLock, useScrollLock } from '../lib/scrollLock.js';
import { useDialog } from '../lib/useDialog.js';
import { Icon } from './Icons.jsx';
import { AssistChip, Button, Divider, IconButton, List, ListItem } from './m3/index.jsx';
import { fmtTime } from '../lib/api.js';
import AhmedabadArt from './AhmedabadArt.jsx';
import IntroLoader from './IntroLoader.jsx';

const NAV = [
  ['/shop', 'Menu & Order', Icon.order],
  ['/stores', 'Stores', Icon.pin],
  ['/our-story', 'Our Story', Icon.story],
  ['/live-counters', 'Events', Icon.event],
  ['/track', 'Track order', Icon.track],
];
const FLOW = ['/cart', '/checkout', '/payment', '/order-confirmed'];
const inFlow = (p) => FLOW.some((x) => p.startsWith(x));
const shortName = (s) => s.name.replace(/ \(.*/, '');

const HOME_ICON = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></svg>;
const BOTTOM = [['/', 'Home', HOME_ICON], ['/shop', 'Menu', Icon.order], ['/stores', 'Stores', Icon.pin], ['/our-story', 'Our Story', Icon.story], ['/cart', 'Cart', Icon.cart]];
// phones get ONE primary nav (the bottom bar); the drawer then only carries the secondary links
const SECOND = [['/live-counters', 'Events', Icon.event], ['/track', 'Track order', Icon.track], ['/stores#contact', 'Contact us', Icon.phone]];
const usePhone = () => { const [m, setM] = useState(() => window.matchMedia('(max-width: 699px)').matches); useEffect(() => { const q = window.matchMedia('(max-width: 699px)'), f = () => setM(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []); return m; };

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { totals, store, askBranch } = useShop();
  const burger = useRef(null);
  const phone = usePhone();
  const links = phone ? SECOND : NAV;
  const drawer = useRef(null);
  const [mount, setMount] = useState(false);
  useEffect(() => { if (open) { setMount(true); return undefined; } const t = setTimeout(() => setMount(false), 300); return () => clearTimeout(t); }, [open]);
  useScrollLock(open); useDialog(drawer, open && mount);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') { setOpen(false); burger.current && burger.current.focus(); } };
    document.addEventListener('keydown', k);
    const w = window.matchMedia('(min-width: 1000px)'), c = () => w.matches && setOpen(false);
    w.addEventListener('change', c);
    return () => { document.removeEventListener('keydown', k); w.removeEventListener('change', c); };
  }, [open]);
  const group = (to) => (to === '/shop' && (pathname.startsWith('/shop') || pathname.startsWith('/order-online') || inFlow(pathname)) ? 'page' : undefined);
  const on = (to) => !!group(to) || pathname === to || pathname.startsWith(to + '/');
  return (
    <header className="hd">
      <div className="wrap hd-in">
        <Link className="hd-logo" to="/" aria-label="Das Khaman home"><img src="/assets/img/logo.webp" alt="Das Khaman, since 1922" width="193" height="139" /></Link>
        <nav className="hd-nav" aria-label="Main">
          {NAV.map(([to, label]) => <Button key={to} variant={on(to) ? 'tonal' : 'text'} to={to} aria-current={on(to) ? 'page' : undefined}>{label}</Button>)}
        </nav>
        <div className="hd-act">
          {store && <AssistChip className="hd-store" label={shortName(store)} href="/shop?change=1" title="Change store" onClick={(e) => { e.preventDefault(); nav('/shop?change=1'); }}><span slot="icon" className="m3-ico" aria-hidden="true">{Icon.pin}</span></AssistChip>}
          {!store && <AssistChip className="hd-store" label="Choose branch" onClick={() => askBranch(() => nav('/shop'))}><span slot="icon" className="m3-ico" aria-hidden="true">{Icon.pin}</span></AssistChip>}
          <span className="hd-cartw"><IconButton to="/cart" label={totals.n ? `Cart, ${totals.n} ${totals.n === 1 ? 'item' : 'items'}` : 'Cart'}>{Icon.cart}</IconButton>{totals.n > 0 && <span className="hd-badge" key={totals.n} aria-hidden="true">{totals.n}</span>}</span>
          <Button className="hd-cta" variant="filled" to="/shop">Order now</Button>
          <IconButton ref={burger} className="hd-burger" label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="drawer" onClick={() => setOpen(!open)}>{open ? Icon.close : Icon.menu}</IconButton>
        </div>
      </div>
      {mount && (
        <div className={'dr ' + (open ? 'in' : 'out')} id="drawer" role="dialog" aria-modal="true" aria-label="Menu" ref={drawer}>
          <button className="dr-bg" type="button" aria-label="Close menu" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="dr-panel">
            <div className="dr-head">
              <img src="/assets/img/logo.webp" alt="Das Khaman" width="64" height="46" />
              <span className="dr-hs">{store ? <><b>{shortName(store)}</b><small className={store.openNow ? 'ok' : ''}>{store.openNow && store.today ? 'Open now · until ' + fmtTime(store.today.close) : 'Closed now'}</small></> : <><b>Das Khaman</b><small>Choose a branch to order</small></>}</span>
              <IconButton label="Close menu" onClick={() => setOpen(false)}>{Icon.close}</IconButton>
            </div>
            <p className="dr-gl">{phone ? 'More' : 'Explore'}</p>
            <List className="dr-list" aria-label="Menu">
              {links.map(([to, label, ic]) => <ListItem key={to} type="link" href={to} className={on(to) ? 'on' : ''} aria-current={on(to) ? 'page' : undefined} onClick={(e) => { e.preventDefault(); nav(to); }}><span slot="start" className="dr-ic" aria-hidden="true">{ic}</span>{label}<span slot="end" aria-hidden="true">{Icon.arrow}</span></ListItem>)}
              {!phone && <ListItem type="link" href="/cart" onClick={(e) => { e.preventDefault(); nav('/cart'); }}><span slot="start" className="dr-ic" aria-hidden="true">{Icon.cart}</span>{'Cart' + (totals.n > 0 ? ` (${totals.n})` : '')}<span slot="end" aria-hidden="true">{Icon.arrow}</span></ListItem>}
            </List>
            <p className="dr-gl">Account</p>
            <List className="dr-list" aria-label="Account">
              <ListItem type="link" href="/admin" onClick={(e) => { e.preventDefault(); nav('/admin'); }}><span slot="start" className="dr-ic" aria-hidden="true">{Icon.store}</span>Store login<span slot="end" aria-hidden="true">{Icon.arrow}</span></ListItem>
            </List>
            <div className="dr-foot">
              {store ? <Link className="dr-store" to="/shop?change=1">{Icon.pin}<span><small>Collecting from</small><b>{store.name} · {store.area}</b></span><em>Change</em></Link> : null}
              <Button variant="filled" to="/shop" trailing={Icon.arrow}>Order now</Button>
              <p><a href="tel:8866179900">8866179900</a> &middot; <a href="mailto:daskhaman1922@gmail.com">daskhaman1922@gmail.com</a></p>
            </div>
          </div>
        </div>)}
    </header>
  );
}

// Compact (phone) M3 navigation bar
function BottomNav() {
  const { pathname } = useLocation();
  const { totals } = useShop();
  const idx = BOTTOM.findIndex(([to]) => (to === '/' ? pathname === '/' : to === '/shop' ? (pathname.startsWith('/shop') || pathname.startsWith('/order-online')) : to === '/cart' ? inFlow(pathname) : pathname === to));
  if (idx < 0) return null;
  return (
    <nav className="bnav" aria-label="Main" style={{ '--i': idx }}>
      <span className="bn-ind" aria-hidden="true"><i /></span>
      {BOTTOM.map(([to, label, ic], k) => (
        <Link key={to} to={to} className={'bn-tab' + (k === idx ? ' on' : '')} aria-current={k === idx ? 'page' : undefined}>
          <span className="bn-ic" aria-hidden="true">{ic}{to === '/cart' && totals.n > 0 && <b className="bn-badge" key={totals.n}>{totals.n}</b>}</span>
          <span className="bn-lb">{label}</span>{to === '/cart' && totals.n > 0 && <span className="sr">{totals.n} items</span>}
        </Link>))}
    </nav>
  );
}

// Mobile-only bar that keeps the order one tap away. Never shown on the cart/checkout steps or while a dialog is open.
function CartBar() {
  const { totals } = useShop();
  const { pathname } = useLocation();
  if (!totals.n || inFlow(pathname) || pathname.startsWith('/admin')) return null;
  return (
    <div className="cartbar"><Link to="/cart"><span className="cartbar-n">{totals.n}</span><span className="cartbar-t"><b>View your order</b><small>Pickup only &middot; pay with UPI</small></span>{Icon.arrow}</Link></div>
  );
}

function Footer() {
  return (
    <footer className="site-footer has-amap">
      <AhmedabadArt className="foot" />
      <div className="wrap foot-grid">
        <div className="foot-id">
          <Link className="foot-brand" to="/" aria-label="Das Khaman home"><img src="/assets/img/logo.webp" alt="Das Khaman, since 1922" width="150" height="108" loading="lazy" /></Link>
          <p className="foot-tag">Fresh khaman and Gujarati farsan, made by the Thakkar family in Ahmedabad since 1922.</p>
          <ul className="social" aria-label="Das Khaman on social media"><li><IconButton tonal className="soc" href="https://www.facebook.com/daskhamansince1922/" target="_blank" label="Das Khaman on Facebook"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13.5 22v-8.2h2.8l.5-3.3h-3.3V8.4c0-.9.4-1.7 1.8-1.7h1.6V3.9s-1.3-.2-2.5-.2c-2.6 0-4.3 1.6-4.3 4.4v2.4H7.2v3.3h2.9V22h3.4z" /></svg></IconButton></li></ul>
        </div>
        <nav className="foot-col" aria-label="Order"><h2>Order</h2>
          <ul><li><Link to="/shop">Menu &amp; Order</Link></li><li><Link to="/cart">Your cart</Link></li><li><Link to="/track">Track your order</Link></li><li><Link to="/stores">Find a store</Link></li></ul></nav>
        <nav className="foot-col" aria-label="Explore"><h2>Explore</h2>
          <ul><li><Link to="/our-story">Our Story</Link></li><li><Link to="/live-counters">Live Counters for events</Link></li><li><a href="/assets/das-khaman-menu.pdf" download>Menu PDF</a></li><li><Link to="/stores#contact">Contact us</Link></li></ul></nav>
        <div className="foot-col foot-hq"><h2>Head office</h2>
          <address><p>Plot No. 58/1, Sharon Silver Estate, B/H Silver Oak College, Prasang Party Plot Road, Off S.G. Highway, Gota, Ahmedabad - 382481, Gujarat, India</p>
            <a href="tel:8866179900">8866179900</a><a href="mailto:daskhaman1922@gmail.com">daskhaman1922@gmail.com</a></address>
        </div>
      </div>
      <div className="wrap"><Divider className="foot-div" /></div>
      <div className="wrap foot-bar"><p>&copy; {new Date().getFullYear()} Khamanwala Food Products Pvt. Ltd. &middot; City outline &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a></p>
        <nav aria-label="More"><Link to="/stores#contact">Contact</Link><Link to="/admin">Store login</Link></nav></div>
    </footer>
  );
}

export default function Layout() {
  const { pathname, hash } = useLocation();
  const { toast } = useShop();
  useEffect(() => {
    document.documentElement.classList.add('ready');
    document.body.className = 'site-body';
  }, []);
  useEffect(() => {
    resetScrollLock();
    if (hash) { const el = document.getElementById(hash.slice(1)); if (el) { const t = setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return () => clearTimeout(t); } }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);
  return (
    <>
      <IntroLoader />
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main"><Outlet /></main>
      <Footer />
      <CartBar />
      <BottomNav />
      <BranchModal />
      <div className={'m3-snack' + (toast ? ' on' : '')} role="status" aria-live="polite">{toast}</div>
    </>
  );
}
