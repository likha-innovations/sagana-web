---
name: workspace-isolation
description: Enforce strict app and package boundaries in the sagana-web pnpm monorepo. Use whenever creating, editing, or refactoring features in apps/admin, apps/superadmin, packages/ui, or packages/shared so changes stay isolated to the target workspace without leaking across apps.
---

# Monorepo Workspace Isolation

## 1. Pick One Primary Target First

Before writing code, classify the task into its exact workspace:

- `apps/admin` (`@sagana/admin`) — Barangay Admin features, routes (`/admin/*`), domain APIs/hooks/components, admin tests.
- `apps/superadmin` (`@sagana/superadmin`) — Platform Superadmin features, routes (`/superadmin/*`), superadmin APIs/hooks/components.
- `packages/ui` (`@sagana/ui`) — Presentational primitives, `@theme` tokens, fonts, and brand assets shared by **both** apps.
- `packages/shared` (`@sagana/shared`) — Cross-app infra (`apiFetch`, `userApi`, `AuthProvider`, `SocketProvider`, generic utilities, `api`/`auth` base types).

Also load the dedicated skill for each workspace you touch: `admin-app`, `superadmin-app`, `ui-package`, or `shared-package`.

## 2. Hard Isolation Rules

1. **Zero Cross-App Imports**: `apps/admin` must never import from `apps/superadmin`, and `apps/superadmin` must never import from `apps/admin`.
2. **Do Not Touch the Sibling App Unasked**: When working on `admin`, leave `apps/superadmin/` untouched (and vice versa).
3. **One-Way Dependency DAG**:
   `apps/*` -> `@sagana/ui` -> `@sagana/shared`
   - Never let `packages/shared` import from `@sagana/ui` or `apps/*`.
   - Never let `packages/ui` import app-specific domain types, hooks, or routes.
4. **Promote Only on Real Reuse (YAGNI)**: Keep new types, APIs, hooks, and components inside the target app (`apps/admin` or `apps/superadmin`) by default. Move something to `packages/shared` or `packages/ui` only when both apps genuinely need it — and parameterize app differences (`allowedRoles`, `invalidateKeys`, props) instead of hardcoding one app's behavior.
5. **Independent Auth & Env**: Never mix admin and superadmin Clerk roles or `.env` assumptions. Keep `allowedRoles` scoped per app.

## 3. Verification Scope

Run targeted checks for the touched workspace first, then repo-wide gates before finishing:

1. Touched package/app check (`pnpm --filter @sagana/<target> build` / `test` / `typecheck`).
2. `pnpm lint` (whole monorepo) and `pnpm test` + `pnpm build` if a shared package (`@sagana/ui` or `@sagana/shared`) was modified.
