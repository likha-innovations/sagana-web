import { useRef } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import {
  formatAuditActionLabel,
  formatAuditDateParts,
  formatAuditEntityLabel,
  formatAuditRoleLabel,
  getAuditActionBadgeClasses,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
  type AuditTargetLookup,
} from '@sagana/shared/types/audit-log'

interface SuperadminAuditLogDetailModalProps {
  isOpen: boolean
  log: AuditLog | null
  targetLookup?: AuditTargetLookup
  onClose: () => void
}

export function SuperadminAuditLogDetailModal({
  isOpen,
  log,
  targetLookup,
  onClose,
}: SuperadminAuditLogDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    isOpen: isOpen && Boolean(log),
    dialogRef,
    onClose,
  })

  if (!isOpen || !log) return null

  const actorName = getAuditActorName(log)
  const actorEmail = log.actor?.email || '—'
  const roleLabel = formatAuditRoleLabel(log.actorRole)
  const target = getAuditTargetInfo(log, targetLookup)
  const { date, time } = formatAuditDateParts(log.createdAt)
  const barangayLabel = log.barangay?.name || log.barangayId || 'Global / System'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Audit Log Details"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-185 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-base font-bold text-foreground truncate">
              Audit Log Details
            </h2>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getAuditActionBadgeClasses(
                log.action
              )}`}
            >
              {formatAuditActionLabel(log.action)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4.5 w-4.5 stroke-[2.2]" />
          </button>
        </div>

        <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Log ID
              </span>
              <div
                title={log.id}
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate select-all"
              >
                {log.id}
              </div>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Timestamp
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground whitespace-nowrap">
                {date} · {time}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-foreground mb-1.5">
              Description
            </span>
            <div className="min-h-11 sm:min-h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 py-3 flex items-center text-xs font-medium text-foreground">
              {log.description}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Actor
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs">
                <span className="text-foreground font-medium truncate">{actorName}</span>
                <span className="shrink-0 text-[11px] text-text-email">{roleLabel}</span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Actor ID / Email
              </span>
              <div
                title={log.actorId || actorEmail}
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs text-text-email"
              >
                <span className="truncate select-all">{log.actorId || '—'}</span>
                <span className="truncate">{actorEmail}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Entity ({formatAuditEntityLabel(log.entityType)})
              </span>
              <div
                title={`${target.name}${log.entityId ? ` (${log.entityId})` : ''}`}
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-foreground truncate">{target.name}</span>
                <span className="shrink-0 text-[11px] text-text-email select-all">
                  {log.entityId || '—'}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Barangay Scope
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground truncate">
                {barangayLabel}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-foreground mb-1.5">
              Details Payload
            </span>
            {log.details && Object.keys(log.details).length > 0 ? (
              <pre className="max-h-56 overflow-auto rounded-[14px] sm:rounded-[18px] border border-border bg-white/70 p-4 text-[11px] leading-relaxed text-foreground font-mono">
                {JSON.stringify(log.details, null, 2)}
              </pre>
            ) : (
              <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 py-3 text-xs text-text-email">
                No additional metadata recorded for this event.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
