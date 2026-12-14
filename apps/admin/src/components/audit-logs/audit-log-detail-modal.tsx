import { useRef } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import {
  formatAuditDateParts,
  formatAuditRoleLabel,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
  type AuditTargetLookup,
} from '@/types/audit-log'

interface AuditLogDetailModalProps {
  isOpen: boolean
  log: AuditLog | null
  targetLookup?: AuditTargetLookup
  onClose: () => void
}

function formatDetailKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function formatDetailEntry(
  key: string,
  value: unknown,
  log: AuditLog,
  lookup?: AuditTargetLookup
): { label: string; value: string } | null {
  if (key === 'machineId' && typeof value === 'string') {
    const machineName = lookup?.machinesById?.get(value)
    if (!machineName) return null
    return { label: 'Machine', value: machineName }
  }
  if (key === 'barangayId' && typeof value === 'string') {
    const barangayName =
      log.barangay?.name || lookup?.barangaysById?.get(value)
    if (!barangayName) return null
    return { label: 'Barangay', value: barangayName }
  }
  if (key === 'userId' && typeof value === 'string') {
    const userName = lookup?.usersById?.get(value)
    if (!userName) return null
    return { label: 'User', value: userName }
  }

  let formatted: string
  if (value === null || value === undefined) {
    formatted = '—'
  } else if (typeof value === 'boolean') {
    formatted = value ? 'Yes' : 'No'
  } else if (typeof value === 'number') {
    formatted = key.toLowerCase().includes('weight') ? `${value} kg` : String(value)
  } else if (typeof value === 'string') {
    formatted = value
  } else if (Array.isArray(value)) {
    formatted =
      value.length === 0
        ? 'None'
        : value
            .map((item) => {
              if (item && typeof item === 'object') {
                const rec = item as Record<string, unknown>
                const itemName =
                  typeof rec.name === 'string' ? rec.name : null
                const weight =
                  typeof rec.weightKg === 'number'
                    ? `${rec.weightKg} kg`
                    : typeof rec.weight === 'number'
                      ? `${rec.weight} kg`
                      : null
                if (itemName && weight) return `${itemName} (${weight})`
                if (itemName) return itemName
                if (weight) return weight
              }
              return typeof item === 'string' || typeof item === 'number'
                ? String(item)
                : JSON.stringify(item)
            })
            .join(', ')
  } else {
    formatted = JSON.stringify(value)
  }

  return {
    label: formatDetailKey(key),
    value: formatted,
  }
}

export function AuditLogDetailModal({
  isOpen,
  log,
  targetLookup,
  onClose,
}: AuditLogDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    isOpen: isOpen && Boolean(log),
    dialogRef,
    onClose,
  })

  if (!isOpen || !log) return null

  const actorName = getAuditActorName(log)
  const actorEmail = log.actor?.email || '—'
  const target = getAuditTargetInfo(log, targetLookup)
  const { date, time } = formatAuditDateParts(log.createdAt)
  const detailRows = log.details
    ? Object.entries(log.details)
        .map(([key, value]) => formatDetailEntry(key, value, log, targetLookup))
        .filter((entry): entry is { label: string; value: string } => entry !== null)
    : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-180 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
          <h2 className="text-base font-bold text-foreground">
            Audit Log Details
          </h2>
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
                Performed by
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs">
                <span className="text-foreground font-medium truncate">
                  {actorName}
                </span>
                <span className="shrink-0 text-[11px] text-text-email">
                  {formatAuditRoleLabel(log.actorRole)}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Email
              </span>
              <div
                title={actorEmail}
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground truncate"
              >
                {actorEmail}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6 min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Target
              </span>
              <div
                title={target.name}
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-foreground font-medium truncate">
                  {target.name}
                </span>
                {target.typeLabel !== target.name && (
                  <span className="shrink-0 text-[11px] text-text-email">
                    {target.typeLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="sm:col-span-3 min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Date
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground whitespace-nowrap">
                {date}
              </div>
            </div>

            <div className="sm:col-span-3 min-w-0">
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Time
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground whitespace-nowrap">
                {time}
              </div>
            </div>
          </div>

          {detailRows.length > 0 && (
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Details
              </span>
              <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent divide-y divide-border overflow-hidden">
                {detailRows.map((entry) => (
                  <div
                    key={entry.label}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-3 text-xs"
                  >
                    <span className="font-medium text-text-email">
                      {entry.label}
                    </span>
                    <span className="text-foreground break-words sm:text-right">
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
