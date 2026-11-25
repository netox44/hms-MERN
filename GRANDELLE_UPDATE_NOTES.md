# Grandelle update

This package contains the requested updates to the supplied Grandelle project.

## Changes

1. Fixed the admin/manager facility-bookings screen. The previous `frontend/src/pages/admin/ServiceBookings.jsx`
   had guest-panel code and called the guest-only `/service-bookings/mine` endpoint. It now uses the staff
   endpoint (`GET /api/service-bookings`) and the existing staff status-update endpoint. The backend already
   authorizes `admin`, `manager`, and `receptionist` for these staff routes, so no access-control weakening or
   booking-data migration was needed.

2. Added a Reservations dropdown to admin and manager navigation. Room, facility, and offer reservations are
   grouped there. Receptionists get room and facility reservations in their Reservations dropdown; offer
   management remains available to admin and manager only, matching the existing route permissions.

3. Updated Billing & Folios:
   - Only reservations without a created bill remain in the upper billing queue.
   - Created bills remain in the lower recent-bills list.
   - Every recent bill with a linked reservation has an Open folio action.
   - Opening a recent bill loads its folio in the upper-right panel.
   - The close (X) action closes the selected folio.
   - Deleting an unpaid bill removes it from the recent list and makes the reservation eligible to return to
     the upper unbilled queue.
   - The recent-bills endpoint now returns up to 200 latest bills, while the per-reservation summaries still
     drive the upper unbilled queue.

## Files changed

- `frontend/src/pages/admin/ServiceBookings.jsx`
- `frontend/src/components/layout/DashboardLayout.jsx`
- `frontend/src/pages/receptionist/Billing.jsx`
- `frontend/src/styles/grandelle-final-pass.css`
- `backend/controllers/billingController.js`

## Validation

- Frontend JSX parsed successfully for all changed JSX files.
- Backend syntax checks passed for the changed controller and relevant service-booking route/controller/middleware.
- CSS parsed successfully.
- Existing frontend dashboard-data tests: 4 passed.

A live MongoDB integration test and a browser-based end-to-end test were not run here.

## Environment and local run

The project now starts both applications from its root folder:

```bash
npm run dev
```

The launcher installs missing frontend/backend dependencies on first use, starts the API on port `5000`, and starts Vite on port `5173`. Open `http://localhost:5173`.

The frontend uses `VITE_API_URL=/api`; Vite forwards requests to the local backend. The backend reads MongoDB and authentication settings from `backend/.env`. Keep that file private and make sure its MongoDB URI points to the database containing your Grandelle records. Check `http://127.0.0.1:5000/api/health` and confirm the database status is `connected` before testing login.
