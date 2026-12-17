# Das Khaman design brief

One stylesheet set, `src/design/*.css` (base, chrome, home, shop, flow, map), loaded from `src/main.jsx`. The legacy layered CSS and GSAP scripts were removed. Admin keeps `src/admin/admin.css` (refreshed, scoped to `.ad`).

## Tokens (`base.css`)
- Colour: red `#c8102e`, gold `#f4c542`, ink `#2a1a14`, cream `#fff8ec`, tint `#fbf0dc`, line `#eadfcf`, muted `#6b5a50` (all body text >= 4.5:1).
- Spacing scale: `--s1..--s9` = 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96. Section padding `--sec` = clamp(48px, 7vw, 96px). Page gutter `--gut` = clamp(16px, 4vw, 32px). Container 1200px.
- Radii 8 / 14 / 20 / 28 / pill. Shadows `--sh-s/m/l`.
- Type: Fraunces (display, h1-h3), DM Sans (text). Fluid clamp() sizes.

## Components
Buttons `.btn` (+ `-primary -outline -ghost -gold -light -ghost-light`, `-lg -sm -block`; min height 44-54px), `.pill`, `.card`, forms (`.field`, `.form`), `.sec` / `.sec-tint` / `.sec-head`, focus ring (ink + gold) on every control.

## Layout rules
- Every page = `PageHero` or hero + stacked `.sec` blocks; no ad-hoc margins between sections.
- Header: sticky 64px (logo, Menu & Order, Stores, Our Story, Events, Track order, store chip, cart badge, Order now). Below 1000px: logo, cart, CTA, burger -> right drawer. No bottom dock; a mobile `CartBar` appears only when the cart has items.
- Home: product-first hero (dish disc, rotating dish picker, "Order this" opens `/shop?item=<slug>` via branch chooser), trust strip, favourites row, 3 steps, store map, live-counter band.
- Scroll: native only. Modals/drawer use a ref-counted `is-locked` class on `<html>` (`src/lib/scrollLock.js`), reset on route change.

## Round 2: Material Design 3
- Library: `@material/web` via wrappers in `src/components/m3/index.jsx` (Button, IconButton, TextField, Select, SwitchField, CheckField, RadioField, ChipFilter, TabBar, ConfirmDialog, MdDialog, List, NavBar, cards...). Booleans/value are set as properties, `input`/`change` via addEventListener; Enter submits forms.
- Theme: `src/design/m3.css` holds the M3 colour roles (brand red #c8102e, turmeric secondary/tertiary, cream surfaces), shape, type scale (`.t-*`, Fraunces display only), cards and snackbar. Admin (`.ad`) uses the same tokens one density tighter. Dark mode: not done.
- Chrome: top app bar (Layout), compact navigation bar under 700px, modal drawer, snackbar for toasts. Admin: rail on desktop, bottom nav on mobile.
- Dialogs: dish popup + branch chooser are custom sheets (`sheet.css`, `useSheet`): centered on desktop, bottom sheet on phones, only the body scrolls. Confirms use md-dialog.
- Intro loader (`IntroLoader.jsx`): once per session, skippable, transform/opacity only, scroll lock always released.
- Best sellers: `GET /api/popular` (real units ordered, cancelled excluded, flagged `bestSeller` items fill the gaps); admin flag in Menu editor.
- Pickup time: Today/Tomorrow `md-tabs`, slot `md-filter-chip`s grouped by part of day, ASAP/Schedule `md-radio` cards. Slots come only from the API.
