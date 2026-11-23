# The Grandelle HMS Frontend

React 19 + Vite frontend for The Grandelle hotel management and booking platform.

## Run locally

Run the backend in its own terminal first (or in a second terminal alongside this one):

```powershell
cd backend
npm install
npm run dev
```

Then open another terminal at the project root and run:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. Vite proxies `/api` to `http://127.0.0.1:5000`, so `VITE_API_URL=/api` is the default and normally needs no change. The optional frontend `.env` should contain only public `VITE_` settings; never put backend credentials there.

## Build and preview

From `frontend/`:

```powershell
npm run build
npm run preview
```

## Browser smoke tests

After building, install Chromium once and run the tests:

```powershell
npm run test:e2e:install
npm run test:e2e
```

## Image management

Edit `src/config/images.js` to replace the default static/editorial photography. Every entry includes a detailed comment describing its page and placement. Room photographs, room details, prices, availability, offers, services, user data, reservations, uploaded media and CMS-selected photography remain dynamic and are loaded from the API/database. Do not add those records to the static catalogue.

## Application areas

Public pages include Home, hotel overview, live rooms, room details, booking/enquiry, packages and offers, dining, facilities, wellness, experiences, gallery, location, contact, privacy and terms. Dashboard areas include guest, admin, manager, receptionist and housekeeping workflows. Admin/manager configuration includes room categories, rooms, packages/offers, services, the media library and dynamic payment method/plan settings. Guest payment selections are saved with reservations. Cash, Card payment and Bank Transfer remain available when enabled by the hotel. Card payments are collected on the physical reception terminal and recorded by staff using the amount, last four digits and terminal receipt/authorization reference; the application never stores a full card number or CVV and does not claim an online charge. Bank details and an optional QR image are managed dynamically by an administrator in Website Content → Payments.

The public hotel experience uses a photo-led hero with scroll-triggered reveals and image transitions. No Three.js/WebGL scene is required. Browser Back/Forward navigation restores the previous public-page scroll position. Reduced-motion preferences are respected.

Editorial gallery imagery is illustrative until replaced with approved hotel photographs. Review `src/config/images.js` and replace illustrative content with genuine property photography before launch.
