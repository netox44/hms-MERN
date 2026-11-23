# The Grandelle: local development and Vercel deployment

## Local development

Run the backend and frontend in two terminals.

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`).

Local `frontend/.env` must use the Vite proxy:

```env
VITE_API_URL=/api
VITE_SITE_URL=http://localhost:5173
```

`vite.config.js` proxies `/api` to `http://127.0.0.1:5000`. If `VITE_API_URL` points to a deployed backend, local development stops using the local API. Keep it as `/api` locally and restart Vite after changing it.

Local `backend/.env` needs at least:

```env
MONGO_URI=mongodb+srv://...
JWT_SECRET=at-least-32-random-characters
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
CLIENT_URL=http://localhost:5173
```

Optional email, Cloudinary and Google settings can stay empty.

## Deploy the backend to Vercel

1. Import the repository as a new Vercel project.
2. Set **Root Directory** to `backend`.
3. Leave the framework preset on **Express** (Vercel detects it automatically). Do not set a build command or output directory.
4. Keep `backend/server.js` as the entry point. It already exports the Express app with `module.exports = app`, which Vercel requires. Do not add an `api/` wrapper or a `vercel.json` to the backend.
5. Add these Environment Variables in the backend project:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | MongoDB Atlas production connection string |
| `JWT_SECRET` | A new private secret of at least 32 characters |
| `JWT_EXPIRES_IN` | `7d` |
| `FRONTEND_URL` | Deployed frontend origin, for example `https://your-site.vercel.app` |
| `CLIENT_URL` | The same deployed frontend origin |

Optional: `GOOGLE_CLIENT_ID`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD` (or legacy `EMAIL_PASS`), `EMAIL_FROM`, and the complete Cloudinary trio.

6. Deploy. Open `https://your-backend.vercel.app/api/live` and `https://your-backend.vercel.app/api/health`.

If the URL returns `DEPLOYMENT_NOT_FOUND`, the deployment no longer exists. Redeploy from **Vercel → Project → Deployments → Redeploy**, or push a new commit. The project domain becomes active again after a successful deployment.

If `/api/health` reports a disconnected database, check `MONGO_URI` and Atlas **Network Access**. Vercel functions use dynamic egress IPs, so Atlas normally needs `0.0.0.0/0` (or a paid static-egress setup).

After the first production deployment, run the index setup once from a machine that can reach the production database:

```bash
cd backend
npm run ensure-upgrade-indexes
```

## Deploy the frontend to Vercel

1. Import the same repository as a second Vercel project.
2. Set **Root Directory** to `frontend`.
3. Vercel uses `frontend/vercel.json` to build the Vite app and rewrite client-side routes to `index.html`.
4. Add these Environment Variables:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `/api` (recommended) or `https://your-backend.vercel.app/api` |
| `VITE_SITE_URL` | Deployed frontend origin, for example `https://your-site.vercel.app` |
| `VITE_GOOGLE_CLIENT_ID` | Optional; must match backend `GOOGLE_CLIENT_ID` |

5. Redeploy after changing environment variables because Vite bakes them into the build.

`frontend/vercel.json` proxies `/api/*` to:

```text
https://grandlebackend.vercel.app/api/*
```

If the backend is redeployed under a different domain, update that rewrite in `frontend/vercel.json` and redeploy the frontend. Using `VITE_API_URL=/api` with this rewrite avoids browser CORS problems because requests stay on the frontend origin.

## CORS

The backend allows origins listed in `FRONTEND_URL` and `CLIENT_URL`. It also allows `https://*.vercel.app` origins by default so preview and production deployments work without extra configuration. Set `ALLOW_VERCEL_ORIGINS=false` to disable that fallback and require explicit origins.

Custom frontend domains must be added to `FRONTEND_URL` and `CLIENT_URL` without a trailing slash.

## Deployment verification

1. `https://your-backend.vercel.app/api/live` returns `{"success":true,"status":"alive"}`.
2. `https://your-backend.vercel.app/api/health` returns `"database":"connected"`.
3. The frontend loads rooms and can sign in.
4. The browser Network panel shows `200` responses for `/api/...` with no CORS or mixed-content errors.
5. Confirm Atlas, email and media dashboards show the expected production activity.

## Common problems

| Symptom | Fix |
| --- | --- |
| Backend URL returns `DEPLOYMENT_NOT_FOUND` | Redeploy the backend project; the old deployment was deleted |
| Backend returns `503` and says the database is not connected | Check `MONGO_URI`, Atlas network access, and database user permissions |
| Backend crashes at startup | `JWT_SECRET` must be at least 32 characters; `MONGO_URI` is required in production |
| Frontend loads but API requests return `404` | Set `VITE_API_URL` correctly and update the `/api` rewrite if the backend domain changed |
| CORS error in the browser | Add the exact frontend origin to `FRONTEND_URL` and `CLIENT_URL`, then redeploy the backend |
| Local frontend cannot reach the API | Set local `VITE_API_URL=/api` and start the backend on port `5000` |
| Login works for old accounts but not new ones | Emails are stored lowercase; keep lookup and storage normalized |
