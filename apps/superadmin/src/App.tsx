import { Navigate, Route, Routes } from 'react-router'
import { useAuthContext } from '@sagana/shared/context/auth'
import { ErrorBoundary } from '@sagana/ui'
import { SuperadminShell } from '@/layout/superadmin-shell'
import { DashboardPage } from '@/routes/dashboard'
import { SignInPage } from '@/routes/sign-in'

function AuthGuard() {
  const { isLoaded, isSignedIn } = useAuthContext()

  if (!isLoaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!isSignedIn) {
    return <Navigate to="/sign-in" replace />
  }

  return (
    <ErrorBoundary>
      <SuperadminShell />
    </ErrorBoundary>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/sign-in/*" element={<SignInPage />} />

      <Route element={<AuthGuard />}>
        <Route
          path="/superadmin"
          element={
            <ErrorBoundary>
              <DashboardPage />
            </ErrorBoundary>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/sign-in" replace />} />
      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  )
}

export default App
