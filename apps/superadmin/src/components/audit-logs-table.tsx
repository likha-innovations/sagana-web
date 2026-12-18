import { Eye } from 'lucide-react'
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

function getRoleBadgeClasses(role: string): string {
  switch (role.toLowerCase()) {
    case 'superadmin':
      return 'bg-[#EDE9FE] text-[#5B21B6]'
    case 'admin':
      return 'bg-[#E4F4D6] text-[#3D7826]'
    case 'operator':
      return 'bg-[#E0F2FE] text-[#0369A1]'
    default:
      return 'bg-[#F2F1EB] text-text-email'
  }
}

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
  if (isLoading) {
    return (
      <>
        <div className="flex flex-col gap-3 sm:hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-white p-4">
              <Skeleton className="h-4 w-36 rounded mb-2" />
              <Skeleton className="h-3 w-48 rounded mb-2" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-235 table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[13px] font-semibold text-foreground">
                <th scope="col" className="w-[14%] pb-3 pr-3 font-semibold whitespace-nowrap">Timestamp</th>
                <th scope="col" className="w-[18%] pb-3 pr-3 font-semibold whitespace-nowrap">Actor</th>
                <th scope="col" className="w-[13%] pb-3 pr-3 font-semibold whitespace-nowrap">Barangay</th>
                <th scope="col" className="w-[15%] pb-3 pr-3 font-semibold whitespace-nowrap">Action</th>
                <th scope="col" className="w-[14%] pb-3 pr-3 font-semibold whitespace-nowrap">Entity</th>
                <th scope="col" className="w-[19%] pb-3 pr-3 font-semibold whitespace-nowrap">Description</th>
                <th scope="col" className="w-[7%] pb-3 text-right pr-2"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="h-14" role="status" aria-label="Loading row">
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-24 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-28 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-5 w-20 rounded-full" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-6 w-24 rounded-full" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-24 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-36 rounded" /></td>
                  <td className="py-2.5 text-right pr-2"><Skeleton className="ml-auto h-4 w-10 rounded" /></td>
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
          const roleLabel = formatAuditRoleLabel(log.actorRole)
          const target = getAuditTargetInfo(log, targetLookup)
          const { date, time } = formatAuditDateParts(log.createdAt)
          const actionLabel = formatAuditActionLabel(log.action)
          const barangayLabel = log.barangay?.name || log.barangayId || null

          return (
            <div
              key={log.id}
              className="rounded-2xl border border-border bg-white p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {actorName}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${getRoleBadgeClasses(
                        log.actorRole
                      )}`}
                    >
                      {roleLabel}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${getAuditActionBadgeClasses(
                        log.action
                      )}`}
                    >
                      {actionLabel}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-medium text-foreground whitespace-nowrap">{date}</p>
                  <p className="text-[10px] text-text-email whitespace-nowrap">{time}</p>
                </div>
              </div>

              <p className="text-xs text-foreground">{log.description}</p>

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-text-email">
                <span className="truncate">
                  {barangayLabel ? barangayLabel : 'Global'} · {target.name}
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

      <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-235 table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-[13px] font-semibold text-foreground">
              <th scope="col" className="w-[14%] pb-3 pr-3 font-semibold whitespace-nowrap">Timestamp</th>
              <th scope="col" className="w-[18%] pb-3 pr-3 font-semibold whitespace-nowrap">Actor</th>
              <th scope="col" className="w-[13%] pb-3 pr-3 font-semibold whitespace-nowrap">Barangay</th>
              <th scope="col" className="w-[15%] pb-3 pr-3 font-semibold whitespace-nowrap">Action</th>
              <th scope="col" className="w-[14%] pb-3 pr-3 font-semibold whitespace-nowrap">Entity</th>
              <th scope="col" className="w-[19%] pb-3 pr-3 font-semibold whitespace-nowrap">Description</th>
              <th scope="col" className="w-[7%] pb-3 text-right pr-2"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {logs.map((log) => {
              const actorName = getAuditActorName(log)
              const roleLabel = formatAuditRoleLabel(log.actorRole)
              const target = getAuditTargetInfo(log, targetLookup)
              const { date, time } = formatAuditDateParts(log.createdAt)
              const actionLabel = formatAuditActionLabel(log.action)
              const barangayName = log.barangay?.name || (log.barangayId ? log.barangayId : null)

              return (
                <tr
                  key={log.id}
                  onClick={() => onView(log)}
                  className="h-14 transition-colors hover:bg-[#F2F1EB]/70 cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground whitespace-nowrap">{date}</p>
                      <p className="text-[11px] text-text-email whitespace-nowrap">{time}</p>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="min-w-0">
                      <p title={actorName} className="truncate text-xs font-medium text-foreground">
                        {actorName}
                      </p>
                      <span
                        className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${getRoleBadgeClasses(
                          log.actorRole
                        )}`}
                      >
                        {roleLabel}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    {barangayName ? (
                      <span title={barangayName} className="block truncate text-xs text-foreground">
                        {barangayName}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#F2F1EB] px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                        Global
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      title={log.action}
                      className={`inline-flex max-w-full truncate items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ${getAuditActionBadgeClasses(
                        log.action
                      )}`}
                    >
                      {actionLabel}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="min-w-0">
                      <p title={target.name} className="truncate text-xs font-medium text-foreground">
                        {target.name}
                      </p>
                      <p title={log.entityId ?? target.typeLabel} className="truncate text-[11px] text-text-email">
                        {log.entityId ? `${target.typeLabel} · ${log.entityId}` : target.typeLabel}
                      </p>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p title={log.description} className="truncate text-xs text-foreground">
                      {log.description}
                    </p>
                  </td>
                  <td className="py-2.5 text-right pr-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onView(log)}
                      aria-label={`View details for ${actionLabel}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-brand-100/60 transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View</span>
                    </button>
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
