import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './design/base.css';
import './design/m3.css';
import './design/chrome.css';
import './design/home.css';
import './design/shop.css';
import './design/flow.css';
import './design/map.css';
import './design/pages.css';
import './design/loader.css';
import './design/best.css';
import './design/sheet.css';
import './design/art.css';
import './design/crumbs.css';
import './design/timepicker.css';
import './design/story.css';
import { ShopProvider } from './lib/shop.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ShopProvider>
        <App />
      </ShopProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
