import { Building2, ShieldCheck, Users } from 'lucide-react'
import { PageHeader, StatsGrid, type StatCardItem } from '@sagana/ui'

const placeholderCards: StatCardItem[] = [
  { label: 'Barangays', value: 'Pending API', icon: Building2 },
  { label: 'Admin Accounts', value: 'Pending API', icon: ShieldCheck },
  { label: 'Total Users', value: 'Pending API', icon: Users },
]

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Superadmin Overview" />
      <StatsGrid cards={placeholderCards} ariaLabel="Superadmin overview metrics" />
      <section className="rounded-[20px] border border-border bg-white p-6 shadow-card">
        <h2 className="text-base font-semibold text-foreground">Workspace Ready</h2>
        <p className="mt-1 text-sm text-text-email">
          Superadmin shell wired to @sagana/ui and @sagana/shared. Connect superadmin endpoints to populate live platform metrics.
        </p>
      </section>
    </div>
  )
}
