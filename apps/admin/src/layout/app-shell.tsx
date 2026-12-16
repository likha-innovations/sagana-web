import { useEffect, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { ChevronUp, Cpu, Layers, LayoutDashboard, Menu, ScrollText, Users, X } from 'lucide-react'
import saganaLogo from '@sagana/ui/assets/sagana-logo.png'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { getInitials } from '@sagana/shared/lib/utils'

import { AccountSettingsModal } from '@/components/settings/settings-modal'
import { ChangePasswordModal } from '@/components/auth/change-password-modal'

const navLinks = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/operator-accounts', label: 'Operator Accounts', icon: Users },
  { to: '/admin/machines', label: 'Machines', icon: Cpu },
  { to: '/admin/compost-batches', label: 'Compost Batches', icon: Layers },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
]

function getNavLinkClasses(isActive: boolean) {
  return [
    'flex h-14 items-center gap-3 rounded-2xl px-3 text-xs leading-none text-foreground transition-all',
    isActive
      ? 'bg-[#FDFCF7] font-bold shadow-[0_6px_20px_rgba(65,65,65,0.08)]'
      : 'font-medium hover:bg-[#FDFCF7]/60',
  ].join(' ')
}

function LockedDashboardPreview() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-lg bg-muted/60" />
        <div className="h-4 w-72 rounded-md bg-muted/40" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-3xl border border-border bg-card p-5 shadow-card space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-muted/60" />
            <div className="h-8 w-16 rounded-lg bg-muted/50" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
          <div className="h-4 w-36 rounded bg-muted/60" />
          <div className="h-52 rounded-2xl bg-muted/35" />
        </div>
        <div className="h-72 rounded-3xl border border-border bg-card p-6 shadow-card space-y-4">
          <div className="h-4 w-40 rounded bg-muted/60" />
          <div className="h-52 rounded-2xl bg-muted/35" />
        </div>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, role, isPendingPasswordChange } = useAuthContext()
  const location = useLocation()
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)

  const closeSidebar = () => {
    setMobileSidebarOpen(false)
  }

  useEffect(() => {
    if (!mobileSidebarOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSidebar()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mobileSidebarOpen])

  const currentPath = location.pathname
  const userInitials = getInitials(user?.fullName)
  const displayName = user?.fullName || 'Administrator'

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-7 py-8">
      <div>
        <Link to="/admin" onClick={closeSidebar} className="block">
          <img src={saganaLogo} alt="Sagana" className="h-8 w-auto" />
        </Link>

        <div className="mt-6 h-px w-full bg-border" />

        <nav className="mt-6 flex flex-col gap-2.5">
          {navLinks.map((link) => {
            const Icon = link.icon
            const isActive = link.end ? currentPath === link.to : currentPath.startsWith(link.to)

            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={closeSidebar}
                className={getNavLinkClasses(isActive)}
              >
                <span
                  className={`flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-[10px] ${isActive ? 'bg-primary text-primary-foreground' : ''
                    }`}
                >
                  <Icon className="h-4.5 w-4.5" strokeWidth={2} />
                </span>
                {link.label}
              </Link>
            )
          })}
        </nav>
      </div>

      <div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!isPendingPasswordChange) setSettingsModalOpen(true)
          }}
          onKeyDown={(e) => {
            if (!isPendingPasswordChange && (e.key === 'Enter' || e.key === ' ')) {
              setSettingsModalOpen(true)
            }
          }}
          className="flex items-center gap-3 rounded-[20px] bg-[#FDFCF7] p-3 shadow-[0_8px_24px_rgba(65,65,65,0.08)] cursor-pointer border border-transparent transition-all select-none hover:bg-[#FAF9F0] hover:border-border"
          title="Account settings"
          aria-label="Open account settings"
        >
          <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-[#C9E752] to-positive text-xs font-bold text-white">
            {userInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold leading-[1.3] text-foreground">{displayName}</p>
            <p className="text-xs capitalize leading-[1.4] text-brand-700">{role}</p>
          </div>
          <ChevronUp className="h-4 w-4 text-text-email" />
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden max-w-[100vw]">
      <div
        inert={isPendingPasswordChange}
        className={isPendingPasswordChange ? 'pointer-events-none select-none' : undefined}
      >
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-background lg:flex">
          {sidebarContent}
        </aside>

        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!isPendingPasswordChange) setMobileSidebarOpen(true)
              }}
              className="inline-flex items-center justify-center h-11 w-11 min-h-11 min-w-11 rounded-lg transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              aria-label="Open sidebar navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img src={saganaLogo} alt="Sagana" className="h-6 w-auto" />
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isPendingPasswordChange) setSettingsModalOpen(true)
            }}
            className="flex h-11 w-11 items-center justify-center cursor-pointer"
            title="Account settings"
            aria-label="Open account settings"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-linear-to-b from-[#C9E752] to-positive text-xs font-bold text-white">
              {userInitials}
            </div>
          </div>
        </header>

        {mobileSidebarOpen && !isPendingPasswordChange && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40 transition-opacity"
              onClick={closeSidebar}
              aria-hidden="true"
            />

            <div className="relative z-50 h-full w-72 max-w-[80vw] bg-background shadow-2xl">
              <div className="absolute right-2 top-2">
                <button
                  type="button"
                  onClick={closeSidebar}
                  className="inline-flex items-center justify-center h-11 w-11 min-h-11 min-w-11 rounded-lg transition-colors text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
                  aria-label="Close sidebar navigation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {sidebarContent}
            </div>
          </div>
        )}

        <div className="flex min-h-screen flex-col lg:pl-64 overflow-x-hidden max-w-[100vw]">
          <main className="flex-1 flex flex-col w-full min-w-0 px-4 pt-5 pb-6 sm:px-6 lg:pl-3 lg:pr-9 lg:pt-5 lg:pb-6" style={{ overflowX: 'clip' }}>
            {isPendingPasswordChange ? (
              <LockedDashboardPreview />
            ) : (
              <div key={currentPath} className="flex-1 flex flex-col min-w-0 animate-in fade-in duration-200">
                {children}
                <Outlet />
              </div>
            )}
          </main>
        </div>

        <AccountSettingsModal
          isOpen={settingsModalOpen && !isPendingPasswordChange}
          onClose={() => setSettingsModalOpen(false)}
        />
      </div>

      <ChangePasswordModal isOpen={isPendingPasswordChange} />
    </div>
  )
}
