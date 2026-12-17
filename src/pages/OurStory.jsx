import { useRef, useState } from 'react';
import Lightbox from '../components/Lightbox.jsx';
import { Button, ElevatedCard, FilledCard } from '../components/m3/index.jsx';
import { Icon } from '../components/Icons.jsx';
import { useShop } from '../lib/shop.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import AhmedabadArt from '../components/AhmedabadArt.jsx';
import { CountUp, useReveal } from '../components/story/useReveal.jsx';

const CHAPTERS = [
  ['1922', 'The first thela', 'Before India\'s independence, Shri Pitambardas Thakkar begins selling homemade khaman to his neighbours in Ahmedabad from a small handcart.', 'daskaka.webp', 'Portrait of Shri Pitambardas Thakkar'],
  ['The name', '"DasKaka na khaman"', 'Word spreads, and people start asking for "DasKaka na khaman". A routine Gujarati delicacy gets a name, and that name becomes a brand.', 'menu-sada-khaman.webp', 'Sada Khaman, the original'],
  ['Together', 'Nanduba by his side', 'Smt. Nanduba helps prepare the khaman each day while DasKaka goes out to sell it. It is a family effort from the very start.', 'nanduba-kitchen.svg', 'Illustration of a steaming pot and a plate of khaman'],
  ['Growing', 'More flavours, more fans', 'Over the decades the family adds new varieties of khaman and other Gujarati farsan, and Das Khaman becomes a trusted name across Ahmedabad.', 'menu-tam-tam-khaman.webp', 'Tam Tam Khaman'],
  ['2009-10', 'Recognised by the city', 'Burrp! names it "Most Loved Farsan" (2009) and the Times Food Awards crown it Best Farsan Shop, Casual Dining (2010). Radio and newspapers follow.', 'award-3.webp', 'Times Food Awards 2010 certificate'],
  ['Today', 'Still family-run', 'The fourth generation of the Thakkar family serves fresh khaman and farsan in stores across Ahmedabad and Gandhinagar, and at live counters for every kind of celebration.', 'event-1.webp', 'Das Khaman live counter at an event'],
];
const AWARDS = [
  ['award-1', 'Burrp! Certified, 2009', '"Most Loved Farsan". The citation singles out the dahi khaman: "simply superb!"'],
  ['award-2', 'Red FM 93.5', 'Honoured as "Amdavad nu Best Farsaan" by the radio station.'],
  ['award-3', 'Times Food Awards, 2010', 'Winner, Best Farsan Shop (Casual Dining), from The Times of India.'],
];
const FAMILY = ['Hemal Thakkar', 'Kunal Thakkar', 'Bhavik Thakkar'];
const CLIPS = Array.from({ length: 15 }, (_, k) => ({ src: `/assets/img/news-full-${k + 1}.webp`, thumb: `/assets/img/news-${k + 1}.webp`, title: `Press clipping ${k + 1} of 15` }));

