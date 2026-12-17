import { Link } from 'react-router-dom';
import { Button } from '../components/m3/index.jsx';
import PageHero from '../components/PageHero.jsx';

export default function NotFound() {
  return (
    <>
      <PageHero bg="#1f5a33" crumb="Not found" title={<>This page isn't<br />on the <em>menu.</em></>} lead="The page you are looking for may have moved. Try one of these instead." dish="hero-idada">
        <div className="btn-row"><Button className="on-dark" variant="tonal" to="/">Go home</Button><Button className="on-dark-o" variant="outlined" to="/shop">See the menu</Button></div>
      </PageHero>
      <section className="sec"><div className="wrap center"><p className="lead">Looking for a store? <Link to="/stores">Open the store locator</Link>.</p></div></section>
    </>
  );
}
