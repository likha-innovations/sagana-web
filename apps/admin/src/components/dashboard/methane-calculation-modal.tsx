import { useRef } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { formatDate } from '@sagana/shared/lib/utils'
import type { MethaneEmissionsData } from '@/types/dashboard'

interface MethaneCalculationModalProps {
  isOpen: boolean
  data: MethaneEmissionsData | null | undefined
  periodLabel: string
  onClose: () => void
}

function formatNum(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return Number(value.toFixed(4)).toString()
}

function formatBaselineLabel(baseline: string): string {
  if (baseline === 'unmanaged_dumpsite') return 'Unmanaged Dumpsite'
  return 'Managed Landfill'
}

export function MethaneCalculationModal({
  isOpen,
  data,
  periodLabel,
  onClose,
}: MethaneCalculationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    isOpen,
    dialogRef,
    onClose,
  })

  if (!isOpen) return null

  const summary = data?.summary ?? {
    batchCount: 0,
    totalGreensKg: 0,
    totalFeedstockKg: 0,
    avoidedCh4Kg: 0,
    avoidedCo2eKg: 0,
  }
  const params = data?.methodology?.parameters
  const batches = data?.batches ?? []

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
        className="relative w-full max-w-205 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 sm:py-5 border-b border-border">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Avoided Methane Calculation
            </h2>
            <p className="text-[11px] text-text-email mt-0.5">
              {periodLabel}
              {data?.methodology?.standard ? ` · ${data.methodology.standard}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-border bg-transparent text-foreground hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4.5 w-4.5 stroke-[2.2]" />
          </button>
        </div>

        <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Avoided CO₂e
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs font-semibold text-foreground">
                {formatNum(summary.avoidedCo2eKg)} kg CO₂e
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Avoided CH₄
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs font-semibold text-foreground">
                {formatNum(summary.avoidedCh4Kg)} kg CH₄
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Baseline
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground">
                {formatBaselineLabel(data?.baseline ?? 'managed_landfill')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Green Feedstocks
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground">
                {formatNum(summary.totalGreensKg)} kg
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Total Feedstock
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground">
                {formatNum(summary.totalFeedstockKg)} kg
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                Batches Included
              </span>
              <div className="h-11 sm:h-12 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 flex items-center text-xs text-foreground">
                {summary.batchCount}
              </div>
            </div>
          </div>

          {params && (
            <div>
              <span className="block text-xs font-bold text-foreground mb-1.5">
                IPCC Methodology Factors
              </span>
              <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-text-email">Net CO₂e Factor</p>
                  <p className="font-medium text-foreground">{params.netCo2eFactor}</p>
                </div>
                <div>
                  <p className="text-[11px] text-text-email">Net CH₄ Factor</p>
                  <p className="font-medium text-foreground">{params.netCh4Factor}</p>
                </div>
                <div>
                  <p className="text-[11px] text-text-email">GWP100 (AR6)</p>
                  <p className="font-medium text-foreground">{params.gwp100}</p>
                </div>
                <div>
                  <p className="text-[11px] text-text-email">EF Landfill / Compost</p>
                  <p className="font-medium text-foreground">
                    {params.efLandfill} / {params.efCompost}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-foreground mb-1.5">
              Per-Batch Breakdown
            </span>
            {batches.length === 0 ? (
              <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent px-4 py-5 text-center text-xs text-text-email">
                No batches in this period.
              </div>
            ) : (
              <div className="rounded-[14px] sm:rounded-[18px] border border-border bg-transparent overflow-x-auto">
                <table className="w-full min-w-135 border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-semibold text-text-email">
                      <th className="py-2.5 px-4">Batch</th>
                      <th className="py-2.5 px-3">Machine</th>
                      <th className="py-2.5 px-3">Greens</th>
                      <th className="py-2.5 px-3">Avoided CH₄</th>
                      <th className="py-2.5 px-4 text-right">Avoided CO₂e</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {batches.map((b) => (
                      <tr key={b.batchId}>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-foreground">{b.batchId}</p>
                          <p className="text-[10px] text-text-email">
                            {formatDate(b.startDate)}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-foreground">{b.machineName}</td>
                        <td className="py-2.5 px-3 text-foreground">
                          {formatNum(b.greensWeightKg)} kg
                        </td>
                        <td className="py-2.5 px-3 text-foreground">
                          {formatNum(b.avoidedCh4Kg)} kg
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium text-foreground">
                          {formatNum(b.avoidedCo2eKg)} kg
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
