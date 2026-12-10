---
name: superadmin-app
description: Dedicated skill for developing and maintaining apps/superadmin (@sagana/superadmin), the Platform Superadmin Console. Use for any task targeting superadmin routes, platform-wide metrics, barangay management, or barangay admin account management.
---

# Superadmin App (`apps/superadmin` — `@sagana/superadmin`)

## 1. Scope & Isolation

- **Workspace**: `apps/superadmin/` (Vite port `5174`, `allowedRoles={['superadmin']}` in `apps/superadmin/src/providers.tsx`).
- **Isolation**: Keep all superadmin routes, domain types, API wrappers, hooks, components, and tests strictly inside `apps/superadmin/src/`. Never import from or modify `apps/admin/`.
- Load `workspace-isolation` + `ui-craftsman` before making changes.

## 2. Directory & Layer Map

Follow the same flat-layered structure inside `apps/superadmin/src/`:

- `types/` — Superadmin domain schemas/models aligned 1:1 with `sagana-backend` camelCase responses (zero mapper layers).
- `api/` — Thin REST wrappers calling `api` / `apiFetch` from `@sagana/shared/api/client` (e.g. `/superadmin/admins`, barangay endpoints).
- `hooks/` — TanStack Query v5 `useQuery` / `useMutation` hooks with structured `*Keys` factories.
- `components/` — Feature modules scoped strictly to superadmin workflows.
- `layout/superadmin-shell.tsx` — Navigation shell and sign-out controls.
- `routes/` — Route screens (`/superadmin/*`, `/sign-in/*`).
- `tests/` — Jest unit tests (`*.test.ts`) if adding non-trivial logic/API helpers.

## 3. App-Specific Rules

- **Strict Role Guard**: Never weaken `allowedRoles={['superadmin']}` in `apps/superadmin/src/providers.tsx`.
- **Reuse Before Creating**: Import primitives (`PageHeader`, `StatsGrid`, `FilterToolbar`, `Pagination`, `CustomDropdown`, `ErrorBoundary`) from `@sagana/ui`, and auth/socket/HTTP/date/CSV utils from `@sagana/shared/*`.
- **Promote Only When Truly Shared**: If superadmin needs a brand-new UI primitive that `apps/admin` will also use, place it in `@sagana/ui`; otherwise keep it local to `apps/superadmin/src/components/`.
- **Real-Time Socket Invalidation**: Pass superadmin `*Keys.all` to `<SocketProvider invalidateKeys={...}>` in `apps/superadmin/src/providers.tsx` as query hooks are added.

## 4. Verification

1. `pnpm --filter @sagana/superadmin build`
2. `pnpm --filter @sagana/superadmin test` (once tests exist)
3. `pnpm lint`
