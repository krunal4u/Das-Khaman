# Das Khaman — React version

A React rebuild of the static site in `../html` (which is untouched), plus a real backend so every store's orders, menu and hours are shared between customers and admins.

- **Customer site** (`/`): home, menu & pickup ordering, cart, checkout, UPI payment step, order tracking, stores, our story, live counters.
- **Admin** (`/admin`): sign-in with roles.
  - **Store manager** — sees only their own store: orders (accept → preparing → ready → collected, confirm payment, cancel), menu (add / edit / remove items, prices, categories, photos, sold-out switch), opening hours per weekday, holiday closures, pause online ordering, prep time, pickup slots, notice banner, UPI ID, add-ons.
  - **Head office** — everything above for any store, plus dashboard across all stores, add / archive / delete stores, copy a menu between stores, team logins (create, disable, reset password), contact & event enquiries, CSV export of orders.

## Run it

```bash
cd react-app
npm install
npm run dev          # API on :8787 + site on http://localhost:5173
```

First start creates `server/data/db.json` (seeded with the 16 stores, hours and per-store menus from the old site) and writes the first-run logins to `server/data/credentials.local.txt`. Change those passwords from **Admin → My account**, then delete that file. `npm run seed` wipes the database and generates new logins.

Production: `npm start` builds the React app and serves it and the API together from one Node process (port 8787, or `PORT`). Set `AUTH_SECRET` in the environment for a stable signing key.

## Layout

```
server/index.js   Express API (public + /api/admin), validation, role checks
server/seed.js    first-run data (stores, hours, menus) from the old site
server/auth.js    scrypt password hashing + signed tokens
server/data/      db.json, uploads/, credentials (git-ignored, back this folder up)
src/pages/        customer pages          src/admin/   admin screens
src/lib/shop.jsx  store / cart / pickup state
public/assets/    the old site's CSS and images, reused as-is
```

## How orders work

1. Customer picks a store → sees that store's menu and prices → cart → details → **Place order**. The server re-prices every line from the store's own menu (client prices are ignored) and rejects sold-out items, closed stores, paused stores and pickup times outside opening hours.
2. Payment step shows a UPI QR for the store's UPI ID (or "pay at counter" if none is set). "I have paid" marks the payment as *claimed*; the store **confirms** it in Orders. A UPI QR cannot confirm payment on its own — use a payment gateway if you need automatic confirmation.
3. The store works the order through its statuses; the customer's tracking page (order number + mobile number) updates every 15 s. Admin Orders refreshes every 10 s and beeps on a new order.

## Before going live

- Storage is a JSON file with atomic writes — fine for a single server and modest volume; swap `server/index.js`'s `db`/`save()` for Postgres/MongoDB when you outgrow it.
- Add HTTPS, and put the API behind a reverse proxy that sets the real client IP (rate limiting uses `req.ip`).
- Orders send no email/SMS yet. Contact and event forms are stored and shown in **Admin → Enquiries** (the old `send-mail.php` is not used).
- Menu items/prices come from the old site's Zomato-transcribed menus; each store should verify its own prices and hours before launch (see `../HANDOVER.md`).
- Set real UPI IDs per store in Store settings.

## Email for the Contact and Live Counter forms
Copy `server/.env.example` to `server/.env`, fill in the SMTP details (for Gmail use an App Password, host `smtp.gmail.com`, port `465`) and restart the server. Enquiries are always saved under Admin > Enquiries; that page shows whether each one was emailed. `server/.env` is git-ignored: never share it.

## Payments (Google Pay QR)
Set the store's UPI ID (and payee name) in Admin > Store settings > Payments. The payment page then shows a UPI QR with the order amount filled in; scanning it in Google Pay (or any UPI app) opens the pay screen. On phones there is a "Pay with Google Pay" button instead. Customers tap "I have paid" and the store confirms in Orders.
