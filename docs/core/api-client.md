# Typed API Client

Overview of the shared native HTTP networking layer in `packages/shared/src/api/client.ts` (`@sagana/shared/api/client`).

## Philosophy: Zero Axios

Network requests use native `fetch` wrapped in a typed utility shared across all workspace apps:

```typescript
export async function apiFetch<T>(
  endpoint: string,
  options?: FetchOptions
): Promise<T>
```

## Features

1. **Automatic Envelope Unwrapping**:
   Backend responses formatted as `{ success: true, data: T }` are unwrapped directly to `T`.

2. **Standardized Error Handling**:
   Non-2xx HTTP responses throw typed `ApiError` instances containing the HTTP `statusCode` and normalized `message`.

3. **Clerk JWT Injection & 401 Retry**:
   `AuthProvider` registers `setAuthTokenGetter(getToken)` during startup, attaching `Bearer <token>` to outbound requests and retrying once with `{ skipCache: true }` on `401`.

## Usage Example

```typescript
import { api, apiFetch } from '@sagana/shared/api/client'
import type { User } from '@sagana/shared/types/auth'

const profile = await api.get<User>('/me')
```
