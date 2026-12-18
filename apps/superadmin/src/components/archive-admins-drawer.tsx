import { useMemo, useRef, useState, type ClipboardEvent } from 'react'
import {
  Archive,
  CheckCheck,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { formatDate, getInitials } from '@sagana/shared/lib/utils'
import { sanitizeNoEmoji } from '@/lib/input-validation'
import { getAdminDisplayName, type AdminAccount } from '@/types/admin'
import { ActionConfirmModal, TypedConfirmModal } from './confirm-modals'

interface ArchiveAdminsDrawerProps {
  isOpen: boolean
  archivedAdmins: AdminAccount[]
  isLoading?: boolean
  onClose: () => void
  onRestore: (admins: AdminAccount[]) => Promise<void>
  onDelete: (admins: AdminAccount[]) => Promise<void>
}

interface ConfirmState {
  type: 'restore' | 'delete'
  admins: AdminAccount[]
}

export function ArchiveAdminsDrawer({
  isOpen,
  archivedAdmins,
  isLoading = false,
  onClose,
  onRestore,
  onDelete,
}: ArchiveAdminsDrawerProps) {
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const handleClose = () => {
    setSearch('')
    setSelectedIds([])
    setConfirmState(null)
    onClose()
  }

  useDialogFocus({
    isOpen: isOpen && !confirmState,
    dialogRef: panelRef,
    onClose: handleClose,
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return archivedAdmins
    return archivedAdmins.filter((admin) => {
      const name = getAdminDisplayName(admin).toLowerCase()
      return (
        name.includes(q) ||
        admin.email.toLowerCase().includes(q) ||
        admin.id.toLowerCase().includes(q)
      )
    })
  }, [archivedAdmins, search])

  if (!isOpen) return null

  const validSelectedIds = selectedIds.filter((id) =>
    filtered.some((item) => item.id === id)
  )
  const isAllSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length
  const selectedAdmins = filtered.filter((item) =>
    validSelectedIds.includes(item.id)
  )

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(filtered.map((item) => item.id))
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmState) return
    try {
      setIsProcessing(true)
      if (confirmState.type === 'restore') {
        await onRestore(confirmState.admins)
      } else {
        await onDelete(confirmState.admins)
      }
      setSelectedIds([])
      setConfirmState(null)
    } finally {
      setIsProcessing(false)
    }
  }

  const singleAdminName =
    confirmState && confirmState.admins.length === 1
      ? getAdminDisplayName(confirmState.admins[0])
      : null

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Archived Admin Accounts"
      >
        <div
          className="fixed inset-0"
          onClick={isProcessing || confirmState ? undefined : handleClose}
          aria-hidden="true"
        />

        <aside
          ref={panelRef}
          inert={Boolean(confirmState)}
          tabIndex={-1}
          className="relative z-10 flex h-full w-full max-w-125 flex-col bg-[#F8F7F2] shadow-2xl animate-in slide-in-from-right duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 sm:px-7 py-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <Archive className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Archived Admin Accounts
                </h2>
                <p className="text-[11px] text-text-email">
                  {archivedAdmins.length} suspended{' '}
                  {archivedAdmins.length === 1 ? 'account' : 'accounts'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Close archives drawer"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <div className="px-5 sm:px-7 pt-4 pb-3 space-y-3 border-b border-border/60">
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(sanitizeNoEmoji(e.target.value))}
                onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                  e.preventDefault()
                  setSearch(sanitizeNoEmoji(e.clipboardData.getData('text')))
                }}
                placeholder="Search archived admin name or email..."
                aria-label="Search archived admin accounts"
                className="h-11 w-full rounded-[14px] border border-border bg-white pl-4 pr-10 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear archive search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-text-email hover:bg-black/5 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-email" />
              )}
            </div>

            {filtered.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-foreground hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-primary" />
                  <span>{isAllSelected ? 'Deselect all' : 'Select all'}</span>
                </button>

                {selectedAdmins.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-text-email">
                      {selectedAdmins.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({ type: 'restore', admins: selectedAdmins })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-primary px-3 text-xs font-semibold text-white hover:bg-[#627515] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({ type: 'delete', admins: selectedAdmins })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-destructive px-3 text-xs font-semibold text-white hover:bg-[#B42318] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-4 space-y-3">
            {isLoading ? (
              <p className="py-12 text-center text-xs text-text-email">
                Loading archived accounts...
              </p>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <Archive className="h-8 w-8 text-text-secondary mb-2" />
                <p className="text-sm font-medium text-foreground">
                  {search ? 'No matching archived accounts' : 'No archived admin accounts'}
                </p>
                <p className="text-xs text-text-email mt-1">
                  {search
                    ? 'Try adjusting your search query.'
                    : 'Suspended admin accounts will appear here.'}
                </p>
              </div>
            ) : (
              filtered.map((admin) => {
                const name = getAdminDisplayName(admin)
                const initials = getInitials(name, 'AD')
                const isSelected = validSelectedIds.includes(admin.id)

                return (
                  <div
                    key={admin.id}
                    className={`rounded-[20px] border p-4 transition-all ${
                      isSelected
                        ? 'border-primary bg-white shadow-xs'
                        : 'border-border bg-white/60 hover:border-[#CAC9C2]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(admin.id)}
                          aria-label={`Select ${name}`}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-primary cursor-pointer"
                        />
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-foreground truncate">
                            {name}
                          </p>
                          <p className="text-[11px] text-text-email truncate">
                            {admin.email}
                          </p>
                          <p className="text-[11px] text-text-secondary mt-1">
                            Archived {formatDate(admin.archivedAt || admin.createdAt)}
                          </p>
                        </div>
                      </label>

                      {selectedAdmins.length === 0 && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({ type: 'restore', admins: [admin] })
                            }
                            aria-label={`Restore ${name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-border bg-white px-2.5 text-[11px] font-semibold text-primary hover:bg-[#E4F4D6]/40 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({ type: 'delete', admins: [admin] })
                            }
                            aria-label={`Delete ${name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#F8C1C4] bg-white px-2.5 text-[11px] font-semibold text-[#D92D20] hover:bg-[#FFEAEB] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </aside>
      </div>

      <ActionConfirmModal
        isOpen={confirmState?.type === 'restore'}
        title={
          singleAdminName
            ? 'Restore Admin Account?'
            : `Restore ${confirmState?.admins.length ?? 0} Admin Accounts?`
        }
        message={
          singleAdminName ? (
            <>
              Are you sure you want to restore{' '}
              <span className="font-semibold text-foreground">{singleAdminName}</span>?
              Their account will be reactivated and returned to the main admin table.
            </>
          ) : (
            'Are you sure you want to restore the selected accounts? They will be reactivated and returned to the main admin table.'
          )
        }
        confirmLabel="Yes, restore"
        cancelLabel="Cancel"
        processingLabel="Restoring..."
        icon={RotateCcw}
        isLoading={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />

      <TypedConfirmModal
        isOpen={confirmState?.type === 'delete'}
        title={
          singleAdminName
            ? 'Permanently Delete Admin?'
            : `Permanently Delete ${confirmState?.admins.length ?? 0} Admins?`
        }
        message={
          singleAdminName ? (
            <>
              <span className="font-semibold text-foreground">{singleAdminName}</span>
              &apos;s account will be permanently deleted, and{' '}
              <span className="font-semibold text-destructive">
                this action cannot be undone
              </span>
              .
            </>
          ) : (
            <>
              The selected accounts will be permanently deleted, and{' '}
              <span className="font-semibold text-destructive">
                this action cannot be undone
              </span>
              .
            </>
          )
        }
        keyword="delete"
        confirmLabel="Yes, delete"
        cancelLabel="Cancel"
        processingLabel="Deleting..."
        tone="danger"
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </>
  )
}
