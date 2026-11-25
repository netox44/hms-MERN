# The Grandelle — Local Development

## Start the complete project

Requirements: Node.js 20.19 or newer and npm.

1. Open a terminal in the `Grandelle` project root.
2. Run:

   ```bash
   npm run dev
   ```

3. Open the frontend at `http://localhost:5173`.

The root command starts both applications together:

- Frontend: Vite on `http://localhost:5173`
- Backend: Express API on `http://127.0.0.1:5000`

On the first run, the launcher automatically installs missing frontend and backend dependencies. Press `Ctrl+C` once to stop both servers.

## Local API configuration

The frontend uses the relative API path `/api`. Vite proxies it to the local Express server at `http://127.0.0.1:5000`, so browser requests do not call a deployed API host.

The frontend configuration is in `frontend/.env`:

```env
VITE_API_URL=/api
VITE_SITE_URL=http://localhost:5173
```

Do not replace `VITE_API_URL` with a hosted backend URL for local development.

## Database and login

The backend reads MongoDB and authentication settings from `backend/.env`. The existing local environment file is retained in this project. Keep `MONGO_URI` or `MONGODB_URI` set to the MongoDB database that contains your Grandelle records, and keep `JWT_SECRET` at least 32 characters long.

The API starts even while MongoDB is reconnecting, but database-backed pages and login will not work until the database connects. Check these endpoints:

- `http://127.0.0.1:5000/api/live` — confirms the API process is running.
- `http://127.0.0.1:5000/api/health` — must return `"database":"connected"` before login and database records can load.

If the health endpoint reports `disconnected` or `degraded`, check that the MongoDB Atlas cluster is running, the connection string and database-user password are correct, and your current public IP is permitted under Atlas **Network Access**. Also check that your network or DNS provider allows MongoDB SRV lookups. The application does not create fake hotel records when the database is unavailable.

## Run applications separately

Backend only:

```bash
cd backend
npm run dev
```

Frontend only, in a second terminal:

```bash
cd frontend
npm run dev
```

## Build

From the project root:

```bash
npm run build
```
