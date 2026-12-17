import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import { PayPage, ConfirmedPage, TrackPage } from './pages/OrderFlow.jsx';
import Stores from './pages/Stores.jsx';
import OurStory from './pages/OurStory.jsx';
import LiveCounters from './pages/LiveCounters.jsx';
import NotFound from './pages/NotFound.jsx';
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
const AdminFallback = () => <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><md-circular-progress indeterminate aria-label="Loading admin" /></div>;

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={<AdminFallback />}><AdminApp /></Suspense>} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="order-online" element={<Shop />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="payment" element={<PayPage />} />
        <Route path="order-confirmed" element={<ConfirmedPage />} />
        <Route path="track" element={<TrackPage />} />
        <Route path="stores" element={<Stores />} />
        <Route path="our-story" element={<OurStory />} />
        <Route path="live-counters" element={<LiveCounters />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
