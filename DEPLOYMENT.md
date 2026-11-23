# The Grandelle: local development and Vercel deployment

## Keep the current local workflow

The project remains split into `backend` and `frontend`. The Vercel setup does not change the local commands or Vite's `/api` proxy.

1. In one terminal, run `cd backend`, `npm install`, then `npm run dev`.
2. In a second terminal, run `cd frontend`, `npm install`, then `npm run dev`.
3. Open the local URL printed by Vite (normally `http://localhost:5173`).

Keep the existing local `backend/.env` and `frontend/.env` files on your computer. They are intentionally excluded from Git and must not be uploaded to a public repository.

## Deploy the backend to Vercel

Create a Vercel project connected to the repository and set **Root Directory** to `backend`. Vercel's Express framework detection uses the existing `server.js` export directly as the serverless application. No extra API wrapper, catch-all route, or change to the local `npm run dev` command is required.

Add these Environment Variables in the backend Vercel project:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | Your MongoDB Atlas connection string (use a production database) |
| `JWT_SECRET` | A new, private random secret of at least 32 characters |
| `JWT_EXPIRES_IN` | `7d` (or your chosen duration) |
| `FRONTEND_URL` | The deployed frontend origin, e.g. `https://your-site.vercel.app` |
| `CLIENT_URL` | The same deployed frontend origin |

Add optional variables only when you use the corresponding features: `GOOGLE_CLIENT_ID`, the complete set of `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`, and your SMTP `EMAIL_*` settings. Do not commit secrets or copy the contents of local `.env` files into source code.

Use a MongoDB Atlas replica-set deployment for booking workflows that rely on MongoDB transactions. Configure Atlas network access for the backend deployment according to your security policy; do not leave broad database access enabled unnecessarily.

## Deploy the frontend to Vercel

Create a second Vercel project from the same repository and set **Root Directory** to `frontend`. Vercel uses `frontend/vercel.json` to build the Vite app and rewrite browser-side routes to `index.html`.

Set these frontend Environment Variables:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://your-backend.vercel.app/api` (the backend deployment origin plus `/api`) |
| `VITE_SITE_URL` | The deployed frontend origin, e.g. `https://your-site.vercel.app` |
| `VITE_GOOGLE_CLIENT_ID` | Optional; must match backend `GOOGLE_CLIENT_ID` when Google sign-in is enabled |

After the first frontend deployment, update `FRONTEND_URL` and `CLIENT_URL` in the backend project to the final frontend domain, then redeploy the backend. Add any custom frontend domain to those same backend variables.

## Deployment verification

After both deployments:

1. Open `https://your-backend.vercel.app/api/live`; it should return a JSON response with `success: true` and `status: "alive"`.
2. Open the frontend domain and test sign-in, room reservations, facility/dining reservations, offer eligibility, offer reservation submission, guest offer reservations, and manager/admin offer management.
3. Confirm the browser's Network panel sends API requests to the backend deployment and that no CORS, 404, or mixed-content errors appear.
4. Verify the configured MongoDB database and email/media providers from their dashboards. A green frontend build alone does not verify these third-party services.

## Important payment integration boundary

The existing project has payment-method and advance-plan configuration, but it does not contain live Easypaisa, JazzCash, or card-gateway credentials, checkout endpoints, or signed payment webhooks. Offer reservations therefore save the guest's selected method and requested advance for staff verification; they do not charge a wallet or card. Do not mark an advance as received until a real provider callback or a verified staff workflow confirms it. A production payment gateway must be integrated separately before taking online payments.
