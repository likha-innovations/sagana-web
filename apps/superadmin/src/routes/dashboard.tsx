import { useMemo, useState } from 'react'
import { Building2, Clock, ShieldCheck } from 'lucide-react'
import { paginateList } from '@sagana/shared/lib/utils'
import { PageHeader, Pagination, StatsGrid, type StatCardItem } from '@sagana/ui'
import {
  AdminDetailModal,
  BarangayDetailModal,
} from '@/components/directory-detail-modals'
import {
  AdminsTable,
  BarangaysTable,
  type AdminSortField,
  type BarangaySortField,
  type SortDirection,
} from '@/components/directory-tables'
import { useAdmins, useBarangays } from '@/hooks/use-superadmin'
import { clampPage, sortAdmins, sortBarangays } from '@/lib/directory-filters'

type DirectoryTab = 'admins' | 'barangays'

const PAGE_SIZE = 10

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<DirectoryTab>('admins')
  const [adminPage, setAdminPage] = useState(1)
  const [barangayPage, setBarangayPage] = useState(1)
  const [adminSort, setAdminSort] = useState<{
    field: AdminSortField
    dir: SortDirection
  }>({ field: 'createdAt', dir: 'desc' })
  const [barangaySort, setBarangaySort] = useState<{
    field: BarangaySortField
    dir: SortDirection
  }>({ field: 'name', dir: 'asc' })

  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null)
  const [selectedBarangayId, setSelectedBarangayId] = useState<string | null>(null)

  const {
    data: admins = [],
    isLoading: isAdminsLoading,
    isError: isAdminsError,
    refetch: refetchAdmins,
  } = useAdmins()
  const {
    data: barangays = [],
    isLoading: isBarangaysLoading,
    isError: isBarangaysError,
    refetch: refetchBarangays,
  } = useBarangays()

  const selectedAdmin = useMemo(
    () => (selectedAdminId ? admins.find((a) => a.id === selectedAdminId) ?? null : null),
    [admins, selectedAdminId]
  )
  const selectedBarangay = useMemo(
    () =>
      selectedBarangayId
        ? barangays.find((b) => b.id === selectedBarangayId) ?? null
        : null,
    [barangays, selectedBarangayId]
  )

  const activeAdmins = useMemo(
    () => admins.filter((a) => a.status !== 'suspended'),
    [admins]
  )
  const pendingCount = useMemo(
    () => admins.filter((admin) => admin.status === 'pending').length,
    [admins]
  )

  const sortedAdmins = useMemo(
    () => sortAdmins(activeAdmins, adminSort.field, adminSort.dir),
    [activeAdmins, adminSort]
  )
  const effectiveAdminPage = clampPage(adminPage, sortedAdmins.length, PAGE_SIZE)
  const paginatedAdmins = useMemo(
    () => paginateList(sortedAdmins, effectiveAdminPage, PAGE_SIZE),
    [sortedAdmins, effectiveAdminPage]
  )

  const sortedBarangays = useMemo(
    () => sortBarangays(barangays, barangaySort.field, barangaySort.dir),
    [barangays, barangaySort]
  )
  const effectiveBarangayPage = clampPage(
    barangayPage,
    sortedBarangays.length,
    PAGE_SIZE
  )
  const paginatedBarangays = useMemo(
    () => paginateList(sortedBarangays, effectiveBarangayPage, PAGE_SIZE),
    [sortedBarangays, effectiveBarangayPage]
  )

  const overviewCards: StatCardItem[] = [
    { label: 'Barangays', value: barangays.length, icon: Building2 },
    { label: 'Admin Accounts', value: activeAdmins.length, icon: ShieldCheck },
    { label: 'Pending Activation', value: pendingCount, icon: Clock },
  ]

  return (
    <div className="flex flex-col gap-4 w-full">
      <PageHeader title="Superadmin Overview" />

      <StatsGrid
        cards={overviewCards}
        ariaLabel="Superadmin overview metrics"
        isLoading={isAdminsLoading || isBarangaysLoading}
      />

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setActiveTab('admins')}
          className={`h-10 rounded-[14px] px-4 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'admins'
              ? 'bg-brand-100 text-brand-700'
              : 'bg-white text-text-email hover:text-foreground shadow-card'
          }`}
        >
          Admin Accounts ({activeAdmins.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('barangays')}
          className={`h-10 rounded-[14px] px-4 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'barangays'
              ? 'bg-brand-100 text-brand-700'
              : 'bg-white text-text-email hover:text-foreground shadow-card'
          }`}
        >
          Barangays ({barangays.length})
        </button>
      </div>

      {activeTab === 'admins' ? (
        <section
          aria-label="Admin accounts preview"
          className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden"
        >
          <AdminsTable
            admins={paginatedAdmins.data}
            isLoading={isAdminsLoading}
            isError={isAdminsError}
            hasActiveFilters={false}
            sortField={adminSort.field}
            sortDirection={adminSort.dir}
            onSortChange={(field) => {
              setAdminSort((prev) => ({
                field,
                dir:
                  prev.field === field
                    ? prev.dir === 'asc'
                      ? 'desc'
                      : 'asc'
                    : field === 'createdAt'
                      ? 'desc'
                      : 'asc',
              }))
              setAdminPage(1)
            }}
            onRetry={() => void refetchAdmins()}
            onClearFilters={() => {}}
            onRowClick={(admin) => setSelectedAdminId(admin.id)}
          />
          <Pagination
            currentPage={paginatedAdmins.page}
            totalPages={paginatedAdmins.totalPages}
            totalItems={paginatedAdmins.total}
            currentCount={paginatedAdmins.data.length}
            pageSize={PAGE_SIZE}
            ariaLabel="Overview admins pagination"
            onPageChange={setAdminPage}
          />
        </section>
      ) : (
        <section
          aria-label="Barangays preview"
          className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden"
        >
          <BarangaysTable
            barangays={paginatedBarangays.data}
            isLoading={isBarangaysLoading}
            isError={isBarangaysError}
            hasActiveFilters={false}
            sortField={barangaySort.field}
            sortDirection={barangaySort.dir}
            onSortChange={(field) => {
              setBarangaySort((prev) => ({
                field,
                dir:
                  prev.field === field
                    ? prev.dir === 'asc'
                      ? 'desc'
                      : 'asc'
                    : field === 'createdAt'
                      ? 'desc'
                      : 'asc',
              }))
              setBarangayPage(1)
            }}
            onRetry={() => void refetchBarangays()}
            onClearFilters={() => {}}
            onRowClick={(barangay) => setSelectedBarangayId(barangay.id)}
          />
          <Pagination
            currentPage={paginatedBarangays.page}
            totalPages={paginatedBarangays.totalPages}
            totalItems={paginatedBarangays.total}
            currentCount={paginatedBarangays.data.length}
            pageSize={PAGE_SIZE}
            ariaLabel="Overview barangays pagination"
            onPageChange={setBarangayPage}
          />
        </section>
      )}

      <AdminDetailModal
        isOpen={Boolean(selectedAdmin)}
        admin={selectedAdmin}
        barangayName={
          selectedAdmin?.barangay?.name ||
          barangays.find((b) => b.id === selectedAdmin?.barangayId)?.name
        }
        onClose={() => setSelectedAdminId(null)}
      />

      <BarangayDetailModal
        isOpen={Boolean(selectedBarangay)}
        barangay={selectedBarangay}
        admins={admins}
        onClose={() => setSelectedBarangayId(null)}
      />
    </div>
  )
}
