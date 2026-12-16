import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { AppShell } from '@/layout/app-shell'
import { CompostBatchesPage } from '@/components/compost-batches/compost-batches-page'
import { DashboardPage } from '@/components/dashboard/dashboard-page'
import { MachinesPage } from '@/components/machines/machines-page'
import { OperatorsPage } from '@/components/operator-accounts/operators-page'
import { AuditLogsPage } from '@/components/audit-logs/audit-logs-page'
import { SignInPage } from '@/routes/auth/sign-in'
import { ForgotPasswordPage } from '@/routes/auth/forgot-password'
import { OperatorDetailPage } from '@/components/operator-accounts/operator-detail-page'
import { ErrorBoundary } from '@sagana/ui'

const adminRoutes = [
  { path: '/admin', element: <DashboardPage /> },
  { path: '/admin/operator-accounts', element: <OperatorsPage /> },
  { path: '/admin/operator-accounts/:id', element: <OperatorDetailPage /> },
  { path: '/admin/operators', element: <Navigate to="/admin/operator-accounts" replace /> },
  { path: '/admin/machines', element: <MachinesPage /> },
  { path: '/admin/compost-batches', element: <CompostBatchesPage /> },
  { path: '/admin/audit-logs', element: <AuditLogsPage /> },
]

const publicRoutes = [
  { path: '/sign-in/*', element: <SignInPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/sign-in/forgot-password', element: <ForgotPasswordPage /> },
]

const fallbackRoutes = [
  { path: '/', element: <Navigate to="/sign-in" replace /> },
  { path: '*', element: <Navigate to="/sign-in" replace /> },
]

function AuthGuard() {
  const { isLoaded, isSignedIn, isPendingPasswordChange } = useAuthContext()
  const location = useLocation()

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

  if (isPendingPasswordChange && location.pathname !== '/admin') {
    return <Navigate to="/admin" replace />
  }

  return (
    <ErrorBoundary>
      <AppShell>{null}</AppShell>
    </ErrorBoundary>
  )
}

export function App() {
  return (
    <Routes>
      {publicRoutes.map(({ path, element }) => (
        <Route key={path} path={path} element={element} />
      ))}

      <Route element={<AuthGuard />}>
        {adminRoutes.map(({ path, element }) => (
          <Route
            key={path}
            path={path}
            element={<ErrorBoundary>{element}</ErrorBoundary>}
          />
        ))}
      </Route>

      {fallbackRoutes.map(({ path, element }) => (
        <Route key={path} path={path} element={element} />
      ))}
    </Routes>
  )
}

export default App
