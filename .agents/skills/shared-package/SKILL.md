---
name: shared-package
description: Dedicated skill for modifying packages/shared (@sagana/shared). Use when updating the HTTP client, Clerk auth context, Socket.IO provider, shared hooks, date/CSV/password/session/logger utilities, or base api/auth types used across web apps.
---

# Shared Package (`packages/shared` — `@sagana/shared`)

## 1. Scope & Boundaries

- **Workspace**: `packages/shared/` — raw TypeScript/TSX compiled directly by each app's Vite build (no separate build step).
- **Exports**: Managed explicitly in `packages/shared/package.json` (`"."` barrel + explicit subpaths like `./api/client`, `./context/auth`, `./context/socket`, `./lib/*`, `./types/*`).
- Load `workspace-isolation` before editing.

## 2. Strict Rules

1. **Zero App-Specific Coupling**: Never import from `apps/admin`, `apps/superadmin`, or `@sagana/ui`. Do not reference admin-only query keys, routes, or barangay-only domain types (`Machine`, `CompostBatch`, `OperatorAccount`).
2. **Parameterize App Differences**:
   - `AuthProvider` (`src/context/auth-context.tsx`) accepts `allowedRoles` instead of hardcoding `'admin'`.
   - `SocketProvider` (`src/context/socket-context.tsx`) accepts `invalidateKeys` instead of importing app query keys.
3. **Keep Subpath Exports & Jest Mappers Synced**: When adding a new file intended for direct subpath import, add it to `packages/shared/package.json` `"exports"`, re-export from `packages/shared/src/index.ts`, and update `apps/admin/jest.config.cjs` `moduleNameMapper` if tests mock that subpath.
4. **Tests Live Beside Shared Code**: Put unit tests for `@sagana/shared` modules in `packages/shared/src/tests/*.test.ts` using relative imports (`../lib/...`, `../api/...`).

## 3. Verification (Always Verify Downstream Apps)

Because both apps consume `@sagana/shared`:

1. `pnpm --filter @sagana/shared typecheck`
2. `pnpm --filter @sagana/ui typecheck`
3. `pnpm test` (runs both `packages/shared` and `apps/admin` Jest suites)
4. `pnpm build` (builds both `apps/admin` and `apps/superadmin`)
5. `pnpm lint`
