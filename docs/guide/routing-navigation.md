# Routing & Navigation

Routing in both Sagana Web apps is powered by React Router v8 with role-isolated `AuthProvider` and `AuthGuard` protection.

## Route Maps

### Admin (`apps/admin` — `http://localhost:5173`)

| Path | Component | Access Level | Description |
|---|---|---|---|
| `/sign-in/*` | `SignInPage` | Public | Clerk sign-in form |
| `/forgot-password` | `ForgotPasswordPage` | Public | Email OTP password reset flow |
| `/admin` | `DashboardPage` | Protected (`admin`) | Executive KPIs and active batch overview |
| `/admin/operator-accounts` | `OperatorsPage` | Protected (`admin`) | Barangay operator directory & barangay code |
| `/admin/operator-accounts/:id` | `OperatorDetailPage` | Protected (`admin`) | Operator profile and batch history |
| `/admin/machines` | `MachinesPage` | Protected (`admin`) | Machine inventory and live sensor telemetry |
| `/admin/compost-batches` | `CompostBatchesPage` | Protected (`admin`) | Compost batch lifecycle and exports |
| `/`, `*` | `Navigate` | Public | Redirects to `/sign-in` |

### Superadmin (`apps/superadmin` — `http://localhost:5174`)

| Path | Component | Access Level | Description |
|---|---|---|---|
| `/sign-in/*` | `SignInPage` | Public | Superadmin Clerk sign-in form |
| `/superadmin` | `DashboardPage` | Protected (`superadmin`) | Platform superadmin overview shell |
| `/`, `*` | `Navigate` | Public | Redirects to `/sign-in` |

## Shell Layout

Both `apps/admin/src/layout/app-shell.tsx` and `apps/superadmin/src/layout/superadmin-shell.tsx` share the same responsive structure:

1. **Desktop (`lg:` and above)**: Fixed left sidebar (`fixed inset-y-0 left-0 w-64`) with `lg:pl-64` main content offset.
2. **Mobile (`< lg`)**: Sticky top bar with hamburger trigger and slide-over navigation drawer (`Escape` + backdrop close).

## Auth Guard Behavior

`AuthGuard` in each app's `src/App.tsx` checks `useAuthContext()`:
- While Clerk and `/me` are resolving (`!isLoaded`), a centered loading spinner prevents flash of unauthenticated UI.
- Unauthenticated users are redirected to `/sign-in`.
- In `apps/admin`, `isPendingPasswordChange` locks navigation onto `/admin` until the required initial password change completes.
