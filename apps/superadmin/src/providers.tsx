import { type ReactNode } from 'react'
import { ClerkProvider } from '@clerk/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import { AuthProvider } from '@sagana/shared/context/auth'
import { SocketProvider } from '@sagana/shared/context/socket'
import { logger } from '@sagana/shared/lib/logger'
import { ApiError } from '@sagana/shared/types/api'
import { superadminKeys } from '@/hooks/use-superadmin'

const SUPERADMIN_SOCKET_INVALIDATE_KEYS = [superadminKeys.all]

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)) {
          return false
        }
        return failureCount < 1
      },
      refetchOnWindowFocus: false,
    },
  },
})

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  if (!CLERK_PUBLISHABLE_KEY) {
    logger.warn('VITE_CLERK_PUBLISHABLE_KEY is not defined in environment')
    return (
      <div className="flex h-screen items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-destructive">
          <h2 className="text-lg font-bold">Missing Clerk Publishable Key</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please add{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
              VITE_CLERK_PUBLISHABLE_KEY
            </code>{' '}
            to your{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
              .env
            </code>{' '}
            file.
          </p>
        </div>
      </div>
    )
  }

  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider allowedRoles={['superadmin']}>
          <SocketProvider invalidateKeys={SUPERADMIN_SOCKET_INVALIDATE_KEYS}>
            <BrowserRouter>
              {children}
              <Toaster position="top-right" richColors />
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ClerkProvider>
  )
}
