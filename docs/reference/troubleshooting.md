# Troubleshooting & FAQ

Common questions, troubleshooting steps, and operational guidelines for the Sagana Web monorepo.

## Frequently Asked Questions

### Why does the page display a spinner upon reload?

When either app loads, `AuthProvider` verifies the active Clerk session and concurrently queries `GET /me` on `sagana-backend` to confirm the user's database role. The spinner displays until both checks resolve.

### How do I run Admin and Superadmin at the same time?

Run `pnpm dev` from the repository root to start both Vite dev servers in parallel (`apps/admin` on `http://localhost:5173` and `apps/superadmin` on `http://localhost:5174`).

If both apps share the same Clerk instance, browser cookies are scoped to `localhost` (not port). Open one portal in an Incognito/separate browser profile to stay signed into both simultaneously.

### How do I sign in to Superadmin?

1. Set `publicMetadata` on the Clerk user to `{ "role": "superadmin", "status": "active" }`.
2. If that user already exists in PostgreSQL `users`, update their row to `role = 'superadmin'` and `barangay_id = NULL` (brand-new users are auto-synced from Clerk on first `GET /me`).
3. Sign in at `http://localhost:5174/sign-in`.

### Can operators sign in to the web consoles?

No. Operators access the platform via `sagana-mobile`. `AuthProvider` enforces `allowedRoles` per web app (`['admin']` for Admin, `['superadmin']` for Superadmin) and rejects other roles.

## Common Issues & Solutions

### Missing Clerk Publishable Key

- **Symptom**: `Missing Clerk Publishable Key` screen or `Missing publishableKey` console warning.
- **Solution**: Ensure `VITE_CLERK_PUBLISHABLE_KEY` is defined inside `apps/admin/.env` and/or `apps/superadmin/.env` (Vite reads `.env` from each app folder, not the monorepo root) and restart the dev server.

### Backend Network Refusal

- **Symptom**: Console logs show `Failed to fetch DB user profile from /me`.
- **Solution**: Confirm `sagana-backend` is running on the URL matching `VITE_BACKEND_URL` (default: `http://localhost:3000`).
