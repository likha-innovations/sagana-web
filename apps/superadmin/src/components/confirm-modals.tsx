import { useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, type LucideIcon } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { sanitizeNoEmoji } from '@/lib/input-validation'

export interface ActionConfirmModalProps {
  isOpen: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  processingLabel?: string
  tone?: 'primary' | 'danger' | 'warning'
  icon?: LucideIcon
  isLoading?: boolean
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export function ActionConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  processingLabel = 'Processing...',
  tone = 'primary',
  icon: Icon,
  isLoading: externalLoading,
  onConfirm,
  onCancel,
}: ActionConfirmModalProps) {
  const [internalLoading, setInternalLoading] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const isBusy = externalLoading ?? internalLoading

  useDialogFocus({
    isOpen,
    dialogRef,
    onClose: () => {
      if (!isBusy) onCancel()
    },
  })

  if (!isOpen) return null

  const ResolvedIcon = Icon ?? (tone === 'danger' ? AlertTriangle : CheckCircle2)
  const iconBoxClasses =
    tone === 'danger'
      ? 'bg-[#FFEAEB] text-[#D92D20] border-[#F8C1C4]'
      : tone === 'warning'
        ? 'bg-[#FEF3C7] text-[#B45309] border-[#F3D79B]'
        : 'bg-[#E4F4D6] text-[#3D7826] border-[#BCE6A3]'

  const confirmBtnClasses =
    tone === 'danger'
      ? 'bg-[#D92D20] hover:bg-[#B42318] active:bg-[#912018]'
      : 'bg-primary hover:bg-[#627515] active:bg-[#536312]'

  const handleConfirmClick = async () => {
    try {
      setInternalLoading(true)
      await onConfirm()
    } finally {
      setInternalLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={isBusy ? undefined : onCancel}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target === dialogRef.current && !isBusy) {
            e.preventDefault()
            void handleConfirmClick()
          }
        }}
        className="relative w-full max-w-[420px] rounded-[20px] sm:rounded-[24px] bg-white p-5 sm:p-6 shadow-2xl border border-border animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex justify-center mb-3.5">
          <div className={`flex h-13 w-13 items-center justify-center rounded-full border ${iconBoxClasses}`}>
            <ResolvedIcon className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <h3 className="text-center text-[18px] font-semibold text-[#333333]">
          {title}
        </h3>

        <div className="mt-2 text-center text-[13px] leading-relaxed text-[#666666]">
          {message}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="flex-1 h-11 sm:h-[46px] rounded-[14px] border border-border bg-white text-[13px] font-medium text-[#555555] hover:bg-[#F7F6F1] transition-all cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={() => void handleConfirmClick()}
            disabled={isBusy}
            className={`flex-1 h-11 sm:h-[46px] rounded-[14px] text-[13px] font-medium text-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 ${confirmBtnClasses}`}
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{processingLabel}</span>
              </>
            ) : (
              <span>{confirmLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export interface TypedConfirmModalProps {
  isOpen: boolean
  title: string
  message: ReactNode
  keyword: string
  confirmLabel: string
  cancelLabel?: string
  processingLabel?: string
  tone?: 'primary' | 'danger'
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

function TypedConfirmModalContent({
  title,
  message,
  keyword,
  confirmLabel,
  cancelLabel = 'Cancel',
  processingLabel = 'Processing...',
  tone = 'danger',
  onConfirm,
  onCancel,
}: Omit<TypedConfirmModalProps, 'isOpen'>) {
  const [typed, setTyped] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    isOpen: true,
    dialogRef,
    onClose: () => {
      if (!isSubmitting) onCancel()
    },
  })

  const isMatched = typed.trim().toLowerCase() === keyword.toLowerCase()

  const handleConfirm = async () => {
    if (!isMatched || isSubmitting) return
    try {
      setIsSubmitting(true)
      await onConfirm()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={isSubmitting ? undefined : onCancel}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-[420px] rounded-[20px] sm:rounded-[24px] bg-white p-5 sm:p-6 shadow-2xl border border-border animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex justify-center mb-3.5">
          <div
            className={`flex h-13 w-13 items-center justify-center rounded-full border ${
              tone === 'danger'
                ? 'bg-[#FFEAEB] text-[#D92D20] border-[#F8C1C4]'
                : 'bg-[#E4F4D6] text-[#3D7826] border-[#BCE6A3]'
            }`}
          >
            {tone === 'danger' ? (
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
        </div>

        <h3 className="text-center text-[18px] font-semibold text-[#333333]">
          {title}
        </h3>

        <div className="mt-2 text-center text-[13px] leading-relaxed text-[#666666]">
          {message}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleConfirm()
          }}
        >
          <div className="mt-4">
            <label
              htmlFor="typed-confirm-input"
              className="block text-xs font-normal text-[#666666] mb-1.5"
            >
              Type{' '}
              <code className="mx-0.5 rounded-md border border-border bg-[#F3F2EC] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {keyword}
              </code>{' '}
              to continue
            </label>
            <input
              id="typed-confirm-input"
              type="text"
              value={typed}
              onChange={(e) => setTyped(sanitizeNoEmoji(e.target.value))}
              placeholder={keyword}
              disabled={isSubmitting}
              className="h-11 w-full rounded-[14px] border border-border bg-transparent px-4 text-xs text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="flex-1 h-11 sm:h-[46px] rounded-[14px] border border-border bg-white text-[13px] font-medium text-[#555555] hover:bg-[#F7F6F1] transition-all cursor-pointer disabled:opacity-50"
            >
              {cancelLabel}
            </button>

            <button
              type="submit"
              disabled={!isMatched || isSubmitting}
              className={`flex-1 h-11 sm:h-[46px] rounded-[14px] text-[13px] font-medium text-white shadow-xs transition-all flex items-center justify-center gap-2 ${
                !isMatched || isSubmitting
                  ? 'bg-text-secondary cursor-not-allowed opacity-70'
                  : tone === 'danger'
                    ? 'bg-[#D92D20] hover:bg-[#B42318] active:bg-[#912018] cursor-pointer'
                    : 'bg-primary hover:bg-[#627515] active:bg-[#536312] cursor-pointer'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{processingLabel}</span>
                </>
              ) : (
                <span>{confirmLabel}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function TypedConfirmModal({
  isOpen,
  ...rest
}: TypedConfirmModalProps) {
  if (!isOpen) return null
  return <TypedConfirmModalContent {...rest} />
}
