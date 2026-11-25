# The Grandelle — Local Development

This project runs locally as two services: a Vite frontend and an Express API. The frontend sends `/api` requests through the Vite development proxy to `http://127.0.0.1:5000`.

## Requirements

- Node.js 20.19 or newer
- npm
- A reachable MongoDB Atlas database URI

## 1. Start the backend

Open a terminal in the project folder and run:

```powershell
cd backend
npm ci
npm run dev
```

The API listens on `http://localhost:5000`. Confirm database connectivity at `http://localhost:5000/api/health`; the response must show `"database":"connected"`.

## 2. Start the frontend

Open a second terminal in the project folder and run:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Do not replace `VITE_API_URL=/api` in `frontend/.env`; Vite forwards API calls to the local backend. The frontend is pinned to port `5173` so the Google OAuth origin remains stable.

After both dependency folders have been installed once, you can also double-click `start-local.bat` to open both servers in separate terminal windows.

## Environment files

- `backend/.env` contains the MongoDB URI, JWT secret, Google OAuth client ID, Cloudinary and optional email configuration. Keep it private.
- `frontend/.env` contains only public Vite settings. Its Google client ID must be the same as `GOOGLE_CLIENT_ID` in `backend/.env`.
- In Google Cloud Console, add `http://localhost:5173` under the OAuth client's **Authorized JavaScript origins**. The frontend and backend client IDs already match in the supplied environment files. Restart both servers after changing environment values.
- The supplied MongoDB URI currently has no database name in its path, so MongoDB uses its default database, `test`. Keep that only if your existing Grandelle collections are in `test`. If they are stored in another Atlas database, add that exact database name after the host and before `?` in both `MONGO_URI` and `MONGODB_URI`. Do not guess the name or create a new empty database.

## Useful checks

- API process: `http://localhost:5000/`
- Database: `http://localhost:5000/api/health`
- Google OAuth configuration: `http://localhost:5000/api/auth/google/config`
- Frontend: `http://localhost:5173`

Install dependencies with `npm ci` inside each package folder. Run backend tests with `cd backend; npm test` and frontend tests with `cd frontend; npm test`.

