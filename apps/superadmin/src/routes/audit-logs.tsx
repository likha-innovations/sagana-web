import { useMemo, useState } from 'react'
import {
  Calendar,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { fetchAllAuditLogs } from '@sagana/shared/api/audit-log'
import type { AuditLog, AuditTargetLookup } from '@sagana/shared/types/audit-log'
import {
  CustomDropdown,
  ExportDropdown,
  PageHeader,
  Pagination,
  StatsGrid,
  type DropdownOption,
  type StatCardItem,
} from '@sagana/ui'
import { SuperadminAuditLogDetailModal } from '@/components/audit-log-detail-modal'
import { SuperadminAuditLogsTable } from '@/components/audit-logs-table'
import {
  useAdmins,
  useBarangays,
  useMachines,
  useSuperadminAuditLogs,
  useSuperadminAuditLogStats,
} from '@/hooks/use-superadmin'
import {
  resolveSuperadminDateRange,
  SUPERADMIN_DATE_RANGE_OPTIONS,
} from '@/lib/date-range'
import {
  exportAuditLogsCsv,
  exportAuditLogsPdf,
} from '@/lib/export-reports'
import { sanitizeNoEmoji } from '@/lib/input-validation'
import { getAdminDisplayName } from '@/types/admin'

const ACTOR_ROLE_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Roles' },
  { value: 'superadmin', label: 'Superadmin' },
  { value: 'admin', label: 'Admin' },
  { value: 'operator', label: 'Operator' },
]

const ENTITY_TYPE_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Entities' },
  { value: 'user', label: 'Users / Admins' },
  { value: 'barangay', label: 'Barangays' },
  { value: 'machine', label: 'Machines' },
  { value: 'batch', label: 'Compost Batches' },
  { value: 'feedstock', label: 'Feedstocks' },
]

const ACTION_OPTIONS: ReadonlyArray<DropdownOption & { entityType?: string }> = [
  { value: 'all', label: 'All Actions' },
  { value: 'admin.create', label: 'Admin created', entityType: 'user' },
  { value: 'admin.update', label: 'Admin updated', entityType: 'user' },
  { value: 'admin.status_update', label: 'Admin status updated', entityType: 'user' },
  { value: 'admin.reset_password', label: 'Admin password reset', entityType: 'user' },
  { value: 'admin.delete', label: 'Admin deleted', entityType: 'user' },
  { value: 'admin.change_password', label: 'Password changed', entityType: 'user' },
  { value: 'operator.status_update', label: 'Operator status updated', entityType: 'user' },
  { value: 'operator.delete', label: 'Operator deleted', entityType: 'user' },
  { value: 'barangay.create', label: 'Barangay created', entityType: 'barangay' },
  { value: 'barangay.update', label: 'Barangay updated', entityType: 'barangay' },
  { value: 'barangay.delete', label: 'Barangay deleted', entityType: 'barangay' },
  { value: 'barangay.code_rotate', label: 'Invite code rotated', entityType: 'barangay' },
  { value: 'operator.barangay_assign', label: 'Joined barangay', entityType: 'barangay' },
  { value: 'machine.register', label: 'Machine registered', entityType: 'machine' },
  { value: 'machine.update', label: 'Machine updated', entityType: 'machine' },
  { value: 'machine.remove', label: 'Machine removed', entityType: 'machine' },
  { value: 'machine.command', label: 'Machine command', entityType: 'machine' },
  { value: 'batch.create', label: 'Batch created', entityType: 'batch' },
  { value: 'batch.finish', label: 'Batch completed', entityType: 'batch' },
]

const PAGE_SIZE = 8

