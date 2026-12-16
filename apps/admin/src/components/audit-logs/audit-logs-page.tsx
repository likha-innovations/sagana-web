import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Calendar, RotateCcw, ScrollText, Search, ShieldCheck, UserCheck, X } from 'lucide-react'
import { DATE_RANGE_OPTIONS } from '@sagana/shared/lib/date-range'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import { stripEmoji } from '@sagana/shared/lib/utils'
import {
  CustomDropdown,
  PageHeader,
  Pagination,
  StatsGrid,
  type DropdownOption,
} from '@sagana/ui'
import { useAuditLogs, useAuditLogStats } from '@/hooks/use-audit-logs'
import { useBatches } from '@/hooks/use-batches'
import { useMachines } from '@/hooks/use-machines'
import { useOperators } from '@/hooks/use-operators'
import {
  getAuditActorName,
  type AuditLog,
  type AuditTargetLookup,
} from '@/types/audit-log'
import { getOperatorName } from '@/types/operator'
import { AuditLogsTable } from './audit-logs-table'
import { AuditLogDetailModal } from './audit-log-detail-modal'

const ENTITY_TYPE_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All targets' },
  { value: 'machine', label: 'Machines' },
  { value: 'batch', label: 'Compost Batches' },
  { value: 'user', label: 'Users' },
  { value: 'barangay', label: 'Barangay' },
  { value: 'feedstock', label: 'Feedstocks' },
]

const ACTOR_ROLE_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All roles' },
  { value: 'admin', label: 'Admin' },
  { value: 'operator', label: 'Operator' },
]

const ACTION_OPTIONS: ReadonlyArray<DropdownOption & { entityType?: string }> = [
  { value: 'all', label: 'All actions' },
  { value: 'batch.create', label: 'Batch created', entityType: 'batch' },
  { value: 'batch.finish', label: 'Batch completed', entityType: 'batch' },
  { value: 'machine.register', label: 'Machine registered', entityType: 'machine' },
  { value: 'machine.update', label: 'Machine updated', entityType: 'machine' },
  { value: 'machine.remove', label: 'Machine removed', entityType: 'machine' },
  { value: 'machine.command', label: 'Machine command', entityType: 'machine' },
  { value: 'operator.status_update', label: 'Operator status updated', entityType: 'user' },
  { value: 'operator.delete', label: 'Operator deleted', entityType: 'user' },
  { value: 'admin.change_password', label: 'Password changed', entityType: 'user' },
  { value: 'operator.barangay_assign', label: 'Assigned to barangay', entityType: 'barangay' },
  { value: 'barangay.code_rotate', label: 'Invite code rotated', entityType: 'barangay' },
]

