# Authentication & Roles

Both Sagana Web apps share `@sagana/shared/context/auth` (`AuthProvider` + `useAuthContext`), combining Clerk Core with `GET /me` PostgreSQL role verification.

## Architecture & Data Flow

1. **Clerk Core Authentication**:
   - Manages user sessions, credentials, and JWT tokens.
   - Initialized via `ClerkProvider` in each app's `src/providers.tsx` (`apps/admin` and `apps/superadmin`).

2. **Backend Profile Resolution (`GET /me`)**:
   - Once Clerk indicates an authenticated user, `AuthProvider` calls `userApi.getProfile()` (`GET /me`).
   - Fetches the canonical role and database record from PostgreSQL (auto-syncing brand-new Clerk users from `publicMetadata` on first login).

3. **App-Scoped Role Enforcement (`allowedRoles`)**:
   - `apps/admin/src/providers.tsx` mounts `<AuthProvider allowedRoles={['admin']}>`.
   - `apps/superadmin/src/providers.tsx` mounts `<AuthProvider allowedRoles={['superadmin']}>`.
   - Any sign-in whose resolved role is not in `allowedRoles` is signed out immediately.

## Supported Roles

| Role | Target Client | Capabilities |
|---|---|---|
| `superadmin` | `apps/superadmin` (`http://localhost:5174`) | Platform-wide oversight and barangay admin management |
| `admin` | `apps/admin` (`http://localhost:5173`) | Barangay-scoped monitoring, telemetry streams, and operator management |
| `operator` | `sagana-mobile` | Mobile telemetry logging, field sensor checks, and daily tasks |

## Token Injection

The shared API client queries active Clerk JWT tokens before dispatching HTTP requests:

```typescript
// packages/shared/src/lib/auth-token.ts
setAuthTokenGetter(getToken)

// packages/shared/src/api/client.ts
const token = await getAuthToken()
if (token) {
  requestHeaders['Authorization'] = `Bearer ${token}`
}
```

## Loading State Management

To avoid UI flickering on page reload, `isLoaded` in `AuthContext` resolves to `true` only once Clerk, `useSignIn`, and the backend `/me` profile fetch have completed.
