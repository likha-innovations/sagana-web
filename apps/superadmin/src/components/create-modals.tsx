import { useRef, useState, type ClipboardEvent, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import {
  useCreateAdmin,
  useCreateBarangay,
  useRegisterMachine,
} from '@/hooks/use-superadmin'
import {
  isValidEmail,
  isValidMacAddress,
  normalizeMacAddress,
  sanitizeMacAddressInput,
  sanitizeNoEmoji,
} from '@/lib/input-validation'
import type { BarangayOption } from '@/types/admin'
import { ActionConfirmModal, TypedConfirmModal } from './confirm-modals'
import { SearchableBarangayDropdown } from './searchable-barangay-dropdown'

interface CreateBarangayModalProps {
  isOpen: boolean
  onClose: () => void
}

function CreateBarangayModalContent({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const createBarangayMutation = useCreateBarangay()

  const [name, setName] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)

  const isSubmitting = createBarangayMutation.isPending
  const trimmedName = name.trim()
  const isValid = trimmedName.length > 0 && trimmedName.length <= 120

  useDialogFocus({
    isOpen: !showConfirm,
    dialogRef,
    onClose: () => {
      if (!isSubmitting && !showConfirm) onClose()
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValid) {
      toast.error('Please enter a valid barangay name (max 120 characters)')
      return
    }
    setShowConfirm(true)
  }

  const handleConfirmCreate = async () => {
    try {
      const result = await createBarangayMutation.mutateAsync({
        name: trimmedName,
        status: 'active',
      })
      setShowConfirm(false)
      toast.success(`Barangay "${result.name}" created`)
      onClose()
    } catch (err: unknown) {
      setShowConfirm(false)
      toast.error(
        err instanceof Error ? err.message : 'Failed to create barangay'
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
          onClick={isSubmitting || showConfirm ? undefined : onClose}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={showConfirm}
          tabIndex={-1}
          className="relative w-full max-w-135 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
            <h2 className="text-base font-bold text-foreground">
              Create Barangay
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-5"
          >
            <div>
              <label
                htmlFor="modal-barangay-name"
                className="block text-xs font-bold text-foreground mb-1.5"
              >
                Barangay Name
              </label>
              <input
                id="modal-barangay-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(sanitizeNoEmoji(e.target.value))}
                onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                  e.preventDefault()
                  setName(sanitizeNoEmoji(e.clipboardData.getData('text')))
                }}
                placeholder="Barangay 181"
                className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-11 rounded-[14px] border border-border bg-transparent px-5 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isValid || isSubmitting}
                className="h-11 rounded-[14px] bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ActionConfirmModal
        isOpen={showConfirm}
        title="Create Barangay?"
        message={
          <>
            Are you sure you want to register{' '}
            <span className="font-semibold text-foreground">{trimmedName}</span>?
          </>
        }
        confirmLabel="Yes, create"
        cancelLabel="Cancel"
        processingLabel="Creating..."
        isLoading={isSubmitting}
        onConfirm={handleConfirmCreate}
        onCancel={() => setShowConfirm(false)}
      />
    </>
  )
}

export function CreateBarangayModal({ isOpen, onClose }: CreateBarangayModalProps) {
  if (!isOpen) return null
  return <CreateBarangayModalContent onClose={onClose} />
}

interface CreateAdminModalProps {
  isOpen: boolean
  barangays: BarangayOption[]
  isLoadingBarangays: boolean
  onClose: () => void
}

function CreateAdminModalContent({
  barangays,
  isLoadingBarangays,
  onClose,
}: Omit<CreateAdminModalProps, 'isOpen'>) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const createAdminMutation = useCreateAdmin()

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [barangayId, setBarangayId] = useState('')
  const [createMore, setCreateMore] = useState(false)
  const [createdCount, setCreatedCount] = useState(0)
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  const isSubmitting = createAdminMutation.isPending

  const trimmedFirst = firstName.trim()
  const trimmedLast = lastName.trim()
  const trimmedEmail = email.trim()

  const isFormValid =
    trimmedFirst.length > 0 &&
    trimmedLast.length > 0 &&
    isValidEmail(trimmedEmail) &&
    Boolean(barangayId)

  useDialogFocus({
    isOpen: !showConfirmModal,
    dialogRef,
    onClose: () => {
      if (!isSubmitting && !showConfirmModal) onClose()
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isFormValid) return
    setShowConfirmModal(true)
  }

  const handleConfirmCreate = async () => {
    try {
      const result = await createAdminMutation.mutateAsync({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        email: trimmedEmail,
        barangayId,
      })

      setShowConfirmModal(false)
      toast.success(
        result.emailSent
          ? `Admin account created and invite email sent to ${result.user.email}`
          : `Admin account created for ${result.user.email}`
      )

      if (createMore) {
        setCreatedCount((prev) => prev + 1)
        setFirstName('')
        setLastName('')
        setEmail('')
        setBarangayId('')
      } else {
        onClose()
      }
    } catch (err: unknown) {
      setShowConfirmModal(false)
      toast.error(
        err instanceof Error ? err.message : 'Failed to create admin account'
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
          onClick={isSubmitting || showConfirmModal ? undefined : onClose}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={showConfirmModal}
          tabIndex={-1}
          className="relative w-full max-w-165 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
            <h2 className="text-base font-bold text-foreground">
              Create Admin Account
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="modal-admin-first-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  First Name
                </label>
                <input
                  id="modal-admin-first-name"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(sanitizeNoEmoji(e.target.value))}
                  onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                    e.preventDefault()
                    setFirstName(sanitizeNoEmoji(e.clipboardData.getData('text')))
                  }}
                  placeholder="Juan"
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-admin-last-name"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Last Name
                </label>
                <input
                  id="modal-admin-last-name"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(sanitizeNoEmoji(e.target.value))}
                  onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                    e.preventDefault()
                    setLastName(sanitizeNoEmoji(e.clipboardData.getData('text')))
                  }}
                  placeholder="Dela Cruz"
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="modal-admin-email"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="modal-admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(sanitizeNoEmoji(e.target.value))}
                  onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                    e.preventDefault()
                    setEmail(sanitizeNoEmoji(e.clipboardData.getData('text')))
                  }}
                  placeholder="admin@example.com"
                  className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-admin-barangay"
                  className="block text-xs font-bold text-foreground mb-1.5"
                >
                  Barangay (Caloocan City)
                </label>
                <SearchableBarangayDropdown
                  id="modal-admin-barangay"
                  value={barangayId}
                  onChange={setBarangayId}
                  barangays={barangays}
                  isLoading={isLoadingBarangays}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createMore}
                  onChange={(e) => setCreateMore(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
                />
                <span>Create more</span>
              </label>

              <div className="flex flex-wrap items-center gap-3 ml-auto">
                {createdCount > 0 && (
                  <span
                    role="status"
                    className="text-xs font-semibold text-[#3D7826]"
                  >
                    {createdCount} admin(s) have been created
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="h-11 rounded-[14px] border border-border bg-transparent px-5 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isFormValid || isSubmitting}
                  className="h-11 rounded-[14px] bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <TypedConfirmModal
        isOpen={showConfirmModal}
        title="Confirm Admin Creation"
        message={
          <>
            You are about to create an admin account for{' '}
            <span className="font-semibold text-foreground">
              {trimmedFirst} {trimmedLast}
            </span>{' '}
            ({trimmedEmail}).
          </>
        }
        keyword="confirm"
        confirmLabel="Confirm Create"
        processingLabel="Creating..."
        tone="primary"
        onConfirm={handleConfirmCreate}
        onCancel={() => setShowConfirmModal(false)}
      />
    </>
  )
}

export function CreateAdminModal({
  isOpen,
  barangays,
  isLoadingBarangays,
  onClose,
}: CreateAdminModalProps) {
  if (!isOpen) return null
  return (
    <CreateAdminModalContent
      barangays={barangays}
      isLoadingBarangays={isLoadingBarangays}
      onClose={onClose}
    />
  )
}

interface RegisterMachineModalProps {
  isOpen: boolean
  barangays: BarangayOption[]
  isLoadingBarangays?: boolean
  allocatedByName?: string
  onClose: () => void
}

function RegisterMachineModalContent({
  barangays,
  isLoadingBarangays,
  allocatedByName,
  onClose,
}: Omit<RegisterMachineModalProps, 'isOpen'>) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const registerMutation = useRegisterMachine()

  const [macAddress, setMacAddress] = useState('')
  const [barangayId, setBarangayId] = useState('')

  const isSubmitting = registerMutation.isPending
  const isMacValid = isValidMacAddress(macAddress)
  const isFormValid = isMacValid && Boolean(barangayId)

  useDialogFocus({
    isOpen: true,
    dialogRef,
    onClose: () => {
      if (!isSubmitting) onClose()
    },
  })

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isMacValid) {
      toast.error('Enter a valid MAC address (e.g. AA:BB:CC:DD:EE:FF)')
      return
    }
    if (!barangayId) {
      toast.error('Please select a barangay')
      return
    }

    const normalizedMac = normalizeMacAddress(macAddress)
    const selectedBarangay = barangays.find((b) => b.id === barangayId)

    try {
      const res = await registerMutation.mutateAsync({
        macAddress: normalizedMac,
        barangayId,
        barangayName: selectedBarangay?.name,
        allocatedByName,
      })
      toast.success(
        `Machine ${normalizedMac} registered and allocated to ${
          selectedBarangay?.name ?? barangayId
        }${res.pendingBackend ? ' (backend endpoint pending)' : ''}`
      )
      onClose()
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to register and allocate machine'
      )
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Register and Allocate Machine"
    >
      <div
        className="fixed inset-0"
        onClick={() => !isSubmitting && onClose()}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-125 rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between px-5 sm:px-8 py-5 border-b border-border">
          <h2 className="text-base font-bold text-foreground">
            Register and Allocate Machine
          </h2>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="flex h-9.5 w-9.5 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4.5 w-4.5 stroke-[2.2]" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="px-5 sm:px-8 pt-6 pb-8 space-y-4">
          <div>
            <label
              htmlFor="modal-machine-mac"
              className="block text-xs font-bold text-foreground mb-1.5"
            >
              MAC Address
            </label>
            <input
              id="modal-machine-mac"
              type="text"
              required
              autoFocus
              value={macAddress}
              onChange={(e) => setMacAddress(sanitizeMacAddressInput(e.target.value))}
              onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                e.preventDefault()
                setMacAddress(
                  sanitizeMacAddressInput(e.clipboardData.getData('text'))
                )
              }}
              placeholder="AA:BB:CC:DD:EE:FF"
              className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
            {macAddress.trim() && !isMacValid && (
              <p className="mt-1.5 text-[11px] text-destructive">
                Enter a 12-character hex MAC address (e.g. AA:BB:CC:DD:EE:FF).
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-machine-barangay"
              className="block text-xs font-bold text-foreground mb-1.5"
            >
              Barangay Allocation
            </label>
            <SearchableBarangayDropdown
              id="modal-machine-barangay"
              value={barangayId}
              onChange={setBarangayId}
              barangays={barangays}
              isLoading={isLoadingBarangays}
              placeholder="Select a SAGANA barangay..."
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-11 rounded-[14px] border border-border bg-transparent px-5 text-xs font-semibold text-foreground hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className="h-11 rounded-[14px] bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-[#627515] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Registering...' : 'Register & Allocate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function RegisterMachineModal({
  isOpen,
  barangays,
  isLoadingBarangays,
  allocatedByName,
  onClose,
}: RegisterMachineModalProps) {
  if (!isOpen) return null
  return (
    <RegisterMachineModalContent
      barangays={barangays}
      isLoadingBarangays={isLoadingBarangays}
      allocatedByName={allocatedByName}
      onClose={onClose}
    />
  )
}
