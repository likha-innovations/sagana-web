import { useMemo, useRef } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { useMachines } from '@/hooks/use-machines'
import {
  type CompostBatch,
  formatBatchDate,
  getDaysComposting,
} from '@/types/batch'
import type { Machine } from '@/types/machine'
import {
  MachineSensorsSection,
  type MachineBatchSummary,
} from '@/components/machines/machine-sensors-section'

interface CompostBatchInfoModalProps {
  isOpen: boolean
  batch: CompostBatch | null
  onClose: () => void
}

function CompostBatchInfoModalContent({
  batch,
  onClose,
}: {
  batch: CompostBatch
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const { data: machinesData } = useMachines({ pageSize: 1000 })

  useDialogFocus({
    isOpen: true,
    dialogRef,
    onClose,
  })

  const days = useMemo(() => getDaysComposting(batch), [batch])

  const startDateFormatted = useMemo(
    () => (batch.startDate ? formatBatchDate(batch.startDate) : '—'),
    [batch.startDate]
  )

  const endDateFormatted = useMemo(
    () => (batch.completionDate ? formatBatchDate(batch.completionDate) : 'In progress'),
    [batch.completionDate]
  )

  const isBatchActive = Boolean(
    !batch.completionDate && batch.status?.toLowerCase() !== 'completed'
  )

  const matchedMachine = useMemo<Machine | null>(() => {
    const list = machinesData?.data || []
    return (
      list.find(
        (m) =>
          m.id === batch.machineId ||
          (batch.machineName &&
            m.name.toLowerCase() === batch.machineName.toLowerCase())
      ) ?? null
    )
  }, [batch.machineId, batch.machineName, machinesData])

  const machineName = batch.machineName || matchedMachine?.name || 'Composter 01'
  const initialWeight =
    batch.totalWeight && batch.totalWeight > 0
      ? `${batch.totalWeight} kg`
      : 'Not recorded (kg)'
  const finalWeight =
    batch.finalWeight && batch.finalWeight > 0
      ? `${batch.finalWeight} kg`
      : 'Pending (kg)'

  const sensorMachine: Machine = matchedMachine ?? {
    id: batch.machineId,
    barangayId: '',
    macAddress: '',
    name: machineName,
    status: isBatchActive ? 'online' : 'offline',
    wifiSsid: null,
    lastSeen: null,
    createdAt: batch.startDate,
    removedAt: null,
  }

  const batchSummary: MachineBatchSummary = {
    id: batch.id,
    startDate: startDateFormatted,
    status: isBatchActive ? 'In progress' : 'Completed',
  }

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
        className="relative w-full max-w-290 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between px-5 sm:px-8 py-5 border-b border-border">
          <h2 className="text-base font-bold text-foreground">
            Compost Batch Information
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4.5 w-4.5 stroke-[2.2]" />
          </button>
        </div>

        <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
          <div className="lg:col-span-5 lg:border-r lg:border-border lg:pr-7 flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Batch ID
              </label>
              <div className="h-11 w-full rounded-[14px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground font-medium">
                {batch.id}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Composting duration
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {days} days
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Machine used
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email truncate">
                  {machineName}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Initial feedstock weight
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {initialWeight}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Final batch weight
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {finalWeight}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Started on
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {startDateFormatted}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Ended on
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {endDateFormatted}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col min-w-0">
            <label className="block text-xs font-bold text-foreground mb-1">
              Sensor readings
            </label>
            <MachineSensorsSection
              machine={sensorMachine}
              batch={batchSummary}
              isOpen={true}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function CompostBatchInfoModal({
  isOpen,
  batch,
  onClose,
}: CompostBatchInfoModalProps) {
  if (!isOpen || !batch) return null
  return (
    <CompostBatchInfoModalContent
      key={batch.id}
      batch={batch}
      onClose={onClose}
    />
  )
}
