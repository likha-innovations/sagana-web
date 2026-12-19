import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  Calendar,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { paginateList } from '@sagana/shared/lib/utils'
import {
  CustomDropdown,
  ExportDropdown,
  PageHeader,
  Pagination,
  StatsGrid,
  type DropdownOption,
  type StatCardItem,
} from '@sagana/ui'
import { superadminApi } from '@/api/superadmin.api'
import {
  ArchiveAdminsDrawer,
  type BulkArchiveResult,
} from '@/components/archive-admins-drawer'
import { TypedConfirmModal } from '@/components/confirm-modals'
import { CreateAdminModal } from '@/components/create-modals'
import { AdminDetailModal } from '@/components/directory-detail-modals'
import {
  AdminsTable,
  type AdminSortField,
  type SortDirection,
} from '@/components/directory-tables'
import {
  superadminKeys,
  useAdmins,
  useBarangays,
  useDeleteAdmin,
  useUpdateAdminStatus,
} from '@/hooks/use-superadmin'
import { SUPERADMIN_DATE_RANGE_OPTIONS } from '@/lib/date-range'
import {
  clampPage,
  computeAdminSummaryCounts,
  filterAdminsForTable,
  sortAdmins,
  summarizeSettledResults,
} from '@/lib/directory-filters'
import { exportAdminsCsv, exportAdminsPdf } from '@/lib/export-reports'
import { sanitizeNoEmoji } from '@/lib/input-validation'
import { getAdminDisplayName, type AdminAccount } from '@/types/admin'

const ADMIN_STATUS_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
]

const PAGE_SIZE = 10

