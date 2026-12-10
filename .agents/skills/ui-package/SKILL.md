---
name: ui-package
description: Dedicated skill for modifying packages/ui (@sagana/ui). Use when adding or updating shared UI primitives, Tailwind v4 @theme design tokens, fonts, or shared brand assets consumed by admin and superadmin.
---

# UI Package (`packages/ui` — `@sagana/ui`)

## 1. Scope & Boundaries

- **Workspace**: `packages/ui/` — raw TSX/CSS compiled directly by each app's Vite + Tailwind v4 pipeline (no separate build step).
- **Contents**:
  - `src/components/*` — Shared presentational primitives (`Skeleton`, `PageHeader`, `StatsGrid`, `FilterToolbar`, `Pagination`, `CustomDropdown`, `DateRangeCalendar`, `ExportDropdown`, `ErrorBoundary`), re-exported from `packages/ui/src/index.ts`.
  - `src/styles.css` — Shared Tailwind v4 `@theme` palette/typography tokens, `@font-face` (`url('@sagana/ui/fonts/...')`), and base body styles.
  - `fonts/` & `assets/` — Shared `Spotify Mix` `.woff2` fonts and `sagana-logo.png`, exposed via `packages/ui/package.json` `"exports"`.

## 2. Strict Rules

1. **Presentational Only**: Keep components stateless or UI-state-only (`props` in, callbacks out). Never import app routes, TanStack Query hooks, `AuthProvider`, or domain APIs into `@sagana/ui`.
2. **Dependency Direction**: `@sagana/ui` may depend on `@sagana/shared` (`lib/*`) and `lucide-react`, never on `apps/*`.
3. **Tailwind v4 Class Scanning & Font URLs**:
   - Consumer apps must keep `@source "../../../packages/ui/src";` and `@import "@sagana/ui/styles.css";` in their `src/index.css`.
   - Font URLs inside `packages/ui/src/styles.css` must use `url('@sagana/ui/fonts/...')` (not relative `../fonts/...`) so Vite bundles fonts cleanly in every app.
4. **Design & React 19 Discipline**:
   - Follow `DESIGN.md` tokens (`bg-background`, `bg-white`, `text-foreground`, `text-text-email`, `border-border`, `bg-primary`, `shadow-card`), canonical Tailwind classes, `lucide-react` icons, and ≥44px tap targets.
   - Check callers across **both** `apps/admin` and `apps/superadmin` before changing any exported component prop signature.

## 3. Verification (Always Verify Downstream Apps)

1. `pnpm --filter @sagana/ui typecheck`
2. `pnpm build` (verifies Tailwind scanning + Vite CSS/font bundling in both `apps/admin` and `apps/superadmin`)
3. `pnpm lint`
