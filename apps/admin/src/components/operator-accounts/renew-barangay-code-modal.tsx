import { useEffect } from 'react'
import { Loader2, RotateCw } from 'lucide-react'

interface RenewBarangayCodeModalProps {
  isOpen: boolean
  code: string
  barangayName: string
  isSubmitting: boolean
  onClose: () => void
  onConfirm: () => Promise<boolean>
}

export function RenewBarangayCodeModal({
  isOpen,
  code,
  barangayName,
  isSubmitting,
  onClose,
  onConfirm,
}: RenewBarangayCodeModalProps) {
  useEffect(() => {
    if (!isOpen || isSubmitting) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const hasExistingCode = Boolean(code)

  const handleConfirm = async () => {
    const succeeded = await onConfirm()
    if (succeeded) {
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="renew-barangay-code-title"
    >
      <div
        className="fixed inset-0"
        onClick={isSubmitting ? undefined : onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-[420px] rounded-[20px] sm:rounded-[24px] bg-white p-5 sm:p-6 shadow-2xl border border-border animate-in zoom-in-95 duration-200">
        <div className="flex justify-center mb-3.5">
          <div className="flex h-13 w-13 items-center justify-center rounded-full bg-[#F2F5E8] text-primary border border-[#D4DFAC]">
            <RotateCw className="h-6 w-6" />
          </div>
        </div>

        <h3
          id="renew-barangay-code-title"
          className="text-center text-[18px] font-semibold text-[#333333]"
        >
          {hasExistingCode ? 'Renew Barangay Code?' : 'Generate Barangay Code?'}
        </h3>

        <p className="mt-2 text-center text-[13px] leading-relaxed text-[#666666]">
          {hasExistingCode ? (
            <>
              This will generate a new code for{' '}
              <span className="font-medium text-[#333333]">{barangayName}</span> and immediately
              deactivate{' '}
              <span className="font-semibold text-[#333333] tracking-wide">{code}</span>.
              Existing operators remain connected, while new sign-ups must use the new code.
            </>
          ) : (
            <>
              Generate an invite code for{' '}
              <span className="font-medium text-[#333333]">{barangayName}</span> so new operators
              can join this barangay.
            </>
          )}
        </p>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 h-11 sm:h-[46px] rounded-[14px] border border-border bg-white text-[13px] font-medium text-[#555555] hover:bg-[#F7F6F1] transition-all cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
            className="flex-1 h-11 sm:h-[46px] rounded-[14px] bg-primary hover:bg-[#627515] active:bg-[#536312] text-[13px] font-medium text-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{hasExistingCode ? 'Renewing...' : 'Generating...'}</span>
              </>
            ) : (
              <span>{hasExistingCode ? 'Renew Code' : 'Generate Code'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