export function AuditLogsPage() {
  const [search, setSearch] = useState('')
  const [barangayFilter, setBarangayFilter] = useState('all')
  const [actorRoleFilter, setActorRoleFilter] = useState('all')
  const [entityTypeFilter, setEntityTypeFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<{
    format: 'pdf' | 'csv'
    message: string
  } | null>(null)

  const { data: barangays = [] } = useBarangays()
  const { data: admins = [] } = useAdmins()
  const { data: machines = [] } = useMachines()
  const { data: statsData, isLoading: isStatsLoading } = useSuperadminAuditLogStats()

  const barangayOptions = useMemo<DropdownOption[]>(() => {
    const items = barangays.map((b) => ({ value: b.id, label: b.name }))
    return [
      { value: 'all', label: 'All Barangays' },
      { value: 'global', label: 'Global / System' },
      ...items,
    ]
  }, [barangays])

  const filteredActionOptions = useMemo<DropdownOption[]>(() => {
    if (entityTypeFilter === 'all') return [...ACTION_OPTIONS]
    return ACTION_OPTIONS.filter(
      (opt) => opt.value === 'all' || opt.entityType === entityTypeFilter
    )
  }, [entityTypeFilter])

  const effectiveAction = useMemo(
    () =>
      filteredActionOptions.some((opt) => opt.value === actionFilter)
        ? actionFilter
        : 'all',
    [filteredActionOptions, actionFilter]
  )

  const resolvedRange = useMemo(
    () => resolveSuperadminDateRange(dateRange),
    [dateRange]
  )

  const queryParams = useMemo(
    () => ({
      search,
      barangayId: barangayFilter !== 'all' ? barangayFilter : undefined,
      actorRole: actorRoleFilter !== 'all' ? actorRoleFilter : undefined,
      entityType: entityTypeFilter !== 'all' ? entityTypeFilter : undefined,
      action: effectiveAction !== 'all' ? effectiveAction : undefined,
      from: resolvedRange?.start.toISOString(),
      to: resolvedRange?.end.toISOString(),
      dateRange,
      page,
      pageSize: PAGE_SIZE,
    }),
    [
      search,
      barangayFilter,
      actorRoleFilter,
      entityTypeFilter,
      effectiveAction,
      resolvedRange,
      dateRange,
      page,
    ]
  )

  const {
    data: logsData,
    isLoading,
    isError,
    refetch,
  } = useSuperadminAuditLogs(queryParams)

  const logs = logsData?.data ?? []
  const totalItems = logsData?.total ?? 0
  const totalPages = logsData?.totalPages ?? 1

  const targetLookup = useMemo<AuditTargetLookup>(() => {
    const usersById = new Map<string, string>()
    const machinesById = new Map<string, string>()
    const barangaysById = new Map<string, string>()

    for (const b of barangays) {
      barangaysById.set(b.id, b.name)
    }
    for (const a of admins) {
      usersById.set(a.id, getAdminDisplayName(a))
    }
    for (const m of machines) {
      if (m.name) machinesById.set(m.id, m.name)
    }

    return { usersById, machinesById, barangaysById }
  }, [barangays, admins, machines])

  const summaryCards: StatCardItem[] = [
    {
      label: 'Total Audit Logs',
      value: (statsData?.total ?? 0).toLocaleString('en-US'),
      icon: ScrollText,
    },
    {
      label: 'Superadmin Actions',
      value: (statsData?.superadminActions ?? 0).toLocaleString('en-US'),
      icon: UserCog,
    },
    {
      label: 'Admin Actions',
      value: (statsData?.adminActions ?? 0).toLocaleString('en-US'),
      icon: ShieldCheck,
    },
    {
      label: 'Operator Actions',
      value: (statsData?.operatorActions ?? 0).toLocaleString('en-US'),
      icon: UserCheck,
    },
  ]

  const hasActiveFilters =
    Boolean(search.trim()) ||
    barangayFilter !== 'all' ||
    actorRoleFilter !== 'all' ||
    entityTypeFilter !== 'all' ||
    effectiveAction !== 'all' ||
    dateRange !== 'all'

  const handleClearFilters = () => {
    setSearch('')
    setBarangayFilter('all')
    setActorRoleFilter('all')
    setEntityTypeFilter('all')
    setActionFilter('all')
    setDateRange('all')
    setPage(1)
  }

  const handleEntityChange = (nextEntity: string) => {
    setEntityTypeFilter(nextEntity)
    if (
      nextEntity !== 'all' &&
      !ACTION_OPTIONS.some(
        (opt) => opt.value === actionFilter && opt.entityType === nextEntity
      )
    ) {
      setActionFilter('all')
    }
    setPage(1)
  }

  const runExport = async (format: 'pdf' | 'csv') => {
    setExportError(null)
    setIsExporting(true)
    try {
      const freshLogs = await fetchAllAuditLogs({
        search,
        barangayId: barangayFilter !== 'all' ? barangayFilter : undefined,
        actorRole: actorRoleFilter !== 'all' ? actorRoleFilter : undefined,
        entityType: entityTypeFilter !== 'all' ? entityTypeFilter : undefined,
        action: effectiveAction !== 'all' ? effectiveAction : undefined,
        from: resolvedRange?.start.toISOString(),
        to: resolvedRange?.end.toISOString(),
        dateRange,
      })

      if (freshLogs.length === 0) {
        toast.info('No audit logs match the current filters to export.')
        return
      }

      const barangayLabel =
        barangayOptions.find((o) => o.value === barangayFilter)?.label ||
        barangayFilter

      if (format === 'pdf') {
        exportAuditLogsPdf({
          logs: freshLogs,
          barangayLabel,
          actorRole: actorRoleFilter,
          entityType: entityTypeFilter,
          action: effectiveAction,
          dateRange,
          search,
        })
        toast.success('Audit logs PDF opened in new tab')
      } else {
        exportAuditLogsCsv({
          logs: freshLogs,
          barangayLabel,
          actorRole: actorRoleFilter,
          entityType: entityTypeFilter,
          action: effectiveAction,
          dateRange,
          search,
        })
        toast.success('Audit logs exported as Spreadsheet (CSV)')
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to export audit logs.'
      setExportError({ format, message: msg })
      toast.error(msg)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full lg:h-[calc(100dvh-2.75rem)] lg:overflow-hidden">
      <div className="shrink-0">
        <PageHeader
          title="Audit Logs"
          action={
            <ExportDropdown
              variant="dashboard"
              isExporting={isExporting}
              onExportPdf={() => runExport('pdf')}
              onExportSheets={() => runExport('csv')}
            />
          }
        />
      </div>

      <div className="shrink-0">
        <StatsGrid
          cards={summaryCards}
          ariaLabel="Audit logs summary metrics"
          columnsClassName="grid-cols-2 lg:grid-cols-4"
          isLoading={isStatsLoading}
        />
      </div>

      <section
        aria-label="Global Audit Logs"
        className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden lg:flex-1 lg:min-h-0"
      >
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between w-full shrink-0">
          <div className="relative flex-1 min-w-44 xl:max-w-80">
            <label htmlFor="superadmin-audit-search" className="sr-only">
              Search description, actor, or entity
            </label>
            <input
              id="superadmin-audit-search"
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
                  void refetch()
                }
              }}
              placeholder="Search actor, target, or description..."
              className="h-11 sm:h-12 w-full rounded-[14px] border border-border bg-white px-4 pr-11 text-xs leading-[140%] text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/30"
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <CustomDropdown
              id="superadmin-audit-barangay-select"
              value={barangayFilter}
              onChange={(val) => {
                setBarangayFilter(val)
                setPage(1)
              }}
              options={barangayOptions}
              ariaLabel="Filter by barangay"
              className="flex-1 min-w-32 xl:w-36 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />

            <CustomDropdown
              id="superadmin-audit-role-select"
              value={actorRoleFilter}
              onChange={(val) => {
                setActorRoleFilter(val)
                setPage(1)
              }}
              options={ACTOR_ROLE_OPTIONS}
              ariaLabel="Filter by actor role"
              className="flex-1 min-w-26 xl:w-30 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />

            <CustomDropdown
              id="superadmin-audit-entity-select"
              value={entityTypeFilter}
              onChange={handleEntityChange}
              options={ENTITY_TYPE_OPTIONS}
              ariaLabel="Filter by entity type"
              className="flex-1 min-w-28 xl:w-34 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />

            <CustomDropdown
              id="superadmin-audit-action-select"
              value={effectiveAction}
              onChange={(val) => {
                setActionFilter(val)
                setPage(1)
              }}
              options={filteredActionOptions}
              ariaLabel="Filter by action"
              className="flex-1 min-w-32 xl:w-38 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />

            <CustomDropdown
              id="superadmin-audit-date-select"
              value={dateRange}
              onChange={(val) => {
                setDateRange(val)
                setPage(1)
              }}
              options={SUPERADMIN_DATE_RANGE_OPTIONS}
              rightIcon={<Calendar className="h-4 w-4 text-text-email" />}
              ariaLabel="Filter by log date"
              enableCustomDateRange
              align="right"
              className="flex-1 min-w-30 xl:w-34 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                title="Reset all filters"
                className="inline-flex h-11 sm:h-12 items-center justify-center gap-1.5 rounded-[14px] border border-border bg-white px-3.5 text-xs font-medium text-text-email hover:bg-[#FAF9F5] hover:text-foreground transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F8C1C4] bg-[#FFEAEB] px-4 py-2.5 text-xs text-[#D92D20] shrink-0"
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

        <div className="mt-1 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col">
          <SuperadminAuditLogsTable
            logs={logs}
            targetLookup={targetLookup}
            isLoading={isLoading}
            isError={isError}
            hasActiveFilters={hasActiveFilters}
            onRetry={() => void refetch()}
            onClearFilters={handleClearFilters}
            onView={setSelectedLog}
          />
        </div>

        <div className="shrink-0">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalItems}
            currentCount={logs.length}
            pageSize={PAGE_SIZE}
            ariaLabel="Audit logs table pagination"
            onPageChange={setPage}
          />
        </div>
      </section>

      <SuperadminAuditLogDetailModal
        isOpen={Boolean(selectedLog)}
        log={selectedLog}
        targetLookup={targetLookup}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  )
}
