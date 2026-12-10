# Architecture & Conventions

Overview of the pnpm workspace monorepo layout, package boundaries, and coding standards in Sagana Web.

## Workspace Structure

```text
sagana-web/
├── apps/
│   ├── admin/                # @sagana/admin (port 5173) — Barangay Admin Console
│   │   └── src/              # types/, api/, hooks/, components/, layout/, lib/, routes/, tests/
│   └── superadmin/           # @sagana/superadmin (port 5174) — Platform Superadmin Console
│       └── src/              # layout/, routes/, App.tsx, providers.tsx
├── packages/
│   ├── ui/                   # @sagana/ui — Shared UI primitives, @theme styles.css, fonts, assets
│   └── shared/               # @sagana/shared — apiFetch, userApi, AuthProvider, SocketProvider, utils, base types
├── docs/                     # VitePress technical documentation
├── .agents/ & .codex/        # Shared agent instructions and workspace-isolation skills
├── pnpm-workspace.yaml
└── package.json
```

## Dependency Rules

Dependencies flow strictly one way with zero cross-app imports:

1. `apps/*` -> `@sagana/ui` -> `@sagana/shared`
2. `apps/admin` and `apps/superadmin` never import from each other.
3. Within each app, layers flow unidirectionally:
   - `routes` / `pages` depend on `components`, `hooks`, `@sagana/ui`, `@sagana/shared`, and `types`.
   - `components` depend on `types`, `@sagana/ui`, and `@sagana/shared`.
   - `hooks` depend on `api` and `types`.
   - `api` depends only on `@sagana/shared` and `types`.

Internal workspace packages (`@sagana/ui` and `@sagana/shared`) export raw `.ts`/`.tsx`/`.css` files compiled directly by Vite — no separate package build step is required.

## React 19 Alignment

1. **Direct Named Imports**: Ban namespace imports such as `React.useState` or `React.FC`. Always import named identifiers directly:
   ```tsx
   import { useState, type ReactNode } from 'react'
   ```
2. **Explicit Function Components**: Declare component prop types directly on function signatures:
   ```tsx
   export function AppShell({ children }: { children: ReactNode }) { ... }
   ```
3. **Zero Axios**: All network requests use native `fetch` via `apiFetch<T>` in `@sagana/shared/api/client`.

## Antislop Engineering Guidelines

- **Zero em dashes (`—`)** in UI copywriting and system messages.
- **Honest placeholders**: Unconnected sections display clear status markers rather than invented telemetry data.
- **Mobile-first tap targets**: Interactive buttons, inputs, and triggers maintain a minimum `44px` tap target.
