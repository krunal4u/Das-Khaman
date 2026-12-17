import { Link } from 'react-router-dom';

// M3-style breadcrumb trail. items: [{ label, to }] ending with the current page (no `to`). tone: 'light' (default) | 'dark' (on dark banners).
// Home is always the first crumb. 44px tap targets; long trails scroll-free: middle crumbs collapse on phones.
export default function Breadcrumbs({ items, tone = 'light', className = '' }) {
  const all = [{ label: 'Home', to: '/' }, ...items];
  return (
    <nav className={'bc ' + tone + ' ' + className} aria-label="Breadcrumb">
      <ol>
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={c.label + i} className={last ? 'cur' : i > 0 && i < all.length - 1 ? 'mid' : ''}>
              {last || !c.to ? <span aria-current={last ? 'page' : undefined}>{c.label}</span> : <Link to={c.to}>{c.label}</Link>}
              {!last && <svg className="bc-sep" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </li>);
        })}
      </ol>
    </nav>
  );
}
