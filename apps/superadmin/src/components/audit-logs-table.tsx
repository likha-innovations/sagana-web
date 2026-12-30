import { Eye } from 'lucide-react'
import { getInitials } from '@sagana/shared/lib/utils'
import { Skeleton } from '@sagana/ui'
import {
  formatAuditActionLabel,
  formatAuditDateParts,
  formatAuditRoleLabel,
  getAuditActionBadgeClasses,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
  type AuditTargetLookup,
} from '@sagana/shared/types/audit-log'

interface AuditLogsTableProps {
  logs: AuditLog[]
  targetLookup?: AuditTargetLookup
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  onRetry: () => void
  onClearFilters: () => void
  onView: (log: AuditLog) => void
}

const AUDIT_COLUMNS = [
  { label: 'Actor', widthClass: 'w-[22%]' },
  { label: 'Action', widthClass: 'w-[17%]' },
  { label: 'Target', widthClass: 'w-[22%]' },
  { label: 'Description', widthClass: 'w-[26%]' },
  { label: 'Timestamp', widthClass: 'w-[13%] text-right' },
] as const

export function SuperadminAuditLogsTable({
  logs,
  targetLookup,
  isLoading,
  isError,
  hasActiveFilters,
  onRetry,
  onClearFilters,
  onView,
}: AuditLogsTableProps) {
  const tableHeader = (
    <thead className="sticky top-0 z-10 bg-white">
      <tr className="border-b border-border text-xs font-semibold text-foreground">
        {AUDIT_COLUMNS.map((col, idx) => (
          <th
            key={col.label}
            scope="col"
            className={`${col.widthClass} whitespace-nowrap pb-3 ${
              idx < AUDIT_COLUMNS.length - 1 ? 'pr-4' : ''
            } font-semibold`}
          >
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  )

  if (isLoading) {
    return (
      <>
        <div className="flex flex-col gap-3 sm:hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-white p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <Skeleton className="h-4 w-28 rounded" />
                </div>
                <Skeleton className="h-3 w-16 rounded" />
              </div>
              <Skeleton className="h-3.5 w-48 rounded mb-2" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-210 table-fixed border-collapse text-left">
            {tableHeader}
            <tbody className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="h-14.5" role="status" aria-label="Loading row">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-28 rounded" />
                        <Skeleton className="h-2.5 w-16 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </td>
                  <td className="py-3 pr-4">
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-28 rounded" />
                      <Skeleton className="h-2.5 w-20 rounded" />
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <Skeleton className="h-3.5 w-44 rounded" />
                  </td>
                  <td className="py-3 text-right">
                    <div className="space-y-1.5 ml-auto">
                      <Skeleton className="h-3.5 w-20 rounded ml-auto" />
                      <Skeleton className="h-2.5 w-14 rounded ml-auto" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-2">Failed to load audit logs.</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#627515] cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-3">
          {hasActiveFilters ? 'No matching audit logs found' : 'No audit logs found'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-[#F2F1EB] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:hidden">
        {logs.map((log) => {
          const actorName = getAuditActorName(log)
          const actorInitials = getInitials(actorName, 'SY')
          const roleLabel = formatAuditRoleLabel(log.actorRole)
          const target = getAuditTargetInfo(log, targetLookup)
          const { date, time } = formatAuditDateParts(log.createdAt)
          const actionLabel = formatAuditActionLabel(log.action)
          const barangayLabel = log.barangay?.name || 'Global'

          return (
            <div
              key={log.id}
              className="rounded-2xl border border-border bg-white p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-medium text-brand-700">
                    {actorInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {actorName}
                    </p>
                    <p className="text-[11px] text-text-email">{roleLabel}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-medium text-foreground whitespace-nowrap">
                    {date}
                  </p>
                  <p className="text-[10px] text-text-email whitespace-nowrap">{time}</p>
                </div>
              </div>

              <div>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getAuditActionBadgeClasses(
                    log.action
                  )}`}
                >
                  {actionLabel}
                </span>
              </div>

              <p className="text-xs text-foreground">{log.description}</p>

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-text-email">
                <span className="truncate">
                  {target.name} · {barangayLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onView(log)}
                  aria-label={`View details for ${actionLabel}`}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:opacity-80 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden sm:block w-full overflow-x-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-210 table-fixed border-collapse text-left">
          {tableHeader}
          <tbody className="divide-y divide-border">
            {logs.map((log) => {
              const actorName = getAuditActorName(log)
              const actorInitials = getInitials(actorName, 'SY')
              const roleLabel = formatAuditRoleLabel(log.actorRole)
              const target = getAuditTargetInfo(log, targetLookup)
              const { date, time } = formatAuditDateParts(log.createdAt)
              const actionLabel = formatAuditActionLabel(log.action)
              const scopeLabel = log.barangay?.name || 'Global'

              return (
                <tr
                  key={log.id}
                  tabIndex={0}
                  onClick={() => onView(log)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onView(log)
                    }
                  }}
                  className="h-14.5 transition-colors hover:bg-[#F2F1EB]/70 focus-visible:bg-[#F2F1EB]/70 focus-visible:outline-none cursor-pointer"
                >
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-medium leading-none text-brand-700">
                        {actorInitials}
                      </div>
                      <div className="min-w-0">
                        <p
                          title={actorName}
                          className="truncate text-xs font-medium leading-[140%] text-foreground"
                        >
                          {actorName}
                        </p>
                        <p className="text-[11px] leading-[130%] text-text-email">
                          {roleLabel}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 pr-4">
                    <span
                      title={log.action}
                      className={`inline-flex max-w-full truncate items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ${getAuditActionBadgeClasses(
                        log.action
                      )}`}
                    >
                      {actionLabel}
                    </span>
                  </td>

                  <td className="py-3 pr-4">
                    <div className="flex flex-col min-w-0">
                      <span
                        title={target.name}
                        className="truncate text-xs font-medium leading-[140%] text-foreground"
                      >
                        {target.name}
                      </span>
                      <span
                        title={`${scopeLabel} · ${target.typeLabel}`}
                        className="truncate text-[11px] leading-[130%] text-text-email"
                      >
                        {scopeLabel}
                        {target.typeLabel !== target.name ? ` · ${target.typeLabel}` : ''}
                      </span>
                    </div>
                  </td>

                  <td className="py-3 pr-4">
                    <p
                      title={log.description}
                      className="truncate text-xs font-normal leading-[140%] text-foreground"
                    >
                      {log.description}
                    </p>
                  </td>

                  <td className="py-3 text-right">
                    <div className="min-w-0">
                      <p className="text-xs font-medium leading-[140%] text-foreground whitespace-nowrap">
                        {date}
                      </p>
                      <p className="text-[11px] leading-[130%] text-text-email whitespace-nowrap">
                        {time}
                      </p>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
