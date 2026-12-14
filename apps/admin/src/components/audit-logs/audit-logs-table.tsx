import { Skeleton } from '@sagana/ui'
import { getInitials } from '@sagana/shared/lib/utils'
import {
  formatAuditDateParts,
  formatAuditRoleLabel,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
  type AuditTargetLookup,
} from '@/types/audit-log'

interface AuditLogsTableProps {
  logs: AuditLog[]
  targetLookup?: AuditTargetLookup
  isLoading?: boolean
  error?: string | null
  onRetry?: () => void
  onClearFilters?: () => void
  onView?: (log: AuditLog) => void
}

const AUDIT_COLUMNS = [
  { label: 'Actor', widthClass: 'w-[25%]' },
  { label: 'Target', widthClass: 'w-[22%]' },
  { label: 'Description', widthClass: 'w-[29%]' },
  { label: 'Date', widthClass: 'w-[13%]' },
  { label: 'Time', widthClass: 'w-[11%]' },
] as const

export function AuditLogsTable({
  logs,
  targetLookup,
  isLoading = false,
  error = null,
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
            className={`${col.widthClass} whitespace-nowrap pb-3 ${idx < AUDIT_COLUMNS.length - 1 ? 'pr-3' : ''} font-semibold`}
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
              <Skeleton className="h-3 w-28 rounded" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-205 table-fixed border-collapse text-left">
            {tableHeader}
            <tbody className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="h-13.5" role="status" aria-label="Loading row">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-28 rounded" />
                        <Skeleton className="h-2.5 w-14 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-28 rounded" />
                      <Skeleton className="h-2.5 w-16 rounded" />
                    </div>
                  </td>
                  <td className="py-3 pr-3"><Skeleton className="h-3.5 w-48 rounded" /></td>
                  <td className="py-3 pr-3"><Skeleton className="h-3.5 w-20 rounded" /></td>
                  <td className="py-3"><Skeleton className="h-3.5 w-14 rounded" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-2">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#627515] cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-3">No audit logs found</p>
        {onClearFilters && (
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
          const target = getAuditTargetInfo(log, targetLookup)
          const { date, time } = formatAuditDateParts(log.createdAt)
          return (
            <button
              type="button"
              key={log.id}
              onClick={() => onView?.(log)}
              className="w-full text-left rounded-2xl border border-border bg-white p-4 active:bg-[#F2F1EB] transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-medium text-brand-700">
                    {actorInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{actorName}</p>
                    <p className="text-[11px] text-text-email">{formatAuditRoleLabel(log.actorRole)}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] font-medium text-foreground whitespace-nowrap">{date}</p>
                  <p className="text-[10px] text-text-email whitespace-nowrap">{time}</p>
                </div>
              </div>
              <p className="text-xs text-foreground mb-1.5">{log.description}</p>
              <p className="text-[11px] text-text-email truncate">
                Target: <span className="font-medium text-foreground">{target.name}</span>
                {target.typeLabel !== target.name ? ` · ${target.typeLabel}` : ''}
              </p>
            </button>
          )
        })}
      </div>

      <div className="hidden sm:block w-full overflow-x-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-205 table-fixed border-collapse text-left">
          {tableHeader}
          <tbody className="divide-y divide-border">
            {logs.map((log) => {
              const actorName = getAuditActorName(log)
              const actorInitials = getInitials(actorName, 'SY')
              const target = getAuditTargetInfo(log, targetLookup)
              const { date, time } = formatAuditDateParts(log.createdAt)

              return (
                <tr
                  key={log.id}
                  onClick={() => onView?.(log)}
                  className="h-13.5 transition-colors hover:bg-[#F2F1EB]/70 cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-normal leading-none text-brand-700">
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
                          {formatAuditRoleLabel(log.actorRole)}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-2.5 pr-3">
                    <div className="flex flex-col min-w-0">
                      <span
                        title={target.name}
                        className="truncate text-xs font-medium leading-[140%] text-foreground"
                      >
                        {target.name}
                      </span>
                      {target.typeLabel !== target.name && (
                        <span className="text-[11px] leading-[130%] text-text-email">
                          {target.typeLabel}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 pr-3">
                    <p
                      title={log.description}
                      className="truncate text-xs font-normal leading-[140%] text-foreground"
                    >
                      {log.description}
                    </p>
                  </td>

                  <td className="py-2.5 pr-3">
                    <span className="text-xs font-normal leading-[140%] text-foreground whitespace-nowrap">
                      {date}
                    </span>
                  </td>

                  <td className="py-2.5">
                    <span className="text-xs font-normal leading-[140%] text-text-email whitespace-nowrap">
                      {time}
                    </span>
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
