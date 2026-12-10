---
trigger: always_on
description: Core web architecture rules for sagana-web synced with sagana-mobile covering directory structure, backend-aligned types, thin REST APIs, TanStack Query v5 hooks, and Tailwind v4
---

# Web Architecture Rules (web-ui / web-architect)

## 1. Project Directory Structure
All client code inside `sagana-web` follows a plain pnpm workspace monorepo (`apps/*` + `packages/*`) with the mobile-synced flat-layered architecture:

```text
packages/shared/src/          # CROSS-APP CORE (API CLIENT, AUTH/SOCKET CONTEXT, UTILS, BASE TYPES)
├── types/                    # api.ts, auth.ts
├── api/                      # client.ts (apiFetch<T>), user.api.ts
├── context/                  # auth-context.tsx, socket-context.tsx
├── hooks/                    # use-dialog-focus.ts
└── lib/                      # utils.ts, date-range.ts, csv-utils.ts, password-reset.ts, session-persistence.ts, socket.ts, logger.ts

packages/ui/                  # SHARED UI PRIMITIVES, TOKENS & ASSETS
├── fonts/                    # SpotifyMix-*.woff2
├── assets/                   # sagana-logo.png
└── src/
    ├── styles.css            # Tailwind v4 @theme tokens & @font-face rules
    └── components/           # skeleton, custom-dropdown, date-range-calendar, error-boundary, export-dropdown, filter-toolbar, page-header, pagination, stats-grid

apps/admin/src/               # BARANGAY ADMIN CONSOLE (@sagana/admin)
apps/superadmin/src/          # PLATFORM SUPERADMIN CONSOLE (@sagana/superadmin)
└── (each app follows)
    ├── types/                # Domain schemas & display helpers
    ├── api/                  # Thin REST wrappers using @sagana/shared/api/client
    ├── hooks/                # TanStack Query v5 reads & mutations
    ├── components/           # Feature modules
    ├── layout/               # App shell
    ├── routes/               # Route screens
    └── tests/                # Dedicated Jest unit test suites (*.test.ts)
```

## 2. Routing Hierarchy
- React Router v8 with `AuthGuard` and app shell in `apps/<app>/src/layout/` (`allowedRoles` configured in `AuthProvider`).
- Providers wrap cleanly from `apps/<app>/src/main.tsx` / `providers.tsx` (`ClerkProvider` -> `QueryClientProvider` -> `AuthProvider` -> `SocketProvider` -> Router).

## 3. Server State Management (TanStack Query v5)
- All server data reads AND writes belong in `src/hooks/use-*.ts`:
  - `useQuery` with structured `*Keys` factories (`*Keys.all`, `*Keys.list()`, `*Keys.stats`) for reads.
  - `useMutation` for writes (status toggles, profile updates, deletions) with `onSuccess` invalidating `*Keys.all`.
  - Pages and modals must call hook mutations (`mutateAsync`), never raw `api.*` write calls paired with manual `queryClient.invalidateQueries()`.
- Real-time updates arrive via `socket-context.tsx` and invalidate affected `*Keys.all`; do not add `setInterval` polling loops in UI components.

## 4. Zero Axios & Shared Utilities First
- All network calls use `apiFetch<T>()` in `@sagana/shared/api/client`. Axios is banned.
- Shared date formatting, initials, and pagination helpers belong in `@sagana/shared/lib/utils`; never duplicate formatting helpers across components or API files.
