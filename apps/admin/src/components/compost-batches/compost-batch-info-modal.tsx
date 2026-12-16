import { useMemo, useRef } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { RefreshCw, X } from 'lucide-react'
import {
  type CompostBatch,
  type BatchTemperatureReading,
  getDaysComposting,
  formatBatchDate,
} from '@/types/batch'
import { useBatchTemperature } from '@/hooks/use-batches'
import { useDialogFocus } from '@sagana/shared/hooks/use-dialog-focus'
import { useSocketContext } from '@sagana/shared/hooks/use-socket-context'
import {
  computeSeriesStats,
  extractLiveTelemetryMetrics,
  formatAxisTime,
  formatTooltipTimestamp,
} from '@/lib/sensor-utils'

interface CompostBatchInfoModalProps {
  isOpen: boolean
  batch: CompostBatch | null
  onClose: () => void
}

interface BatchTempChartPoint {
  timestamp: number
  day: number
  temperature: number
  recordedAt: string | null
}

const MS_PER_DAY = 24 * 60 * 60 * 1000
const TEMP_COLOR = '#8146AC'

function extractTemperaturePoints(
  batch: CompostBatch | null,
  remoteReadings?: BatchTemperatureReading[] | null,
  livePoint?: { recordedAt: string; temperature: number } | null
): BatchTempChartPoint[] {
  if (!batch) return []

  const candidate: unknown[] =
    remoteReadings && remoteReadings.length > 0
      ? remoteReadings
      : batch.temperatureLogs && batch.temperatureLogs.length > 0
        ? batch.temperatureLogs
        : (batch as { temperatureReadings?: unknown[] }).temperatureReadings ||
          (batch as { temperatures?: unknown[] }).temperatures ||
          []

  const startParsed = Date.parse(batch.startDate)
  const startMs = Number.isNaN(startParsed) ? 0 : startParsed
  const points: BatchTempChartPoint[] = []

  if (Array.isArray(candidate)) {
    for (let i = 0; i < candidate.length; i++) {
      const item = candidate[i]
      if (typeof item === 'number' && Number.isFinite(item)) {
        const ts = startMs + i * MS_PER_DAY
        points.push({
          timestamp: ts,
          day: i,
          temperature: item,
          recordedAt: startMs ? new Date(ts).toISOString() : null,
        })
        continue
      }

      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      const tempVal =
        typeof obj.temperature === 'number' && Number.isFinite(obj.temperature)
          ? obj.temperature
          : typeof obj.temp === 'number' && Number.isFinite(obj.temp)
            ? obj.temp
            : null

      if (tempVal === null) continue

      const rawTimestamp =
        typeof obj.recordedAt === 'string'
          ? obj.recordedAt
          : typeof obj.timestamp === 'string'
            ? obj.timestamp
            : null

      const parsedTs = rawTimestamp ? Date.parse(rawTimestamp) : NaN
      if (!Number.isNaN(parsedTs)) {
        const dayVal =
          typeof obj.day === 'number' && Number.isFinite(obj.day)
            ? obj.day
            : startMs > 0
              ? Math.max(0, (parsedTs - startMs) / MS_PER_DAY)
              : i
        points.push({
          timestamp: parsedTs,
          day: dayVal,
          temperature: tempVal,
          recordedAt: rawTimestamp,
        })
      } else {
        const dayVal =
          typeof obj.day === 'number' && Number.isFinite(obj.day) ? obj.day : i
        const ts = startMs + dayVal * MS_PER_DAY
        points.push({
          timestamp: ts,
          day: dayVal,
          temperature: tempVal,
          recordedAt: startMs > 0 ? new Date(ts).toISOString() : null,
        })
      }
    }
  }

  if (livePoint) {
    const liveTs = Date.parse(livePoint.recordedAt)
    if (!Number.isNaN(liveTs)) {
      const newestTs = points.reduce((max, p) => Math.max(max, p.timestamp), 0)
      if (liveTs > newestTs) {
        points.push({
          timestamp: liveTs,
          day: startMs > 0 ? Math.max(0, (liveTs - startMs) / MS_PER_DAY) : 0,
          temperature: livePoint.temperature,
          recordedAt: livePoint.recordedAt,
        })
      }
    }
  }

  return points.sort((a, b) => a.timestamp - b.timestamp)
}