export default function OurStory() {
  const [lb, setLb] = useState(null);
  const root = useRef(null);
  const { stores } = useShop();
  useReveal(root);
  return (
    <div className="story" ref={root}>
      {/* 1. HERO: SVG digits draw themselves, portrait opens with a circular mask */}
      <section className="st-hero" aria-labelledby="stT">
        <div className="wrap st-hero-in">
          <div className="st-hero-copy">
            <Breadcrumbs items={[{ label: 'Our story' }]} tone="dark" />
            <p className="st-k" data-rv>Our story</p>
            <h1 id="stT" className="st-h1"><span data-rv>A century</span> <em data-rv>of khaman.</em></h1>
            <p className="st-lead" data-rv>The story of DasKaka, Nanduba and the family that carried a recipe through four generations.</p>
            <svg className="st-year" viewBox="0 0 400 110" role="img" aria-label="1922" data-rv>
              <text x="0" y="96" className="st-year-t">1922</text>
            </svg>
          </div>
          <figure className="st-portrait" data-rv>
            <span className="st-ring" aria-hidden="true" />
            <span className="mask"><img src="/assets/img/daskaka.webp" alt="Portrait of Shri Pitambardas Thakkar, DasKaka" width="1163" height="1674" fetchpriority="high" /></span>
          </figure>
        </div>
      </section>

      {/* 2. ORIGIN: handcart illustration wipes in, copy lines rise one by one */}
      <section className="st-origin" aria-labelledby="orT">
        <div className="wrap split">
          <div className="st-lines">
            <p className="eyebrow" data-rv>Where it began</p>
            <h2 id="orT" data-rv>A recipe that began on a handcart</h2>
            <p data-rv style={{ '--d': '.1s' }}>Before India's independence, in Ahmedabad of 1922, Shri Pitambardas Thakkar, known to everyone as DasKaka, began selling homemade khaman to his neighbours from a small handcart.</p>
            <p data-rv style={{ '--d': '.2s' }}>Customers started asking for "DasKaka na khaman". A routine Gujarati delicacy had become a name people trusted, and that name became a brand. Smt. Nanduba prepared the khaman each day while DasKaka went out to sell it. Das Khaman has been a family effort ever since.</p>
          </div>
          <figure className="st-cart" data-rv>
            <span className="mask"><img src="/assets/img/nanduba-kitchen.svg" alt="Illustration of a steaming pot and a plate of khaman" loading="lazy" width="520" height="420" /></span>
            <svg className="st-steam" viewBox="0 0 120 90" aria-hidden="true"><path d="M30 80c-12-16 12-24 0-40s10-26 0-38" /><path d="M60 84c-14-18 14-28 0-46s12-30 0-42" /><path d="M90 80c-12-16 12-24 0-40s10-26 0-38" /></svg>
          </figure>
        </div>
      </section>

      {/* 3. JOURNEY: each chapter is a row with a big year, a drawn connector line and a fully framed photo */}
      <section className="st-tl" aria-labelledby="tlT">
        <div className="wrap">
          <div className="sec-head"><p className="eyebrow">Six chapters, one family</p><h2 id="tlT">From a handcart to your pickup order</h2></div>
          <ol className="jr">
            {CHAPTERS.map(([yr, t, p, img, alt], k) => (
              <li key={t} className="jr-row" data-rv>
                <div className="jr-yr"><span className="jr-n" aria-hidden="true">{String(k + 1).padStart(2, '0')}</span><b>{yr}</b><i className="jr-line" aria-hidden="true" /></div>
                <figure className="jr-fig"><span className="jr-frame"><img src={`/assets/img/${img}`} alt={alt} loading="lazy" width="560" height="420" /></span></figure>
                <div className="jr-txt"><h3>{t}</h3><p>{p}</p>{k === 4 && <a className="more-link" href="#recognition">See all press &amp; awards</a>}</div>
              </li>))}
          </ol>
        </div>
      </section>

      {/* 6. FAMILY: three name cards flip up in sequence */}
      <section className="st-family" aria-labelledby="faT">
        <div className="wrap center">
          <p className="eyebrow" data-rv>The family</p><h2 id="faT" data-rv>The fourth generation</h2>
          <ul className="st-names">{FAMILY.map((n, k) => <li key={n} data-rv style={{ '--d': k * 0.15 + 's' }}><FilledCard className="st-name"><span aria-hidden="true">{n.split(' ').map((x) => x[0]).join('')}</span><b>{n}</b></FilledCard></li>)}</ul>
          <p className="lead st-fam-p" data-rv>The Thakkar family dedicates this story to DasKaka and Nanduba, and runs Das Khaman with the same care for quality and freshness.</p>
        </div>
      </section>

      {/* 7. PRESS & AWARDS: certificates tilt-drop like stamps; clippings open in the lightbox */}
      <section className="st-press" id="recognition" aria-labelledby="awT">
        <div className="wrap">
          <div className="sec-head"><p className="eyebrow">Press &amp; awards</p><h2 id="awT">Loved by readers, listeners and critics</h2></div>
          <ul className="st-awards">
            {AWARDS.map(([img, t, p], k) => <li key={img} data-rv style={{ '--d': k * 0.12 + 's', '--tilt': (k - 1) * 3 + 'deg' }}><ElevatedCard className="st-award"><span className="st-cert"><img src={`/assets/img/${img}.webp`} alt={t} loading="lazy" /></span><div><h3>{t}</h3><p>{p}</p></div></ElevatedCard></li>)}
          </ul>
          <details className="clips"><summary><span>Read the newspaper clippings</span><i aria-hidden="true">+</i></summary>
            <div className="news-grid">
              {CLIPS.map((c, k) => <button key={c.src} className="news" type="button" aria-label={`Enlarge press clipping ${k + 1}`} onClick={() => setLb(k)}><img src={c.thumb} alt={`Newspaper clipping about Das Khaman, ${k + 1}`} width="456" height="290" loading="lazy" /></button>)}
            </div>
          </details>
        </div>
      </section>

      {/* 8. BRANCHES: the real live store count */}
      <section className="st-num" aria-label="Das Khaman today">
        <div className="wrap st-num-in" data-rv>
          <b className="st-big">{stores.length ? <CountUp to={stores.length} /> : '16'}</b>
          <span>stores across Ahmedabad &amp; Gandhinagar</span>
          <Button variant="tonal" to="/stores">Find your nearest</Button>
        </div>
      </section>

      {/* 9. CTA */}
      <section className="st-cta has-amap" aria-labelledby="ctT">
        <AhmedabadArt className="bg-l" />
        <div className="wrap center">
          <h2 id="ctT" data-rv>Taste it for yourself</h2>
          <p className="lead" data-rv style={{ '--d': '.1s' }}>Order ahead for pickup from your nearest store.</p>
          <div className="st-cta-b" data-rv style={{ '--d': '.2s' }}><Button variant="filled" to="/shop" trailing={Icon.arrow}>Order for pickup</Button><Button variant="outlined" to="/stores">Find a store</Button></div>
        </div>
      </section>
      <Lightbox items={CLIPS} index={lb} onClose={() => setLb(null)} onGo={setLb} />
    </div>
  );
}
