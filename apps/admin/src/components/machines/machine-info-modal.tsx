import { useMemo, useRef, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import {
  getMachineCurrentBatch,
  getMachineRegisteredBy,
  type Machine,
} from '@/types/machine'
import { useBatches } from '@/hooks/use-batches'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { formatDate } from '@sagana/shared/lib/utils'
import { Skeleton } from '@sagana/ui'
import { BatchSensorReadingsModal } from './batch-sensor-readings-modal'
import { type MachineBatchSummary } from './machine-sensors-section'

interface MachineInfoModalProps {
  isOpen: boolean
  machine: Machine | null
  onClose: () => void
}

function MachineInfoModalContent({
  machine,
  onClose,
}: {
  machine: Machine
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null)
  const { data: batchesData, isLoading: isBatchesLoading } = useBatches({ pageSize: 1000 })

  useDialogFocus({
    isOpen: !selectedBatchId,
    dialogRef,
    onClose,
  })

  const machineBatches = useMemo<MachineBatchSummary[]>(() => {
    const matched = (batchesData?.data || []).filter(
      (b) =>
        b.machineId === machine.id ||
        (b.machineName && b.machineName.toLowerCase() === machine.name.toLowerCase())
    )

    return matched
      .map((b) => ({
        id: b.id,
        startDate: formatDate(b.startDate),
        rawStartDate: Date.parse(b.startDate) || 0,
        status: (b.completionDate || b.status?.toLowerCase() === 'completed'
          ? 'Completed'
          : 'In progress') as MachineBatchSummary['status'],
      }))
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'In progress' ? -1 : 1
        return b.rawStartDate - a.rawStartDate
      })
      .map(({ id, startDate, status }) => ({ id, startDate, status }))
  }, [machine, batchesData])

  const selectedBatch = useMemo(
    () => machineBatches.find((b) => b.id === selectedBatchId) ?? null,
    [machineBatches, selectedBatchId]
  )

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div
          className="fixed inset-0"
          onClick={selectedBatch ? undefined : onClose}
          aria-hidden="true"
        />

        <div
          ref={dialogRef}
          inert={Boolean(selectedBatch)}
          tabIndex={-1}
          className="relative w-full max-w-290 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
        >
        <div className="flex items-center justify-between px-5 sm:px-8 py-5 border-b border-border">
          <h2 className="text-base font-bold text-foreground">
            Machine Information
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
                Machine name
              </label>
              <div className="h-11 w-full rounded-[14px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground font-medium">
                {machine.name}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Machine ID
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {machine.id}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Registered by
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email truncate">
                  {getMachineRegisteredBy(machine)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Date registered
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {formatDate(machine.createdAt)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Current batch
                </label>
                <div className="h-11 w-full rounded-[14px] border border-border bg-[#F5F5F3] px-4 flex items-center text-xs text-text-email">
                  {getMachineCurrentBatch(machine)?.stage || '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col min-w-0">
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <label className="block text-xs font-bold text-foreground">
                    Compost batches
                  </label>
                  <p className="text-[11px] text-text-email mt-0.5">
                    Select a batch to view its sensor readings
                  </p>
                </div>
                {!isBatchesLoading && machineBatches.length > 0 && (
                  <span className="text-[11px] text-text-email">
                    {machineBatches.length} {machineBatches.length === 1 ? 'batch' : 'batches'}
                  </span>
                )}
              </div>

              {isBatchesLoading ? (
                <div className="rounded-[18px] border border-border bg-transparent p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between gap-4">
                      <Skeleton className="h-4 w-28 rounded" />
                      <Skeleton className="h-4 w-24 rounded" />
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : machineBatches.length === 0 ? (
                <div className="flex-1 min-h-56 rounded-[18px] border border-border bg-transparent flex items-center justify-center py-6 px-4 text-center">
                  <p className="text-xs text-text-email">No compost batches yet</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 sm:hidden">
                    {machineBatches.map((batch) => (
                      <button
                        type="button"
                        key={batch.id}
                        onClick={() => setSelectedBatchId(batch.id)}
                        className="w-full text-left rounded-2xl border border-border bg-transparent p-4 space-y-2 hover:bg-black/3 active:bg-black/5 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">{batch.id}</span>
                          <div className="flex items-center gap-1.5">
                            {batch.status === 'In progress' ? (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-brand-100 text-brand-700">
                                In progress
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-[#E4F4D6] text-[#3D7826]">
                                Completed
                              </span>
                            )}
                            <ChevronRight className="h-4 w-4 text-text-email" aria-hidden="true" />
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-text-email">Date started</span>
                          <span className="text-xs text-foreground">{batch.startDate}</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="hidden sm:flex sm:flex-col flex-1 min-h-56 max-h-96 rounded-[18px] border border-border overflow-y-auto bg-transparent">
                    <table className="w-full border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-[#F8F7F2]">
                        <tr className="border-b border-border bg-transparent">
                          <th
                            scope="col"
                            className="w-[34%] py-3 px-4 text-xs font-bold text-foreground"
                          >
                            Batch ID
                          </th>
                          <th
                            scope="col"
                            className="w-[34%] py-3 px-4 text-xs font-bold text-foreground whitespace-nowrap"
                          >
                            Date started
                          </th>
                          <th
                            scope="col"
                            className="w-[24%] py-3 px-4 text-xs font-bold text-foreground"
                          >
                            Status
                          </th>
                          <th scope="col" className="w-[8%] py-3 pr-3">
                            <span className="sr-only">Open batch sensor readings</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {machineBatches.map((batch) => (
                          <tr
                            key={batch.id}
                            tabIndex={0}
                            onClick={() => setSelectedBatchId(batch.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setSelectedBatchId(batch.id)
                              }
                            }}
                            className="h-12 transition-colors hover:bg-black/4 cursor-pointer focus-visible:outline-none focus-visible:bg-black/5"
                          >
                            <td className="py-2.5 px-4 text-xs font-medium text-foreground truncate">
                              {batch.id}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-normal text-foreground whitespace-nowrap">
                              {batch.startDate}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              {batch.status === 'In progress' ? (
                                <span className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-brand-100 text-brand-700">
                                  In progress
                                </span>
                              ) : (
                                <span className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-[#E4F4D6] text-[#3D7826]">
                                  Completed
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <ChevronRight
                                className="ml-auto h-4 w-4 text-text-email"
                                aria-hidden="true"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

      <BatchSensorReadingsModal
        machine={machine}
        batch={selectedBatch}
        onClose={() => setSelectedBatchId(null)}
      />
    </>
  )
}

export function MachineInfoModal({
  isOpen,
  machine,
  onClose,
}: MachineInfoModalProps) {
  if (!isOpen || !machine) return null
  return <MachineInfoModalContent key={machine.id} machine={machine} onClose={onClose} />
}
