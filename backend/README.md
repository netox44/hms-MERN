# Grandelle Backend

Express API for The Grandelle Hotel Management System. Requires Node.js 20.19 or later.

## Setup

```bash
npm ci
cp .env.example .env
# Set MongoDB URI, JWT_SECRET and the integration settings required by this deployment.
npm run dev
```

Run `npm test` for the backend unit and security tests. The integration suite runs only when `MONGO_TEST_URI` points to a disposable test database whose name contains `test`; it drops that database before running. Never point it at a production or personal development database.

## Environment

Use `.env.example` as the template. `JWT_SECRET` must be a strong random value of at least 32 characters. Store credentials only in the private environment file or deployment secret manager. Do not add an Admin email or password to the environment. Rotating the JWT secret invalidates all existing sessions.

## Administrator provisioning

Register the owner through the public registration workflow. The new account is initially assigned the `guest` role and its password is stored as a bcrypt hash. Grant administrator access directly in MongoDB for the trusted owner account:

```javascript
db.users.updateOne(
  { email: "owner@example.com" },
  { $set: { role: "admin", isActive: true, archivedAt: null } }
);
```

The registered password does not change. Sign out and sign in again after the role change. Protected API requests reload the active user from MongoDB, so authorization follows the current database role. There is no Admin bootstrap or recovery CLI.

## Staff accounts

Admin creates staff accounts in **Dashboard → Users & Accounts**. Supported operational roles are Manager, Receptionist and Housekeeping; Guest accounts are also supported. Multiple accounts per role are allowed. The initial password is supplied by Admin and hashed by the User model before persistence.

## Shared work and audit trail

The staff activity endpoint is role-scoped at `/api/activity/team`; the complete audit endpoint `/api/activity` is restricted to Admin. Housekeeping tasks and maintenance items are visible to the team, while updates are restricted to management or the employee responsible for the task. Guest service requests and stay enquiries use assignment and status-transition controls, with attribution fields and activity audit records.

## No demo seeder

This package intentionally contains no demo `seed.js` file or `seed` npm script. Do not restore or run an older destructive demo seeder against a database containing real records.