export function AdminsPage() {
  const queryClient = useQueryClient()
  const {
    data: admins = [],
    isLoading: isAdminsLoading,
    isError: isAdminsError,
    refetch: refetchAdmins,
  } = useAdmins()
  const { data: barangays = [], isLoading: isLoadingBarangays } = useBarangays()
  const updateStatusMutation = useUpdateAdminStatus()
  const deleteAdminMutation = useDeleteAdmin()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [barangayFilter, setBarangayFilter] = useState('all')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<AdminSortField>('createdAt')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null)
  const [suspendTarget, setSuspendTarget] = useState<AdminAccount | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isArchiveOpen, setIsArchiveOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<{
    format: 'pdf' | 'csv'
    message: string
  } | null>(null)

  const selectedAdmin = useMemo(
    () => (selectedAdminId ? admins.find((a) => a.id === selectedAdminId) ?? null : null),
    [admins, selectedAdminId]
  )

  const barangayFilterOptions = useMemo<DropdownOption[]>(() => {
    const presentMap = new Map<string, string>()
    for (const admin of admins) {
      if (!admin.barangayId) continue
      const label =
        admin.barangay?.name ||
        barangays.find((b) => b.id === admin.barangayId)?.name ||
        admin.barangayId
      presentMap.set(admin.barangayId, label)
    }
    const sorted = Array.from(presentMap.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    return [{ value: 'all', label: 'All Barangays' }, ...sorted]
  }, [admins, barangays])

  const barangayNameById = useMemo(
    () => new Map(barangays.map((b) => [b.id, b.name] as const)),
    [barangays]
  )

  const criteria = useMemo(
    () => ({
      search,
      status: statusFilter,
      barangayId: barangayFilter,
      dateRange,
    }),
    [search, statusFilter, barangayFilter, dateRange]
  )

  const summaryCounts = useMemo(
    () => computeAdminSummaryCounts(admins, criteria),
    [admins, criteria]
  )

  const filteredAdmins = useMemo(() => {
    const filtered = filterAdminsForTable(admins, criteria)
    return sortAdmins(filtered, sortField, sortDirection)
  }, [admins, criteria, sortField, sortDirection])

  const effectivePage = clampPage(page, filteredAdmins.length, PAGE_SIZE)

  const paginated = useMemo(
    () => paginateList(filteredAdmins, effectivePage, PAGE_SIZE),
    [filteredAdmins, effectivePage]
  )

  const archivedAdmins = useMemo(
    () => admins.filter((a) => a.status === 'suspended'),
    [admins]
  )

  const activeBarangays = useMemo(
    () => barangays.filter((b) => (b.status ?? 'active') === 'active'),
    [barangays]
  )

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    barangayFilter !== 'all' ||
    dateRange !== 'all'

  const summaryCards: StatCardItem[] = [
    { label: 'Total Admin Accounts', value: summaryCounts.total, icon: Users },
    { label: 'Active Accounts', value: summaryCounts.active, icon: ShieldCheck },
    { label: 'Suspended Accounts', value: summaryCounts.suspended, icon: ShieldAlert },
  ]

  const handleClearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setBarangayFilter('all')
    setDateRange('all')
    setPage(1)
  }

  const handleSortChange = (field: AdminSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection(field === 'createdAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const runExport = async (format: 'pdf' | 'csv') => {
    setExportError(null)
    setIsExporting(true)
    try {
      const [freshAdmins, freshBarangays] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: superadminKeys.admins,
          queryFn: superadminApi.listAdmins,
          staleTime: 0,
        }),
        queryClient.fetchQuery({
          queryKey: superadminKeys.barangays,
          queryFn: superadminApi.listBarangays,
          staleTime: 0,
        }),
      ])

      const freshFiltered = sortAdmins(
        filterAdminsForTable(freshAdmins, criteria),
        sortField,
        sortDirection
      )
      if (freshFiltered.length === 0) {
        toast.info('No admin accounts match the current filters to export.')
        return
      }

      const selectedBarangayLabel =
        barangayFilter === 'all'
          ? 'All Barangays'
          : freshAdmins.find((a) => a.barangayId === barangayFilter)?.barangay?.name ||
            freshBarangays.find((b) => b.id === barangayFilter)?.name ||
            barangayFilter

      if (format === 'pdf') {
        exportAdminsPdf({
          admins: freshFiltered,
          barangayLabel: selectedBarangayLabel,
          status: statusFilter,
          dateRange,
          search,
        })
        toast.success('Admin accounts PDF opened in new tab')
      } else {
        exportAdminsCsv({
          admins: freshFiltered,
          barangayLabel: selectedBarangayLabel,
          status: statusFilter,
          dateRange,
          search,
        })
        toast.success('Admin accounts exported as Spreadsheet (CSV)')
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to export admin accounts.'
      setExportError({ format, message: msg })
      toast.error(msg)
    } finally {
      setIsExporting(false)
    }
  }

  const handleQuickSuspend = async () => {
    if (!suspendTarget) return
    try {
      await updateStatusMutation.mutateAsync({
        id: suspendTarget.id,
        status: 'suspended',
      })
      toast.success(`${getAdminDisplayName(suspendTarget)} has been suspended`)
      setSuspendTarget(null)
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to suspend admin account'
      )
    }
  }

  const settleBulkArchiveAction = async (
    targets: AdminAccount[],
    run: (target: AdminAccount) => Promise<unknown>,
    labels: { pastVerb: string; nounPlural: string; failVerb: string }
  ): Promise<BulkArchiveResult> => {
    const settled = await Promise.allSettled(targets.map((a) => run(a)))
    const { failedIds, firstError } = summarizeSettledResults(
      targets,
      settled,
      `Failed to ${labels.failVerb} account`
    )

    const succeeded = targets.length - failedIds.length
    if (failedIds.length === 0) {
      toast.success(
        targets.length === 1
          ? `${getAdminDisplayName(targets[0])} ${labels.pastVerb}`
          : `${targets.length} ${labels.nounPlural} ${labels.pastVerb}`
      )
    } else if (succeeded > 0) {
      toast.warning(
        `${succeeded} of ${targets.length} ${labels.nounPlural} ${labels.pastVerb}. ${failedIds.length} failed and remain selected to retry.`
      )
    } else {
      toast.error(
        firstError || `Failed to ${labels.failVerb} ${labels.nounPlural}`
      )
    }

    return { failedIds }
  }

  const handleRestoreArchived = (targets: AdminAccount[]) =>
    settleBulkArchiveAction(
      targets,
      (a) => updateStatusMutation.mutateAsync({ id: a.id, status: 'active' }),
      { pastVerb: 'restored', nounPlural: 'admin accounts', failVerb: 'restore' }
    )

  const handleDeleteArchived = (targets: AdminAccount[]) =>
    settleBulkArchiveAction(
      targets,
      (a) => deleteAdminMutation.mutateAsync(a.id),
      {
        pastVerb: 'permanently deleted',
        nounPlural: 'admin accounts',
        failVerb: 'delete',
      }
    )

  return (
    <div className="flex flex-col gap-4 w-full">
      <PageHeader
        title="Admin Accounts"
        action={
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="flex h-10 sm:h-11 shrink-0 items-center gap-2 rounded-[14px] bg-primary px-4 sm:px-5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#627515] active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create Admin Account</span>
          </button>
        }
      />

      <StatsGrid
        cards={summaryCards}
        ariaLabel="Admin accounts summary"
        isLoading={isAdminsLoading}
      />

      <section
        aria-label="Admin Accounts Directory"
        className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden"
      >
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between w-full">
          <div className="relative flex-1 2xl:max-w-105">
            <label htmlFor="admins-directory-search" className="sr-only">
              Search by Admin ID or Admin Name
            </label>
            <input
              id="admins-directory-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(sanitizeNoEmoji(e.target.value))
                setPage(1)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setPage(1)
                  void refetchAdmins()
                }
              }}
              placeholder="Search Admin ID or Admin Name..."
              className="h-11 sm:h-13 w-full rounded-[14px] border border-border bg-white px-4 pr-11 text-xs leading-[140%] text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/30"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-text-email hover:bg-black/5 hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Search
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-text-email"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <CustomDropdown
              id="admins-status-select"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val)
                setPage(1)
              }}
              options={ADMIN_STATUS_OPTIONS}
              ariaLabel="Filter by admin status"
              className="flex-1 min-w-28 sm:w-34 sm:flex-none"
            />

            <CustomDropdown
              id="admins-barangay-select"
              value={barangayFilter}
              onChange={(val) => {
                setBarangayFilter(val)
                setPage(1)
              }}
              options={barangayFilterOptions}
              ariaLabel="Filter by barangay"
              className="flex-1 min-w-34 sm:w-40 sm:flex-none"
            />

            <CustomDropdown
              id="admins-date-select"
              value={dateRange}
              onChange={(val) => {
                setDateRange(val)
                setPage(1)
              }}
              options={SUPERADMIN_DATE_RANGE_OPTIONS}
              rightIcon={<Calendar className="h-4 w-4 text-text-email" />}
              ariaLabel="Filter by date created"
              enableCustomDateRange
              align="right"
              className="flex-1 min-w-32 sm:w-38 sm:flex-none"
            />

            <button
              type="button"
              onClick={() => setIsArchiveOpen(true)}
              className="relative flex h-11 sm:h-13 shrink-0 items-center gap-2 rounded-[14px] border border-border bg-white px-3.5 sm:px-4 text-xs font-bold text-foreground shadow-xs transition-colors hover:border-primary hover:bg-[#FAF9F5] cursor-pointer"
            >
              <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Archives</span>
              {archivedAdmins.length > 0 && (
                <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-bold text-white">
                  {archivedAdmins.length}
                </span>
              )}
            </button>

            <ExportDropdown
              isExporting={isExporting}
              onExportPdf={() => runExport('pdf')}
              onExportSheets={() => runExport('csv')}
            />
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F8C1C4] bg-[#FFEAEB] px-4 py-2.5 text-xs text-[#D92D20]"
          >
            <span>Export failed: {exportError.message}</span>
            <button
              type="button"
              onClick={() => runExport(exportError.format)}
              className="rounded-lg bg-white px-3 py-1 font-semibold text-[#D92D20] border border-[#F8C1C4] hover:bg-white/80 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mt-2">
          <AdminsTable
            admins={paginated.data}
            isLoading={isAdminsLoading}
            isError={isAdminsError}
            hasActiveFilters={hasActiveFilters}
            sortField={sortField}
            sortDirection={sortDirection}
            onSortChange={handleSortChange}
            onRetry={() => void refetchAdmins()}
            onClearFilters={handleClearFilters}
            onRowClick={(admin) => setSelectedAdminId(admin.id)}
            onSuspendClick={setSuspendTarget}
          />
        </div>

        <Pagination
          currentPage={paginated.page}
          totalPages={paginated.totalPages}
          totalItems={paginated.total}
          currentCount={paginated.data.length}
          pageSize={PAGE_SIZE}
          ariaLabel="Admin accounts table pagination"
          onPageChange={setPage}
        />
      </section>

      <AdminDetailModal
        isOpen={Boolean(selectedAdmin)}
        admin={selectedAdmin}
        barangayName={
          selectedAdmin?.barangay?.name ||
          (selectedAdmin?.barangayId
            ? barangayNameById.get(selectedAdmin.barangayId)
            : undefined)
        }
        onClose={() => setSelectedAdminId(null)}
      />

      <TypedConfirmModal
        isOpen={Boolean(suspendTarget)}
        title="Suspend Admin Account?"
        message={
          suspendTarget ? (
            <>
              Suspending{' '}
              <span className="font-semibold text-foreground">
                {getAdminDisplayName(suspendTarget)}
              </span>{' '}
              will move their account to Archives and restrict dashboard access.
            </>
          ) : null
        }
        keyword="suspend"
        confirmLabel="Yes, suspend"
        processingLabel="Suspending..."
        tone="danger"
        onConfirm={handleQuickSuspend}
        onCancel={() => setSuspendTarget(null)}
      />

      <CreateAdminModal
        isOpen={isCreateOpen}
        barangays={activeBarangays}
        isLoadingBarangays={isLoadingBarangays}
        onClose={() => setIsCreateOpen(false)}
      />

      <ArchiveAdminsDrawer
        isOpen={isArchiveOpen}
        archivedAdmins={archivedAdmins}
        isLoading={isAdminsLoading}
        onClose={() => setIsArchiveOpen(false)}
        onRestore={handleRestoreArchived}
        onDelete={handleDeleteArchived}
      />
    </div>
  )
}
