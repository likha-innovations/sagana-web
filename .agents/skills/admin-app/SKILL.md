---
name: admin-app
description: Dedicated skill for developing and maintaining apps/admin (@sagana/admin), the Barangay Admin Console. Use for any task targeting admin routes, operator accounts, machines, compost batches, barangay codes, admin dashboard, or PDF/CSV reports.
---

# Admin App (`apps/admin` — `@sagana/admin`)

## 1. Scope & Isolation

- **Workspace**: `apps/admin/` (Vite port `5173`, `allowedRoles={['admin']}` in `apps/admin/src/providers.tsx`).
- **Isolation**: Keep all barangay-admin-specific types, APIs, hooks, feature components, and tests inside `apps/admin/src/`. Do not import from or edit `apps/superadmin/`.
- Load `workspace-isolation` + `ui-craftsman` before making changes.

## 2. Directory & Layer Map

- `apps/admin/src/types/` — `barangay.ts`, `batch.ts`, `dashboard.ts`, `machine.ts`, `operator.ts` (1:1 camelCase `sagana-backend` models).
- `apps/admin/src/api/` — `barangay.api.ts`, `batch.api.ts`, `dashboard.api.ts`, `machine.api.ts`, `operator.api.ts` using `api` / `apiFetch` from `@sagana/shared/api/client`.
- `apps/admin/src/hooks/` — `use-batches.ts`, `use-dashboard-data.ts`, `use-machines.ts`, `use-operators.ts` (`*Keys` factories + `useQuery`/`useMutation`).
- `apps/admin/src/components/` — `auth/`, `compost-batches/`, `dashboard/`, `machines/`, `operator-accounts/`, `settings/`.
- `apps/admin/src/lib/` — `export-*-report.ts`, `export-sheets.ts`, `pdf-utils.ts`, `sensor-utils.ts`.
- `apps/admin/src/layout/app-shell.tsx` & `apps/admin/src/routes/auth/` — Admin navigation shell and auth routes (`/admin/*`, `/sign-in/*`, `/forgot-password`).
- `apps/admin/src/tests/` — Jest unit tests (`*.test.ts`). Map any new `@sagana/*` subpath in `apps/admin/jest.config.cjs` if needed.

## 3. App-Specific Rules

- **Real-Time Socket Invalidation**: Register any new admin query key family in `ADMIN_SOCKET_INVALIDATE_KEYS` in `apps/admin/src/providers.tsx`.
- **Shared Imports**: Consume UI primitives from `@sagana/ui` and cross-app infra from `@sagana/shared/*`. Never duplicate helpers already in `@sagana/shared`.
- **Password Onboarding Guard**: Preserve `isPendingPasswordChange` lock behavior in `apps/admin/src/App.tsx` and `app-shell.tsx`.

## 4. Verification

1. `pnpm --filter @sagana/admin test`
2. `pnpm --filter @sagana/admin build`
3. `pnpm lint`
