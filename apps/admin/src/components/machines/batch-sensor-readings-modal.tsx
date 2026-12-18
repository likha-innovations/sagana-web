import { useRef } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import type { Machine } from '@/types/machine'
import {
  MachineSensorsSection,
  type MachineBatchSummary,
} from './machine-sensors-section'

interface BatchSensorReadingsModalProps {
  machine: Machine
  batch: MachineBatchSummary | null
  onClose: () => void
}

export function BatchSensorReadingsModal({
  machine,
  batch,
  onClose,
}: BatchSensorReadingsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    isOpen: Boolean(batch),
    dialogRef,
    onClose,
  })

  if (!batch) return null

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Sensor readings for batch ${batch.id}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-230 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-5 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Back to compost batches"
            >
              <ChevronLeft className="h-4.5 w-4.5 stroke-[2.2]" />
            </button>

            <div className="min-w-0">
              <h2 className="text-base font-bold text-foreground truncate">
                {batch.id}
              </h2>
              <p className="text-xs text-text-email mt-0.5 truncate">
                Started {batch.startDate}
              </p>
            </div>
          </div>

          {batch.status === 'In progress' ? (
            <span className="inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold bg-brand-100 text-brand-700">
              In progress
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold bg-[#E4F4D6] text-[#3D7826]">
              Completed
            </span>
          )}
        </div>

        <div className="px-5 sm:px-8 pt-5 pb-6 sm:pb-8">
          <MachineSensorsSection
            machine={machine}
            batch={batch}
            isOpen={true}
          />
        </div>
      </div>
    </div>
  )
}
