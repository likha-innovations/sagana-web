import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowUpDown,
  Ban,
  Check,
  Cpu,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ExportDropdown } from '@sagana/ui'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { formatDate } from '@sagana/shared/lib/utils'
import { superadminApi } from '@/api/superadmin.api'
import {
  superadminKeys,
  useAdminActivityLogs,
  useBarangayActivityLogs,
  useBarangayCode,
  useBarangayMachines,
  useBarangayOperators,
  useDeleteAdmin,
  useDeleteBarangay,
  useDeleteMachine,
  useMachineAuditLogs,
  useMachineBatches,
  useResetAdminPassword,
  useRotateBarangayCode,
  useUpdateAdmin,
  useUpdateAdminStatus,
  useUpdateBarangay,
} from '@/hooks/use-superadmin'
import {
  exportSingleMachineCsv,
  exportSingleMachinePdf,
} from '@/lib/export-reports'
import { resolveRegistrationCode } from '@/lib/directory-filters'
import { sanitizeNoEmoji, sanitizePersonNameInput } from '@/lib/input-validation'
import {
  getAdminDisplayName,
  getMachineAllocatedByName,
  getMachineDisplayName,
  getMachineRegisteredByName,
  getOperatorDisplayName,
  isMachineAllocated,
  resolveAdminNameParts,
  type AdminAccount,
  type BarangayOption,
  type SuperadminAuditLog,
  type SuperadminMachine,
} from '@/types/admin'
import { ActionConfirmModal, TypedConfirmModal } from './confirm-modals'

