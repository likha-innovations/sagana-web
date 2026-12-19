import { useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import {
  Building2,
  ChevronUp,
  Cpu,
  LayoutDashboard,
  Menu,
  ScrollText,
  UserPlus,
  X,
} from 'lucide-react'
import saganaLogo from '@sagana/ui/assets/sagana-logo.png'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { getInitials } from '@sagana/shared/lib/utils'
import { SuperadminAccountModal } from '@/components/superadmin-account-modal'

const navLinks = [
  { to: '/superadmin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/superadmin/admins', label: 'Admin Accounts', icon: UserPlus },
  { to: '/superadmin/barangays', label: 'Barangays', icon: Building2 },
  { to: '/superadmin/machines', label: 'Machines', icon: Cpu },
  { to: '/superadmin/audit-logs', label: 'Audit Logs', icon: ScrollText },
]

function getNavLinkClasses(isActive: boolean) {
  return [
    'flex h-14 items-center gap-3 rounded-2xl px-3 text-xs leading-none text-foreground transition-all',
    isActive
      ? 'bg-[#FDFCF7] font-bold shadow-[0_6px_20px_rgba(65,65,65,0.08)]'
      : 'font-medium hover:bg-[#FDFCF7]/60',
  ].join(' ')
}

export function SuperadminShell({ children }: { children?: ReactNode }) {
  const { user } = useAuthContext()
  const location = useLocation()
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [accountModalOpen, setAccountModalOpen] = useState(false)

  const closeSidebar = () => setMobileSidebarOpen(false)
  const currentPath = location.pathname

  const displayName =
    [user?.firstName, user?.lastName]
      .map((p) => p?.trim())
      .filter(Boolean)
      .join(' ') ||
    user?.fullName ||
    'Superadmin'
  const userInitials = getInitials(displayName, 'SA')

  const openAccountModal = () => {
    closeSidebar()
    setAccountModalOpen(true)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-7 py-8">
      <div>
        <Link to="/superadmin" onClick={closeSidebar} className="block">
          <img src={saganaLogo} alt="Sagana" className="h-8 w-auto" />
        </Link>

        <div className="mt-6 h-px w-full bg-border" />

        <nav className="mt-6 flex flex-col gap-2.5">
          {navLinks.map((link) => {
            const Icon = link.icon
            const isActive = link.end
              ? currentPath === link.to
              : currentPath.startsWith(link.to)
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={closeSidebar}
                className={getNavLinkClasses(isActive)}
              >
                <span
                  className={`flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-[10px] ${
                    isActive ? 'bg-primary text-primary-foreground' : ''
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
          onClick={openAccountModal}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              openAccountModal()
            }
          }}
          title="Superadmin account settings"
          aria-label="Open superadmin account management"
          className="flex items-center gap-3 rounded-[20px] bg-[#FDFCF7] p-3 shadow-[0_8px_24px_rgba(65,65,65,0.08)] cursor-pointer border border-transparent transition-all select-none hover:bg-[#FAF9F0] hover:border-border"
        >
          <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-[#C9E752] to-positive text-xs font-bold text-white">
            {userInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold leading-[1.3] text-foreground">
              {displayName}
            </p>
            <p className="truncate text-[11px] leading-[1.4] text-text-email">
              {user?.email || 'Superadmin'}
            </p>
          </div>
          <ChevronUp className="h-4 w-4 shrink-0 text-text-email" />
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden max-w-[100vw]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-background lg:flex">
        {sidebarContent}
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-lg transition-colors hover:bg-accent cursor-pointer"
            aria-label="Open sidebar navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <img src={saganaLogo} alt="Sagana" className="h-6 w-auto" />
        </div>

        <button
          type="button"
          onClick={openAccountModal}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-b from-[#C9E752] to-positive text-xs font-bold text-white cursor-pointer"
          aria-label="Open superadmin account management"
        >
          {userInitials}
        </button>
      </header>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={closeSidebar}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full w-72 max-w-[80vw] bg-background shadow-2xl">
            <button
              type="button"
              onClick={closeSidebar}
              className="absolute right-2 top-2 inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent cursor-pointer"
              aria-label="Close sidebar navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64 overflow-x-hidden max-w-[100vw]">
        <main className="flex-1 flex flex-col w-full min-w-0 px-4 pt-5 pb-6 sm:px-6 lg:pl-3 lg:pr-9 lg:pt-5 lg:pb-6">
          <div key={currentPath} className="flex-1 flex flex-col min-w-0">
            {children}
            <Outlet />
          </div>
        </main>
      </div>

      <SuperadminAccountModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </div>
  )
}