export function CompostBatchInfoModal({
  isOpen,
  batch,
  onClose,
}: CompostBatchInfoModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const { lastTelemetry } = useSocketContext()

  useDialogFocus({
    isOpen: isOpen && Boolean(batch),
    dialogRef,
    onClose,
  })

  const {
    data: remoteReadings,
    isLoading: isReadingsLoading,
    isError: isReadingsError,
    refetch: refetchReadings,
  } = useBatchTemperature(isOpen ? batch?.id : undefined)

  const isBatchActive = Boolean(
    batch && !batch.completionDate && batch.status?.toLowerCase() !== 'completed'
  )

  const livePoint = useMemo(() => {
    if (!batch || !isBatchActive || !lastTelemetry) return null
    if (lastTelemetry.machineId !== batch.machineId) return null
    const metrics = extractLiveTelemetryMetrics(lastTelemetry)
    if (metrics?.temperature === null || metrics?.temperature === undefined) return null
    return {
      recordedAt: lastTelemetry.timestamp,
      temperature: metrics.temperature,
    }
  }, [batch, isBatchActive, lastTelemetry])

  const days = useMemo(() => {
    if (!batch) return 22
    const d = getDaysComposting(batch)
    return d > 0 ? d : 22
  }, [batch])

  const startDateFormatted = useMemo(() => {
    if (!batch?.startDate) return '—'
    return formatBatchDate(batch.startDate)
  }, [batch])

  const endDateFormatted = useMemo(() => {
    if (!batch) return 'In progress'
    if (batch.completionDate) return formatBatchDate(batch.completionDate)
    return 'In progress'
  }, [batch])

  const targetEndDateFormatted = useMemo(() => {
    if (!batch) return '—'
    if (batch.completionDate) return formatBatchDate(batch.completionDate)
    if (!batch.startDate) return '—'
    const start = new Date(batch.startDate)
    if (isNaN(start.getTime())) return '—'
    const target = new Date(start.getTime() + days * MS_PER_DAY)
    return formatBatchDate(target.toISOString())
  }, [batch, days])

  const tempPoints = useMemo(() => {
    return extractTemperaturePoints(batch, remoteReadings, livePoint)
  }, [batch, remoteReadings, livePoint])

  const stats = useMemo(
    () => computeSeriesStats(tempPoints.map((p) => p.temperature)),
    [tempPoints]
  )

  if (!isOpen || !batch) return null

  const machineName = batch.machineName || 'Composter 01'
  const initialWeight =
    batch.totalWeight && batch.totalWeight > 0
      ? `${batch.totalWeight} kg`
      : 'Not recorded (kg)'
  const finalWeight =
    batch.finalWeight && batch.finalWeight > 0
      ? `${batch.finalWeight} kg`
      : 'Pending (kg)'

  const spanMs =
    tempPoints.length >= 2
      ? tempPoints[tempPoints.length - 1].timestamp - tempPoints[0].timestamp
      : 0
  const gradientId = `batch-temp-gradient-${batch.id.replace(/[^a-zA-Z0-9_-]/g, '')}`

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
        className="relative w-full max-w-196.5 max-h-[90vh] overflow-y-auto rounded-[22px] sm:rounded-[28px] bg-[#F8F7F2] shadow-2xl animate-in zoom-in-95 duration-200 outline-none"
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

        <div className="px-5 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-8 space-y-4.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Batch ID
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {batch.id}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Composting duration
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {days} days
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Machine used
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {machineName}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Initial feedstock weight
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {initialWeight}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Final batch weight
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {finalWeight}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Started on
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {startDateFormatted}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 sm:mb-2">
                Ended on
              </label>
              <div className="h-11 sm:h-13 w-full rounded-[14px] sm:rounded-[18px] border border-border bg-[#F5F5F3] px-4 sm:px-5 flex items-center text-xs text-text-email">
                {endDateFormatted}
              </div>
            </div>
          </div>

          <div className="rounded-[20px] border border-border bg-transparent p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-foreground">
                  Temperature over time
                </h3>
                {tempPoints.length > 0 && (
                  <span className="text-[11px] text-text-email">
                    ({tempPoints.length}{' '}
                    {tempPoints.length === 1 ? 'reading' : 'readings'})
                  </span>
                )}
              </div>

              {stats ? (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-email">
                  <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
                    Min:{' '}
                    <strong className="text-foreground">
                      {stats.min.toFixed(1)} °C
                    </strong>
                  </span>
                  <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
                    Avg:{' '}
                    <strong className="text-foreground">
                      {stats.avg.toFixed(1)} °C
                    </strong>
                  </span>
                  <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
                    Max:{' '}
                    <strong className="text-foreground">
                      {stats.max.toFixed(1)} °C
                    </strong>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="h-0.5 w-4 rounded-full bg-[#8146AC]" />
                  <span className="text-xs font-medium text-foreground">
                    Temperature (°C)
                  </span>
                </div>
              )}
            </div>

            {isReadingsLoading && tempPoints.length === 0 ? (
              <div className="h-44 w-full rounded-[14px] bg-black/5 animate-pulse" />
            ) : isReadingsError && tempPoints.length === 0 ? (
              <div className="h-44 w-full rounded-[14px] border border-dashed border-border/80 flex flex-col items-center justify-center gap-2.5 px-4 text-center">
                <p className="text-xs text-text-email">
                  Could not load temperature readings for this batch.
                </p>
                <button
                  type="button"
                  onClick={() => void refetchReadings()}
                  className="inline-flex items-center gap-1.5 rounded-[12px] border border-border bg-transparent px-3 py-1.5 text-xs font-medium text-foreground hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            ) : tempPoints.length === 0 ? (
              <div className="h-44 w-full rounded-[14px] border border-dashed border-border/80 flex items-center justify-center px-4 text-center">
                <p className="text-xs text-text-email">
                  No temperature readings recorded for this batch yet.
                </p>
              </div>
            ) : (
              <div className="h-44 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={tempPoints}
                    margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={TEMP_COLOR} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={TEMP_COLOR} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="#E3E2DC"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="timestamp"
                      type="number"
                      domain={['dataMin', 'dataMax']}
                      scale="time"
                      tickFormatter={(ts: number) => formatAxisTime(ts, spanMs)}
                      tick={{ fontSize: 10, fill: '#7C7D74' }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={32}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fontSize: 10, fill: '#7C7D74' }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                      tickFormatter={(val: number) => `${val.toFixed(0)}°`}
                    />
                    <Tooltip
                      content={({
                        active,
                        payload,
                      }: {
                        active?: boolean
                        payload?: ReadonlyArray<{ payload?: unknown }>
                      }) => {
                        if (!active || !payload || payload.length === 0) return null
                        const point = payload[0]?.payload as BatchTempChartPoint | undefined
                        if (!point) return null
                        return (
                          <div className="rounded-[12px] border border-border bg-[#FAF9EE] px-3 py-2 shadow-sm text-xs">
                            <p className="text-[11px] text-text-email mb-0.5">
                              {point.recordedAt
                                ? formatTooltipTimestamp(point.recordedAt)
                                : `Day ${point.day.toFixed(1)}`}
                            </p>
                            <p className="font-bold text-foreground">
                              {point.temperature.toFixed(1)} °C
                              <span className="ml-1.5 font-normal text-[11px] text-text-email">
                                (Day {Math.floor(point.day)})
                              </span>
                            </p>
                          </div>
                        )
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="temperature"
                      stroke={TEMP_COLOR}
                      strokeWidth={2.2}
                      fill={`url(#${gradientId})`}
                      dot={
                        tempPoints.length <= 3
                          ? { r: 3.5, fill: TEMP_COLOR, strokeWidth: 0 }
                          : false
                      }
                      activeDot={{
                        r: 4.5,
                        fill: TEMP_COLOR,
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-text-email pt-0.5">
              <span>{startDateFormatted}</span>
              <span>{targetEndDateFormatted}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
