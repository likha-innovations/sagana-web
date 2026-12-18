import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { ShieldAlert, LogOut } from 'lucide-react'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { ErrorBoundary } from '@sagana/ui'
import { SuperadminShell } from '@/layout/superadmin-shell'
import { DashboardPage } from '@/routes/dashboard'
import { BarangaysPage } from '@/routes/barangays'
import { AdminsPage } from '@/routes/admins'
import { MachinesPage } from '@/routes/machines'
import { AuditLogsPage } from '@/routes/audit-logs'
import { SignInPage } from '@/routes/sign-in'

function AuthGuard() {
  const navigate = useNavigate()
  const { isLoaded, isSignedIn, role, user, signOut } = useAuthContext()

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

  if (role !== 'superadmin') {
    const handleSwitchAccount = async () => {
      await signOut({ skipRedirect: true })
      navigate('/sign-in', { replace: true })
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-[24px] border border-border bg-[#FDFCF7] p-7 text-center shadow-card space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFEAEB] text-[#D92D20]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-foreground">
              Superadmin Access Required
            </h1>
            <p className="text-xs leading-relaxed text-text-email">
              You are currently signed in{user?.email ? ` as ${user.email}` : ''} with the{' '}
              <span className="font-semibold text-foreground">{role}</span> role.
              Sign in with a superadmin account to access this console.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSwitchAccount()}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-[#627515] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out & Switch Account
          </button>
        </div>
      </div>
    )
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
        <Route
          path="/superadmin/barangays"
          element={
            <ErrorBoundary>
              <BarangaysPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/superadmin/admins"
          element={
            <ErrorBoundary>
              <AdminsPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/superadmin/machines"
          element={
            <ErrorBoundary>
              <MachinesPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/superadmin/audit-logs"
          element={
            <ErrorBoundary>
              <AuditLogsPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <ErrorBoundary>
              <AuditLogsPage />
            </ErrorBoundary>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/superadmin" replace />} />
      <Route path="*" element={<Navigate to="/superadmin" replace />} />
    </Routes>
  )
}

export default App
