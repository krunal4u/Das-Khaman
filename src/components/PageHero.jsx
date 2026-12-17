import Breadcrumbs from './Breadcrumbs.jsx';

// Banner at the top of every inner page: breadcrumb, the page's single h1, lead copy and one product image.
export default function PageHero({ bg = '#7a1220', crumb, title, lead, children, dish, dishAlt = '', portrait }) {
  return (
    <section className="ph" style={{ '--bg': bg }}>
      <div className="wrap ph-in">
        <div className="ph-copy">
          <Breadcrumbs tone="dark" items={[{ label: crumb }]} />
          <h1>{title}</h1><p className="lead">{lead}</p>{children}
        </div>
        <div className={'ph-art' + (portrait ? ' portrait' : '')}>
          <span className="ph-disc" aria-hidden="true" />
          <img src={`/assets/img/${dish}.webp`} alt={dishAlt} aria-hidden={dishAlt ? undefined : 'true'} />
        </div>
      </div>
    </section>
  );
}