export function AuditLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const searchParam = searchParams.get('search') || ''
  const entityTypeParam = searchParams.get('entityType') || 'all'
  const actorRoleParam = searchParams.get('actorRole') || 'all'
  const actionParam = searchParams.get('action') || 'all'
  const dateRangeParam = searchParams.get('dateRange') || 'all'
  const pageParam = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
  const pageSize = 8

  const [localSearch, setLocalSearch] = useState(searchParam)
  const [prevSearchParam, setPrevSearchParam] = useState(searchParam)

  if (prevSearchParam !== searchParam) {
    setPrevSearchParam(searchParam)
    setLocalSearch(searchParam)
  }

  const updateParams = useCallback(
    (newParams: Record<string, string | number | null>) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        Object.entries(newParams).forEach(([key, val]) => {
          if (val === null || val === '' || val === 'all') {
            next.delete(key)
          } else {
            next.set(key, String(val))
          }
        })
        return next
      })
    },
    [setSearchParams]
  )

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localSearch !== searchParam) {
        updateParams({ search: localSearch, page: 1 })
      }
    }, 300)
    return () => clearTimeout(handler)
  }, [localSearch, searchParam, updateParams])

  const filteredActionOptions = useMemo<DropdownOption[]>(() => {
    if (entityTypeParam === 'all') return [...ACTION_OPTIONS]
    return ACTION_OPTIONS.filter(
      (opt) => opt.value === 'all' || opt.entityType === entityTypeParam
    )
  }, [entityTypeParam])

  const effectiveActionParam = useMemo(() => {
    const valid = filteredActionOptions.some((opt) => opt.value === actionParam)
    return valid ? actionParam : 'all'
  }, [filteredActionOptions, actionParam])

  const {
    data: logsData,
    isLoading,
    isError,
    refetch,
  } = useAuditLogs({
    search: searchParam,
    entityType: entityTypeParam,
    actorRole: actorRoleParam,
    action: effectiveActionParam,
    dateRange: dateRangeParam,
    page: pageParam,
    pageSize,
  })

  const { data: statsData, isLoading: isStatsLoading } = useAuditLogStats()
  const { user: currentUser } = useAuthContext()
  const { data: operatorsData } = useOperators({ pageSize: 1000 })
  const { data: machinesData } = useMachines({ pageSize: 1000 })
  const { data: batchesData } = useBatches({ pageSize: 1000 })

  const logs = useMemo(() => logsData?.data ?? [], [logsData])
  const totalItems = logsData?.total ?? 0
  const totalPages = logsData?.totalPages ?? 1

  const targetLookup = useMemo<AuditTargetLookup>(() => {
    const usersById = new Map<string, string>()
    const machinesById = new Map<string, string>()
    const batchesById = new Map<string, { machineName?: string }>()
    const barangaysById = new Map<string, string>()

    if (currentUser?.id) {
      const currentName =
        [currentUser.firstName, currentUser.lastName]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        currentUser.fullName?.trim() ||
        currentUser.email?.split('@')[0]
      if (currentName) {
        usersById.set(currentUser.id, currentName)
      }
      if (currentUser.barangayId && currentUser.barangay?.name) {
        barangaysById.set(currentUser.barangayId, currentUser.barangay.name)
      }
    }

    for (const op of operatorsData?.data ?? []) {
      usersById.set(op.id, getOperatorName(op))
      if (op.barangay?.id && op.barangay?.name) {
        barangaysById.set(op.barangay.id, op.barangay.name)
      }
    }

    for (const machine of machinesData?.data ?? []) {
      if (machine.name) {
        machinesById.set(machine.id, machine.name)
      }
      if (machine.barangay?.id && machine.barangay?.name) {
        barangaysById.set(machine.barangay.id, machine.barangay.name)
      }
    }

    for (const batch of batchesData?.data ?? []) {
      batchesById.set(batch.id, { machineName: batch.machineName })
      if (batch.machineId && batch.machineName && !machinesById.has(batch.machineId)) {
        machinesById.set(batch.machineId, batch.machineName)
      }
      if (batch.userId && batch.startedBy && !usersById.has(batch.userId)) {
        usersById.set(batch.userId, batch.startedBy)
      }
    }

    for (const log of logs) {
      if (log.actorId && log.actor && !usersById.has(log.actorId)) {
        usersById.set(log.actorId, getAuditActorName(log))
      }
      if (log.barangay?.id && log.barangay?.name) {
        barangaysById.set(log.barangay.id, log.barangay.name)
      }
    }

    return { usersById, machinesById, batchesById, barangaysById }
  }, [currentUser, operatorsData, machinesData, batchesData, logs])

  const stats = statsData ?? {
    total: 0,
    adminActions: 0,
    operatorActions: 0,
  }

  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const hasActiveFilters =
    Boolean(searchParam) ||
    entityTypeParam !== 'all' ||
    actorRoleParam !== 'all' ||
    effectiveActionParam !== 'all' ||
    dateRangeParam !== 'all'

  const handleClearFilters = () => {
    setLocalSearch('')
    updateParams({
      search: null,
      entityType: null,
      actorRole: null,
      action: null,
      dateRange: null,
      page: 1,
    })
  }

  const handleViewLog = (log: AuditLog) => {
    setSelectedLog(log)
    setIsModalOpen(true)
  }

  const handleEntityTypeChange = (nextEntity: string) => {
    const nextActionValid =
      nextEntity === 'all' ||
      ACTION_OPTIONS.some(
        (opt) => opt.value === actionParam && opt.entityType === nextEntity
      )
    updateParams({
      entityType: nextEntity,
      ...(nextActionValid ? {} : { action: null }),
      page: 1,
    })
  }

  return (
    <div className="flex flex-col gap-4 w-full lg:h-[calc(100dvh-2.75rem)] lg:overflow-hidden">
      <div className="shrink-0">
        <PageHeader title="Audit Logs" />
      </div>

      <div className="shrink-0">
        <StatsGrid
          ariaLabel="Audit Logs Statistics"
          columnsClassName="grid-cols-2 sm:grid-cols-3"
          isLoading={isStatsLoading}
          cards={[
            { label: 'Total audit logs', value: stats.total, icon: ScrollText },
            { label: 'Admin actions', value: stats.adminActions, icon: ShieldCheck },
            { label: 'Operator actions', value: stats.operatorActions, icon: UserCheck },
          ]}
        />
      </div>

      <section
        aria-label="Audit logs history"
        className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden lg:flex-1 lg:min-h-0"
      >
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between w-full shrink-0">
          <div className="relative flex-1 min-w-44 xl:max-w-95">
            <label htmlFor="audit-log-search" className="sr-only">
              Search description, actor, or target
            </label>
            <input
              id="audit-log-search"
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(stripEmoji(e.target.value))}
              placeholder="Search description, actor, or target..."
              className="h-11 sm:h-12 w-full rounded-[14px] border border-border bg-white px-4 pr-11 text-xs leading-[140%] text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/30"
            />
            {localSearch ? (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('')
                  updateParams({ search: null, page: 1 })
                }}
                aria-label="Clear search"
                title="Clear search"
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
              id="audit-entity-select"
              value={entityTypeParam}
              onChange={handleEntityTypeChange}
              options={ENTITY_TYPE_OPTIONS}
              ariaLabel="Filter by target entity"
              className="flex-1 min-w-28 xl:w-33 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />
            <CustomDropdown
              id="audit-role-select"
              value={actorRoleParam}
              onChange={(val) => updateParams({ actorRole: val, page: 1 })}
              options={ACTOR_ROLE_OPTIONS}
              ariaLabel="Filter by actor role"
              className="flex-1 min-w-24 xl:w-29 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />
            <CustomDropdown
              id="audit-action-select"
              value={effectiveActionParam}
              onChange={(val) => updateParams({ action: val, page: 1 })}
              options={filteredActionOptions}
              ariaLabel="Filter by action type"
              className="flex-1 min-w-34 xl:w-40 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />
            <CustomDropdown
              id="audit-date-select"
              value={dateRangeParam}
              onChange={(val) => updateParams({ dateRange: val, page: 1 })}
              options={DATE_RANGE_OPTIONS}
              rightIcon={<Calendar className="h-4 w-4 text-text-email" />}
              ariaLabel="Filter by log date"
              enableCustomDateRange
              align="right"
              className="flex-1 min-w-30 xl:w-35 xl:flex-none"
              triggerClassName="h-11 sm:h-12 px-3.5 font-normal"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                title="Reset all filters"
                className="inline-flex h-11 sm:h-12 items-center justify-center gap-1.5 rounded-[14px] border border-border bg-transparent px-3.5 text-xs font-medium text-text-email hover:bg-[#F7F6F1] hover:text-foreground transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col">
          <AuditLogsTable
            logs={logs}
            targetLookup={targetLookup}
            isLoading={isLoading}
            error={isError ? 'Failed to load audit logs. Please try again.' : null}
            onRetry={() => void refetch()}
            onClearFilters={handleClearFilters}
            onView={handleViewLog}
          />
        </div>

        <div className="shrink-0">
          <Pagination
            currentPage={pageParam}
            totalPages={totalPages}
            totalItems={totalItems}
            currentCount={logs.length}
            pageSize={pageSize}
            ariaLabel="Audit logs table pagination"
            onPageChange={(page) => updateParams({ page })}
          />
        </div>
      </section>

      <AuditLogDetailModal
        isOpen={isModalOpen}
        log={selectedLog}
        targetLookup={targetLookup}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedLog(null)
        }}
      />
    </div>
  )
}

export default AuditLogsPage
