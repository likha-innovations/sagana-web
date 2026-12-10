# Project Memory: sagana-web

Web monorepo for the Sagana platform (`apps/admin` + `apps/superadmin`) using plain pnpm workspaces, React 19, Vite 8, Tailwind CSS v4, React Router v8, Clerk authentication, and TanStack Query v5.

## Commands
- `pnpm dev` — Start both Admin (`http://localhost:5173`) and Superadmin (`http://localhost:5174`) dev servers in parallel
- `pnpm dev:admin` (or `pnpm start`) — Start Admin Vite dev server (`http://localhost:5173`)
- `pnpm dev:superadmin` — Start Superadmin Vite dev server (`http://localhost:5174`)
- `pnpm test` — Run Jest test suites across all workspaces (`packages/shared`, `apps/admin`)
- `pnpm build` — TypeScript compile (`tsc -b`) and Vite production bundle for all apps
- `pnpm lint` — ESLint validation across the entire monorepo
- `pnpm docs:dev` / `pnpm docs:build` / `pnpm docs:preview` — VitePress documentation

## Workspace Layout
- `apps/admin/` (`@sagana/admin`): Barangay Admin Web Console (`api/`, `components/`, `hooks/`, `layout/`, `lib/`, `routes/`, `types/`, `tests/`).
- `apps/superadmin/` (`@sagana/superadmin`): Platform Superadmin Console.
- `packages/ui/` (`@sagana/ui`): Shared UI primitives (`components/*`), theme CSS/tokens (`src/styles.css`), `Spotify Mix` fonts (`fonts/`), and brand assets (`assets/`).
- `packages/shared/` (`@sagana/shared`): Shared HTTP client (`api/client`), `userApi`, `AuthProvider` (`allowedRoles`), `SocketProvider` (`invalidateKeys`), `useDialogFocus`, Clerk/password/session/date/CSV utilities, and core `api`/`auth` types.

## Decisions & Standards
- **Plain pnpm Workspaces**: No Turborepo; internal packages (`@sagana/ui`, `@sagana/shared`) export raw `.ts`/`.tsx`/`.css` compiled directly by Vite.
- **React 19 Alignment**: Direct named imports only. `React.FC` and `React.*` namespace calls are banned.
- **Typed Native Fetch**: Zero Axios. Native `apiFetch<T>` handles envelope unwrapping and `ApiError` throwing.
- **Backend Parity (No Mapper Layer)**: Consumes camelCase `sagana-backend` Prisma properties (`fullName`, `createdAt`, `macAddress`, `barangay`) directly across types, APIs, hooks, components, and exports.
- **Role Structure & Brand Alignment**: `AuthProvider` enforces `allowedRoles` per app (`['admin']` in `admin`, `['superadmin']` in `superadmin`) with the shared Sagana olive-green/cream palette (`#718619`, `#FAF9EE`).
