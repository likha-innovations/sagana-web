# Environment Variables Schema

Reference for environment configuration variables required by each app in Sagana Web (`apps/admin` and `apps/superadmin`).

## Required Variables

| Variable | Description | Example Format |
|---|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk authentication publishable frontend API key | `pk_test_...` |
| `VITE_BACKEND_URL` | Base URL of the `sagana-backend` API & Socket.IO server | `http://localhost:3000` |

## Setup Instructions

1. Copy `.env.example` into each app directory:
   ```bash
   cp apps/admin/.env.example apps/admin/.env
   cp apps/superadmin/.env.example apps/superadmin/.env
   ```
2. Populate the keys in each app's `.env` file.
3. Restart the development server (`pnpm dev`, `pnpm dev:admin`, or `pnpm dev:superadmin`) for changes to take effect.

## Security Directives

- Never commit `.env` or files containing live credentials to version control.
- Inspect and verify variable names strictly from `.env.example`.
- Do not output credentials or tokens in console logs.
