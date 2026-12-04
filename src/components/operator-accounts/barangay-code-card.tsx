import { useState } from 'react'
import { Copy, Check, RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/ui/skeleton'
import { RenewBarangayCodeModal } from './renew-barangay-code-modal'

interface BarangayCodeCardProps {
  code: string
  name?: string
  isLoading?: boolean
  onRotate?: () => Promise<boolean>
  isRotating?: boolean
}

export function BarangayCodeCard({
  code,
  name = 'Assigned Barangay',
  isLoading = false,
  onRotate,
  isRotating = false,
}: BarangayCodeCardProps) {
  const [copied, setCopied] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const handleCopy = async () => {
    if (!code || isConfirmOpen) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success('Code copied')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Failed to copy code')
    }
  }

  return (
    <>
      <article
        className="flex items-center justify-between gap-2 rounded-[20px] bg-white p-4 xl:p-4 2xl:p-5 shadow-card transition-shadow cursor-pointer sm:cursor-default"
        onClick={() => void handleCopy()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            void handleCopy()
          }
        }}
        aria-label={code ? `Copy ${name} code: ${code}` : `${name} code`}
      >
        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <p className="text-xs font-medium leading-[140%] text-foreground truncate">
            {name} Code
          </p>
          {isLoading && !code ? (
            <Skeleton className="h-7 w-24 rounded" />
          ) : (
            <p className="text-xl sm:text-2xl 2xl:text-[29px] font-bold leading-none tracking-wide text-foreground truncate">
              {code || '—'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onRotate && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setIsConfirmOpen(true)
              }}
              disabled={isRotating || isLoading}
              aria-label="Renew barangay code"
              title="Renew barangay code"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-white text-text-email shadow-xs transition-all hover:bg-[#F2F1EB] hover:text-foreground active:scale-98 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RotateCw className={`h-3.5 w-3.5 ${isRotating ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              void handleCopy()
            }}
            disabled={!code}
            aria-label="Copy barangay code"
            className="hidden sm:flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-2.5 2xl:px-3.5 text-xs font-semibold text-foreground shadow-xs transition-all hover:bg-[#F2F1EB] active:scale-98 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-positive" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-text-email" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </article>

      {onRotate && (
        <RenewBarangayCodeModal
          isOpen={isConfirmOpen}
          code={code}
          barangayName={name}
          isSubmitting={isRotating}
          onClose={() => setIsConfirmOpen(false)}
          onConfirm={onRotate}
        />
      )}
    </>
  )
}