function formatActivityType(action: string): string {
  return action
    .replace(/[._]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function ActivityLogList({
  logs,
  isLoading,
  emptyText,
}: {
  logs: SuperadminAuditLog[]
  isLoading: boolean
  emptyText: string
}) {
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const sorted = useMemo(() => {
    const copy = [...logs]
    copy.sort((a, b) => {
      const aType = formatActivityType(a.action)
      const bType = formatActivityType(b.action)
      const cmp = aType.localeCompare(bType)
      if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    return copy
  }, [logs, sortDir])

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <ScrollText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Activity Logs ({logs.length})
        </span>
        <button
          type="button"
          onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-transparent px-2.5 text-[11px] font-medium text-foreground hover:bg-black/5 transition-colors cursor-pointer"
        >
          <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
          <span>Type ({sortDir === 'asc' ? 'A–Z' : 'Z–A'})</span>
        </button>
      </div>

      <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent max-h-48 overflow-y-auto divide-y divide-border">
        {isLoading ? (
          <p className="px-4 py-5 text-center text-xs text-text-email">
            Loading activity logs...
          </p>
        ) : sorted.length === 0 ? (
          <p className="px-4 py-5 text-center text-xs text-text-email">
            {emptyText}
          </p>
        ) : (
          sorted.map((log) => (
            <div
              key={log.id}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground truncate">
                  {formatActivityType(log.action)}
                </p>
                <p className="text-[11px] text-text-email truncate">
                  {log.description}
                </p>
              </div>
              <span className="text-[11px] text-text-secondary whitespace-nowrap shrink-0">
                {formatDate(log.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

interface AdminDetailModalProps {
  isOpen: boolean
  admin: AdminAccount | null
  barangayName?: string
  onClose: () => void
}

function AdminDetailModalContent({
  admin,
  barangayName,
  onClose,
}: {
  admin: AdminAccount
  barangayName?: string
  onClose: () => void
}) {
  const initial = useMemo(() => resolveAdminNameParts(admin), [admin])
  const [firstName, setFirstName] = useState(initial.firstName)
  const [lastName, setLastName] = useState(initial.lastName)
  const [showSuspendConfirm, setShowSuspendConfirm] = useState(false)
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showCancelInviteConfirm, setShowCancelInviteConfirm] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  const updateAdminMutation = useUpdateAdmin()
  const updateStatusMutation = useUpdateAdminStatus()
  const resetPasswordMutation = useResetAdminPassword()
  const deleteAdminMutation = useDeleteAdmin()
  const { data: logs = [], isLoading: isLogsLoading } = useAdminActivityLogs(admin.id)

  const hasOpenConfirm =
    showSuspendConfirm ||
    showRestoreConfirm ||
    showDeleteConfirm ||
    showCancelInviteConfirm

  const isBusy =
    updateAdminMutation.isPending ||
    updateStatusMutation.isPending ||
    resetPasswordMutation.isPending ||
    deleteAdminMutation.isPending

  useDialogFocus({
    isOpen: !hasOpenConfirm,
    dialogRef,
    onClose: () => {
      if (!isBusy && !hasOpenConfirm) onClose()
    },
  })

  const hasChanges =
    firstName.trim() !== initial.firstName.trim() ||
    lastName.trim() !== initial.lastName.trim()
  const isNameValid = firstName.trim().length >= 2 && lastName.trim().length >= 2
  const isSuspended = admin.status === 'suspended'
  const isPending = admin.status === 'pending'
  const isActive = !isSuspended && !isPending

  const handleSave = async () => {
    if (!isNameValid) {
      toast.error('First and last names must be at least 2 characters')
      return
    }
    try {
      await updateAdminMutation.mutateAsync({
        id: admin.id,
        data: { firstName: firstName.trim(), lastName: lastName.trim() },
      })
      toast.success('Admin details updated')
      onClose()
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update admin details'
      )
    }
  }

  const handleConfirmSuspend = async () => {
    try {
      await updateStatusMutation.mutateAsync({
        id: admin.id,
        status: 'suspended',
      })
      setShowSuspendConfirm(false)
      toast.success(`${getAdminDisplayName(admin)} has been suspended`)
      onClose()
    } catch (err: unknown) {
      setShowSuspendConfirm(false)
      toast.error(
        err instanceof Error ? err.message : 'Failed to suspend admin account'
      )
    }
  }

  const handleConfirmRestore = async () => {
    try {
      await updateStatusMutation.mutateAsync({
        id: admin.id,
        status: 'active',
      })
      setShowRestoreConfirm(false)
      toast.success(`${getAdminDisplayName(admin)} restored`)
      onClose()
    } catch (err: unknown) {
      setShowRestoreConfirm(false)
      toast.error(
        err instanceof Error ? err.message : 'Failed to restore admin account'
      )
    }
  }

  const handleConfirmCancelInvite = async () => {
    if (admin.status !== 'pending') {
      setShowCancelInviteConfirm(false)
      toast.error('This admin is no longer pending. Refresh before deleting.')
      return
    }
    await handleConfirmDeleteAdmin()
  }

  const handleConfirmDeleteAdmin = async () => {
    try {
      await deleteAdminMutation.mutateAsync(admin.id)
      setShowDeleteConfirm(false)
      setShowCancelInviteConfirm(false)
      toast.success(
        isPending
          ? `Invite for ${getAdminDisplayName(admin)} cancelled and account removed`
          : `${getAdminDisplayName(admin)} permanently deleted`
      )
      onClose()
    } catch (err: unknown) {
      setShowDeleteConfirm(false)
      setShowCancelInviteConfirm(false)
      toast.error(
        err instanceof Error
          ? err.message
          : isPending
            ? 'Failed to cancel invite'
            : 'Failed to delete admin account'
      )
    }
  }

  const handleHelpResetPassword = async () => {
    try {
      const res = await resetPasswordMutation.mutateAsync(admin.id)
      if (res.emailSent) {
        toast.success(
          isPending
            ? `Invite email resent to ${admin.email}`
            : `New temporary password sent to ${admin.email}`
        )
      } else {
        toast.info(
          isPending
            ? `Temporary password regenerated for ${admin.email}, but email delivery failed.`
            : `Password reset for ${admin.email}, but email delivery failed.`
        )
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to send temporary password'
      )
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div
          className="fixed inset-0"
          onClick={isBusy || hasOpenConfirm ? undefined : onClose}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={hasOpenConfirm}
          tabIndex={-1}
          className="relative w-full max-w-185 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
            <h2 className="text-base font-bold text-foreground">
              Admin Details
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-4.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-detail-first-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  First Name
                </label>
                {isSuspended ? (
                  <div
                    id="admin-detail-first-name"
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate"
                  >
                    {initial.firstName || '--'}
                  </div>
                ) : (
                  <input
                    id="admin-detail-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(sanitizePersonNameInput(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && hasChanges && isNameValid && !isBusy) {
                        e.preventDefault()
                        void handleSave()
                      }
                    }}
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-detail-last-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Last Name
                </label>
                {isSuspended ? (
                  <div
                    id="admin-detail-last-name"
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate"
                  >
                    {initial.lastName || '--'}
                  </div>
                ) : (
                  <input
                    id="admin-detail-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(sanitizePersonNameInput(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && hasChanges && isNameValid && !isBusy) {
                        e.preventDefault()
                        void handleSave()
                      }
                    }}
                    className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Admin ID
                </span>
                <div
                  title={admin.id}
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate select-all"
                >
                  {admin.id}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Email Address
                </span>
                <div
                  title={admin.email}
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate"
                >
                  {admin.email}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Assigned Barangay
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground truncate">
                  {barangayName || admin.barangay?.name || 'Unassigned'}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Date Created
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground whitespace-nowrap">
                  {formatDate(admin.createdAt)}
                </div>
              </div>
            </div>

            <ActivityLogList
              logs={logs}
              isLoading={isLogsLoading}
              emptyText="No activity logs recorded for this admin."
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
              <div className="flex flex-wrap items-center gap-2.5">
                {isActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowSuspendConfirm(true)}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-[#F8C1C4] bg-transparent px-4 text-xs font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Suspend</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleHelpResetPassword()}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-border bg-transparent px-4 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {resetPasswordMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Help Reset Password</span>
                    </button>
                  </>
                )}

                {isPending && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowCancelInviteConfirm(true)}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-[#F8C1C4] bg-transparent px-4 text-xs font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancel / Delete Invite</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleHelpResetPassword()}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-border bg-transparent px-4 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {resetPasswordMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Resend Invite</span>
                    </button>
                  </>
                )}

                {isSuspended && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowRestoreConfirm(true)}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-border bg-transparent px-4 text-xs font-semibold text-primary hover:bg-[#E4F4D6]/40 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      disabled={isBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-[#F8C1C4] bg-transparent px-4 text-xs font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Permanent Delete</span>
                    </button>
                  </>
                )}
              </div>

              {!isSuspended && hasChanges && (
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={!isNameValid || updateAdminMutation.isPending}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-primary px-5 text-xs font-semibold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {updateAdminMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  )}
                  <span>Save Changes</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <TypedConfirmModal
        isOpen={showSuspendConfirm}
        title="Suspend Admin Account?"
        message={
          <>
            Suspending{' '}
            <span className="font-semibold text-foreground">
              {getAdminDisplayName(admin)}
            </span>{' '}
            will move their account to Archives and restrict dashboard access.
          </>
        }
        keyword="suspend"
        confirmLabel="Yes, suspend"
        processingLabel="Suspending..."
        tone="danger"
        onConfirm={handleConfirmSuspend}
        onCancel={() => setShowSuspendConfirm(false)}
      />

      <ActionConfirmModal
        isOpen={showRestoreConfirm}
        title="Restore Admin Account?"
        message={
          <>
            Are you sure you want to restore{' '}
            <span className="font-semibold text-foreground">
              {getAdminDisplayName(admin)}
            </span>
            ? Their account will be reactivated and returned to the main admin table.
          </>
        }
        confirmLabel="Yes, restore"
        cancelLabel="Cancel"
        processingLabel="Restoring..."
        icon={RotateCcw}
        isLoading={updateStatusMutation.isPending}
        onConfirm={handleConfirmRestore}
        onCancel={() => setShowRestoreConfirm(false)}
      />

      <ActionConfirmModal
        isOpen={showCancelInviteConfirm && isPending}
        title="Cancel Admin Invite?"
        message={
          <>
            Cancelling the pending invite for{' '}
            <span className="font-semibold text-foreground">
              {getAdminDisplayName(admin)}
            </span>{' '}
            will permanently remove this pending account.
          </>
        }
        confirmLabel="Yes, cancel invite"
        cancelLabel="Keep invite"
        processingLabel="Removing..."
        tone="danger"
        icon={Trash2}
        isLoading={deleteAdminMutation.isPending}
        onConfirm={handleConfirmCancelInvite}
        onCancel={() => setShowCancelInviteConfirm(false)}
      />

      <TypedConfirmModal
        isOpen={showDeleteConfirm}
        title="Permanently Delete Admin?"
        message={
          <>
            <span className="font-semibold text-foreground">
              {getAdminDisplayName(admin)}
            </span>
            &apos;s account will be permanently deleted, and{' '}
            <span className="font-semibold text-destructive">
              this action cannot be undone
            </span>
            .
          </>
        }
        keyword="delete"
        confirmLabel="Yes, delete"
        processingLabel="Deleting..."
        tone="danger"
        onConfirm={handleConfirmDeleteAdmin}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function AdminDetailModal({
  isOpen,
  admin,
  barangayName,
  onClose,
}: AdminDetailModalProps) {
  if (!isOpen || !admin) return null
  return (
    <AdminDetailModalContent
      key={admin.id}
      admin={admin}
      barangayName={barangayName}
      onClose={onClose}
    />
  )
}

function SearchableEntitySection<T>({
  title,
  icon: Icon,
  items,
  isLoading,
  searchPlaceholder,
  emptyText,
  matches,
  renderItem,
}: {
  title: string
  icon: typeof Cpu
  items: T[]
  isLoading?: boolean
  searchPlaceholder: string
  emptyText: string
  matches: (item: T, q: string) => boolean
  renderItem: (item: T) => React.ReactNode
}) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => matches(item, q))
  }, [items, matches, query])

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {title} ({items.length})
        </span>
        <div className="relative w-full sm:w-56">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(sanitizeNoEmoji(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
              }
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-8.5 w-full rounded-xl border border-border bg-transparent pl-3 pr-8 text-xs text-foreground placeholder:text-text-secondary outline-none focus:border-primary"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={`Clear ${title} search`}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-email hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-email" />
          )}
        </div>
      </div>

      <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent max-h-40 overflow-y-auto divide-y divide-border">
        {isLoading ? (
          <p className="px-4 py-4 text-center text-xs text-text-email">
            Loading...
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-4 text-center text-xs text-text-email">
            {query ? 'No matching results' : emptyText}
          </p>
        ) : (
          filtered.map((item) => renderItem(item))
        )}
      </div>
    </div>
  )
}

interface BarangayDetailModalProps {
  isOpen: boolean
  barangay: BarangayOption | null
  admins?: AdminAccount[]
  onClose: () => void
}

function BarangayDetailModalContent({
  barangay,
  admins = [],
  onClose,
}: {
  barangay: BarangayOption
  admins: AdminAccount[]
  onClose: () => void
}) {
  const initialStatus: 'active' | 'inactive' =
    (barangay.status ?? 'active').toLowerCase() === 'inactive'
      ? 'inactive'
      : 'active'

  const [name, setName] = useState(barangay.name)
  const [status, setStatus] = useState<'active' | 'inactive'>(initialStatus)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  const updateBarangayMutation = useUpdateBarangay()
  const deleteBarangayMutation = useDeleteBarangay()
  const rotateCodeMutation = useRotateBarangayCode()
  const {
    data: codeData,
    isLoading: isCodeLoading,
    isError: isCodeError,
  } = useBarangayCode(barangay.id)
  const { data: logs = [], isLoading: isLogsLoading } = useBarangayActivityLogs(barangay.id)
  const { data: machines = [], isLoading: isMachinesLoading } = useBarangayMachines(barangay.id)
  const { data: operators = [], isLoading: isOperatorsLoading } = useBarangayOperators(barangay.id)

  const assignedAdmins = useMemo(
    () => admins.filter((a) => a.barangayId === barangay.id && a.status !== 'suspended'),
    [admins, barangay.id]
  )

  const isBusy =
    updateBarangayMutation.isPending ||
    deleteBarangayMutation.isPending ||
    rotateCodeMutation.isPending

  useDialogFocus({
    isOpen: !showDeleteConfirm,
    dialogRef,
    onClose: () => {
      if (!isBusy && !showDeleteConfirm) onClose()
    },
  })

  const hasNameChanged = name.trim() !== barangay.name.trim()
  const hasStatusChanged = status !== initialStatus
  const hasChanges = hasNameChanged || hasStatusChanged
  const isNameValid = name.trim().length > 0 && name.trim().length <= 120
  const registrationCode = resolveRegistrationCode({
    codeData,
    snapshotCode: barangay.code,
    isError: isCodeError,
  })

  const handleSaveChanges = async () => {
    if (!isNameValid) {
      toast.error('Barangay name must be between 1 and 120 characters')
      return
    }
    try {
      await updateBarangayMutation.mutateAsync({
        id: barangay.id,
        data: {
          ...(hasNameChanged ? { name: name.trim() } : {}),
          ...(hasStatusChanged ? { status } : {}),
        },
      })
      toast.success('Barangay updated')
      onClose()
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update barangay'
      )
    }
  }

  const handleRotateCode = async () => {
    try {
      const res = await rotateCodeMutation.mutateAsync(barangay.id)
      toast.success(`New registration code generated: ${res.code}`)
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to generate registration code'
      )
    }
  }

  const handleConfirmDelete = async () => {
    try {
      await deleteBarangayMutation.mutateAsync(barangay.id)
      setShowDeleteConfirm(false)
      toast.success(`Barangay "${barangay.name}" deleted`)
      onClose()
    } catch (err: unknown) {
      setShowDeleteConfirm(false)
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete barangay'
      )
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div
          className="fixed inset-0"
          onClick={isBusy || showDeleteConfirm ? undefined : onClose}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={showDeleteConfirm}
          tabIndex={-1}
          className="relative w-full max-w-205 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
            <h2 className="text-base font-bold text-foreground">
              Barangay Details
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="barangay-detail-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Barangay Name
                </label>
                <input
                  id="barangay-detail-name"
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(sanitizeNoEmoji(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && hasChanges && isNameValid && !isBusy) {
                      e.preventDefault()
                      void handleSaveChanges()
                    }
                  }}
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs font-medium text-foreground outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Status
                </span>
                <div
                  role="radiogroup"
                  aria-label="Barangay status"
                  className="grid grid-cols-2 gap-1.5 h-11 sm:h-12 rounded-[14px] sm:rounded-[18px] border border-border p-1"
                >
                  {(['active', 'inactive'] as const).map((option) => {
                    const selected = status === option
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={isBusy}
                        onClick={() => setStatus(option)}
                        className={`rounded-[10px] sm:rounded-[14px] text-xs font-semibold capitalize transition-colors cursor-pointer disabled:opacity-50 ${
                          selected
                            ? option === 'active'
                              ? 'bg-[#E4F4D6] text-[#3D7826]'
                              : 'bg-[#F2F1EB] text-foreground'
                            : 'text-text-email hover:bg-black/5'
                        }`}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Barangay ID
                </span>
                <div
                  title={barangay.id}
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate select-all"
                >
                  {barangay.id}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Operator Registration Code
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-3.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold tracking-wider text-foreground truncate select-all">
                    {isCodeLoading ? 'Loading...' : registrationCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRotateCode()}
                    disabled={rotateCodeMutation.isPending}
                    aria-label="Generate new registration code"
                    title="Generate new registration code"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        rotateCodeMutation.isPending ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            <ActivityLogList
              logs={logs}
              isLoading={isLogsLoading}
              emptyText="No activity logs recorded for this barangay."
            />

            <div className="grid grid-cols-1 gap-4">
              <SearchableEntitySection
                title="Deployed Machines"
                icon={Cpu}
                items={machines}
                isLoading={isMachinesLoading}
                searchPlaceholder="Search machine name or ID..."
                emptyText="No machines deployed in this barangay."
                matches={(m, q) =>
                  (m.name || '--').toLowerCase().includes(q) ||
                  m.id.toLowerCase().includes(q)
                }
                renderItem={(m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {m.name || '--'}
                      </p>
                      <p className="text-[11px] text-text-email">{m.id}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        m.status === 'online'
                          ? 'bg-[#E4F4D6] text-[#3D7826]'
                          : 'bg-[#FFEAEB] text-[#D92D20]'
                      }`}
                    >
                      {m.status === 'online' ? 'Online' : 'Offline'}
                    </span>
                  </div>
                )}
              />

              <SearchableEntitySection
                title="Assigned Admins"
                icon={ShieldCheck}
                items={assignedAdmins}
                searchPlaceholder="Search admin name or email..."
                emptyText="No admins assigned to this barangay."
                matches={(a, q) =>
                  getAdminDisplayName(a).toLowerCase().includes(q) ||
                  a.email.toLowerCase().includes(q)
                }
                renderItem={(a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {getAdminDisplayName(a)}
                      </p>
                      <p className="text-[11px] text-text-email truncate">
                        {a.email}
                      </p>
                    </div>
                    <span className="text-[11px] text-text-email capitalize shrink-0">
                      {a.status}
                    </span>
                  </div>
                )}
              />

              <SearchableEntitySection
                title="Assigned Operators"
                icon={Users}
                items={operators}
                isLoading={isOperatorsLoading}
                searchPlaceholder="Search operator name or email..."
                emptyText="No operators assigned to this barangay."
                matches={(o, q) =>
                  getOperatorDisplayName(o).toLowerCase().includes(q) ||
                  o.email.toLowerCase().includes(q)
                }
                renderItem={(o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {getOperatorDisplayName(o)}
                      </p>
                      <p className="text-[11px] text-text-email truncate">
                        {o.email}
                      </p>
                    </div>
                    <span className="text-[11px] text-text-email capitalize shrink-0">
                      {o.status}
                    </span>
                  </div>
                )}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={isBusy}
                className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-[#F8C1C4] bg-transparent px-4 text-xs font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete Barangay</span>
              </button>

              {hasChanges && (
                <button
                  type="button"
                  onClick={() => void handleSaveChanges()}
                  disabled={!isNameValid || updateBarangayMutation.isPending}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-primary px-5 text-xs font-semibold text-white hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {updateBarangayMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  )}
                  <span>Save Changes</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <TypedConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete Barangay?"
        message={
          <>
            <span className="font-semibold text-foreground">{barangay.name}</span>{' '}
            will be permanently deleted, and{' '}
            <span className="font-semibold text-destructive">
              this action cannot be undone
            </span>
            .
          </>
        }
        keyword="delete"
        confirmLabel="Yes, delete"
        processingLabel="Deleting..."
        tone="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function BarangayDetailModal({
  isOpen,
  barangay,
  admins = [],
  onClose,
}: BarangayDetailModalProps) {
  if (!isOpen || !barangay) return null
  return (
    <BarangayDetailModalContent
      key={barangay.id}
      barangay={barangay}
      admins={admins}
      onClose={onClose}
    />
  )
}

interface MachineDetailModalProps {
  isOpen: boolean
  machine: SuperadminMachine | null
  barangayName?: string
  onClose: () => void
}

function resolveAuditActorUserRef(
  log?: SuperadminAuditLog | null
): SuperadminMachine['registeredBy'] {
  if (!log?.actor) return log?.actorId ?? null
  return {
    id: log.actor.id,
    firstName: log.actor.firstName,
    lastName: log.actor.lastName,
    email: log.actor.email,
  }
}

function hydrateMachineActors(
  machine: SuperadminMachine,
  logs: SuperadminAuditLog[]
): SuperadminMachine {
  const registerLogs = logs.filter((l) => l.action === 'machine.register')
  const operatorRegisterLog = registerLogs.find(
    (l) => l.actorRole !== 'superadmin'
  )
  const superadminAllocateLog = registerLogs.find(
    (l) => l.actorRole === 'superadmin'
  )

  return {
    ...machine,
    registeredBy:
      machine.registeredBy ?? resolveAuditActorUserRef(operatorRegisterLog),
    allocatedBy:
      machine.allocatedBy ?? resolveAuditActorUserRef(superadminAllocateLog),
  }
}

function MachineDetailModalContent({
  machine,
  barangayName,
  onClose,
}: {
  machine: SuperadminMachine
  barangayName?: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  const { data: batches = [], isLoading: isBatchesLoading } = useMachineBatches(machine.id)
  const { data: machineLogs = [] } = useMachineAuditLogs(machine.id)
  const deleteMachineMutation = useDeleteMachine()

  const hydratedMachine = useMemo<SuperadminMachine>(
    () => hydrateMachineActors(machine, machineLogs),
    [machine, machineLogs]
  )

  const allocated = isMachineAllocated(hydratedMachine)
  const resolvedBarangay = allocated
    ? barangayName || hydratedMachine.barangay?.name || hydratedMachine.barangayId || '--'
    : 'Not Allocated'

  useDialogFocus({
    isOpen: !showDeleteConfirm,
    dialogRef,
    onClose,
  })

  const handleConfirmDelete = async () => {
    try {
      await deleteMachineMutation.mutateAsync(hydratedMachine.id)
      toast.success(`Machine ${hydratedMachine.id} deleted`)
      setShowDeleteConfirm(false)
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete machine')
    }
  }

  const handleExport = async (format: 'pdf' | 'csv') => {
    setIsExporting(true)
    try {
      const [freshBatches, freshLogs, freshMachines] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: superadminKeys.machineBatches(machine.id),
          queryFn: () => superadminApi.listMachineBatches(machine.id),
          staleTime: 0,
        }),
        queryClient.fetchQuery({
          queryKey: superadminKeys.machineLogs(machine.id),
          queryFn: () => superadminApi.listMachineAuditLogs(machine.id),
          staleTime: 0,
        }),
        queryClient.fetchQuery({
          queryKey: superadminKeys.machines,
          queryFn: superadminApi.listMachines,
          staleTime: 0,
        }),
      ])

      const freshBase = freshMachines.find((m) => m.id === machine.id) ?? machine
      const freshHydrated = hydrateMachineActors(freshBase, freshLogs)
      const freshAllocated = isMachineAllocated(freshHydrated)
      const freshBarangay = freshAllocated
        ? barangayName || freshHydrated.barangay?.name || freshHydrated.barangayId || '--'
        : 'Not Allocated'

      if (format === 'pdf') {
        exportSingleMachinePdf({
          machine: freshHydrated,
          batches: freshBatches,
          barangayName: freshBarangay,
        })
        toast.success('Machine report exported as PDF')
      } else {
        exportSingleMachineCsv({
          machine: freshHydrated,
          batches: freshBatches,
          barangayName: freshBarangay,
        })
        toast.success('Machine report exported as Spreadsheet (CSV)')
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to export machine report'
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Machine Information"
      >
        <div
          className="fixed inset-0"
          onClick={() => !showDeleteConfirm && onClose()}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={showDeleteConfirm}
          tabIndex={-1}
          className="relative w-full max-w-210 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-5 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-base font-bold text-foreground truncate">
                Machine Details
              </h2>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  allocated
                    ? 'bg-[#E4F4D6] text-[#3D7826]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {allocated ? 'Allocated' : 'Not Allocated'}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <div className="px-5 sm:px-8 pt-6 pb-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Machine ID
                </span>
                <div
                  title={machine.id}
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate select-all"
                >
                  {machine.id}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Machine MAC Address
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate select-all">
                  {machine.macAddress}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Machine Name
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground font-medium truncate">
                  {getMachineDisplayName(hydratedMachine)}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Status
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center justify-between gap-2 text-xs text-foreground truncate">
                  <span>{allocated ? `Allocated (${resolvedBarangay})` : 'Not Allocated'}</span>
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Registered By
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate">
                  {getMachineRegisteredByName(hydratedMachine)}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Allocated By
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate">
                  {getMachineAllocatedByName(hydratedMachine)}
                </div>
              </div>

              <div className="sm:col-span-2 min-w-0">
                <span className="block text-xs font-bold text-foreground mb-1.5">
                  Date Created
                </span>
                <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-text-email truncate">
                  {formatDate(machine.createdAt)}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-foreground">
                  Compost Batches ({batches.length})
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-[16px] border border-border bg-transparent divide-y divide-border">
                {isBatchesLoading ? (
                  <div className="p-4 text-xs text-text-email text-center">
                    Loading compost batches...
                  </div>
                ) : batches.length === 0 ? (
                  <div className="p-5 text-xs text-text-email text-center">
                    No compost batches have been created on this machine yet.
                  </div>
                ) : (
                  batches.map((batch) => {
                    const isCompleted =
                      Boolean(batch.completionDate) ||
                      batch.status?.toLowerCase() === 'completed'
                    return (
                      <div
                        key={batch.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{batch.id}</p>
                          <p className="text-[11px] text-text-email">
                            Started {formatDate(batch.startDate)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isCompleted
                              ? 'bg-[#E4F4D6] text-[#3D7826]'
                              : 'bg-brand-100 text-brand-700'
                          }`}
                        >
                          {isCompleted ? 'Completed' : 'In progress'}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={deleteMachineMutation.isPending}
                className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-[#F8C1C4] bg-transparent px-4 text-xs font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>

              <ExportDropdown
                isExporting={isExporting}
                onExportPdf={() => handleExport('pdf')}
                onExportSheets={() => handleExport('csv')}
              />
            </div>
          </div>
        </div>
      </div>

      <TypedConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete Machine?"
        message={
          <>
            Machine{' '}
            <span className="font-semibold text-foreground">{machine.id}</span> (
            {machine.macAddress}) will be removed from the system, and{' '}
            <span className="font-semibold text-destructive">
              this action cannot be undone
            </span>
            .
          </>
        }
        keyword="delete"
        confirmLabel="Yes, delete"
        processingLabel="Deleting..."
        tone="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function MachineDetailModal({
  isOpen,
  machine,
  barangayName,
  onClose,
}: MachineDetailModalProps) {
  if (!isOpen || !machine) return null
  return (
    <MachineDetailModalContent
      key={machine.id}
      machine={machine}
      barangayName={barangayName}
      onClose={onClose}
    />
  )
}
