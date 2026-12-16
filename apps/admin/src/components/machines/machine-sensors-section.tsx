import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Activity, Droplets, Flame, RefreshCw, Wind } from 'lucide-react'
import { useMachineReadings } from '@/hooks/use-machines'
import { useSocketContext } from '@sagana/shared/hooks/use-socket-context'
import {
  computeSeriesStats,
  extractLiveTelemetryMetrics,
  formatAxisTime,
  formatTooltipTimestamp,
  type SensorMetricKey,
} from '@/lib/sensor-utils'
import type { Machine, MachineSensorReading } from '@/types/machine'

type MetricFilter = 'all' | SensorMetricKey
type TimeRangeKey = '24h' | '7d' | '30d' | 'all'

interface SensorConfig {
  key: SensorMetricKey
  label: string
  shortLabel: string
  unit: string
  color: string
  precision: number
  icon: typeof Flame
}

const SENSOR_CONFIGS: readonly SensorConfig[] = [
  {
    key: 'temperature',
    label: 'Temperature',
    shortLabel: 'Temp',
    unit: '°C',
    color: '#8146AC',
    precision: 1,
    icon: Flame,
  },
  {
    key: 'moisture',
    label: 'Moisture',
    shortLabel: 'Moisture',
    unit: '%',
    color: '#518251',
    precision: 1,
    icon: Droplets,
  },
  {
    key: 'oxygen',
    label: 'Oxygen (O₂)',
    shortLabel: 'O₂',
    unit: '%',
    color: '#2E7D9B',
    precision: 1,
    icon: Wind,
  },
  {
    key: 'co2',
    label: 'CO₂',
    shortLabel: 'CO₂',
    unit: 'ppm',
    color: '#C47A1C',
    precision: 0,
    icon: Activity,
  },
] as const

const TIME_RANGES: ReadonlyArray<{ key: TimeRangeKey; label: string; ms?: number }> = [
  { key: '24h', label: '24H', ms: 24 * 60 * 60 * 1000 },
  { key: '7d', label: '7D', ms: 7 * 24 * 60 * 60 * 1000 },
  { key: '30d', label: '30D', ms: 30 * 24 * 60 * 60 * 1000 },
  { key: 'all', label: 'All' },
]

interface ChartPoint {
  timestamp: number
  recordedAt: string
  value: number
}

function formatMetricValue(
  value: number | null | undefined,
  unit: string,
  precision: number
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const formatted = precision === 0 ? Math.round(value).toString() : value.toFixed(precision)
  return `${formatted} ${unit}`
}

function buildSeries(
  readings: MachineSensorReading[],
  metric: SensorMetricKey
): ChartPoint[] {
  const points: ChartPoint[] = []
  for (const r of readings) {
    const val = r[metric]
    if (val === null || val === undefined || !Number.isFinite(val)) continue
    const ts = Date.parse(r.recordedAt)
    if (Number.isNaN(ts)) continue
    points.push({
      timestamp: ts,
      recordedAt: r.recordedAt,
      value: val,
    })
  }
  return points.sort((a, b) => a.timestamp - b.timestamp)
}

interface SensorChartCardProps {
  config: SensorConfig
  points: ChartPoint[]
  expanded?: boolean
  isLoading: boolean
  gradientId: string
}

function SensorChartCard({
  config,
  points,
  expanded = false,
  isLoading,
  gradientId,
}: SensorChartCardProps) {
  const spanMs =
    points.length >= 2
      ? points[points.length - 1].timestamp - points[0].timestamp
      : 0

  const stats = useMemo(
    () => computeSeriesStats(points.map((p) => p.value)),
    [points]
  )

  return (
    <div className="rounded-[16px] border border-border bg-transparent p-3 sm:p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: config.color }}
          />
          <span className="text-xs font-bold text-foreground">{config.label}</span>
          <span className="text-[11px] text-text-email">({config.unit})</span>
        </div>

        {expanded && stats ? (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-email">
            <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
              Min: <strong className="text-foreground">{formatMetricValue(stats.min, config.unit, config.precision)}</strong>
            </span>
            <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
              Avg: <strong className="text-foreground">{formatMetricValue(stats.avg, config.unit, config.precision)}</strong>
            </span>
            <span className="rounded-full border border-border bg-transparent px-2.5 py-0.5">
              Max: <strong className="text-foreground">{formatMetricValue(stats.max, config.unit, config.precision)}</strong>
            </span>
          </div>
        ) : stats ? (
          <span className="text-[11px] text-text-email">
            Avg {formatMetricValue(stats.avg, config.unit, config.precision)}
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div
          className={`w-full rounded-[12px] bg-black/5 animate-pulse ${
            expanded ? 'h-64' : 'h-30'
          }`}
        />
      ) : points.length === 0 ? (
        <div
          className={`w-full rounded-[12px] border border-dashed border-border/80 bg-transparent flex items-center justify-center px-3 text-center ${
            expanded ? 'h-64' : 'h-30'
          }`}
        >
          <p className="text-xs text-text-email">
            No {config.label.toLowerCase()} readings recorded for this range
          </p>
        </div>
      ) : (
        <div className={`w-full min-w-0 ${expanded ? 'h-64' : 'h-30'}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={points}
              margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={config.color} stopOpacity={0.24} />
                  <stop offset="100%" stopColor={config.color} stopOpacity={0.02} />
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
                minTickGap={28}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 10, fill: '#7C7D74' }}
                axisLine={false}
                tickLine={false}
                width={44}
                tickFormatter={(val: number) =>
                  config.precision === 0 ? String(Math.round(val)) : val.toFixed(1)
                }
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
                  const point = payload[0]?.payload as ChartPoint | undefined
                  if (!point) return null
                  return (
                    <div className="rounded-[12px] border border-border bg-[#FAF9EE] px-3 py-2 shadow-sm text-xs">
                      <p className="text-[11px] text-text-email mb-0.5">
                        {formatTooltipTimestamp(point.recordedAt)}
                      </p>
                      <p className="font-bold text-foreground">
                        {formatMetricValue(point.value, config.unit, config.precision)}
                      </p>
                    </div>
                  )
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={config.color}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={points.length <= 3 ? { r: 3, fill: config.color, strokeWidth: 0 } : false}
                activeDot={{
                  r: 4,
                  fill: config.color,
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

interface MachineSensorsSectionProps {
  machine: Machine
  isOpen: boolean
}

export function MachineSensorsSection({ machine, isOpen }: MachineSensorsSectionProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricFilter>('all')
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('all')
  const { lastTelemetry } = useSocketContext()

  const queryParams = useMemo(() => {
    const rangeDef = TIME_RANGES.find((r) => r.key === timeRange)
    if (!rangeDef?.ms) {
      return { limit: 500 }
    }
    const anchorNow = new Date()
    anchorNow.setSeconds(0, 0)
    return {
      startDate: new Date(anchorNow.getTime() - rangeDef.ms).toISOString(),
      limit: 500,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeRange, machine.id, isOpen])

  const { data, isLoading, isError, refetch } = useMachineReadings(
    isOpen ? machine.id : undefined,
    queryParams
  )

  const liveSnapshot = useMemo(() => {
    if (!lastTelemetry || lastTelemetry.machineId !== machine.id) return null
    const metrics = extractLiveTelemetryMetrics(lastTelemetry)
    if (!metrics) return null
    return {
      timestamp: lastTelemetry.timestamp,
      metrics,
    }
  }, [lastTelemetry, machine.id])

  const combinedReadings = useMemo<MachineSensorReading[]>(() => {
    const base = data?.readings ?? []
    if (!liveSnapshot?.timestamp) return base

    const liveTs = Date.parse(liveSnapshot.timestamp)
    if (Number.isNaN(liveTs)) return base

    const newestDbTs = base.reduce((max, r) => {
      const ts = Date.parse(r.recordedAt)
      return Number.isNaN(ts) ? max : Math.max(max, ts)
    }, 0)

    if (liveTs <= newestDbTs) return base

    return [
      {
        id: `live:${liveTs}`,
        machineId: machine.id,
        batchId: null,
        recordedAt: liveSnapshot.timestamp,
        ...liveSnapshot.metrics,
      },
      ...base,
    ]
  }, [data?.readings, liveSnapshot, machine.id])

  const seriesByMetric = useMemo(() => {
    return {
      temperature: buildSeries(combinedReadings, 'temperature'),
      moisture: buildSeries(combinedReadings, 'moisture'),
      oxygen: buildSeries(combinedReadings, 'oxygen'),
      co2: buildSeries(combinedReadings, 'co2'),
    }
  }, [combinedReadings])

  const latestValues = useMemo<Record<SensorMetricKey, number | null>>(() => {
    const newestReading = combinedReadings[0]
    const liveMetrics = liveSnapshot?.metrics
    return {
      temperature:
        liveMetrics?.temperature ??
        machine.latestReadings?.temperature ??
        newestReading?.temperature ??
        null,
      moisture:
        liveMetrics?.moisture ??
        machine.latestReadings?.moisture ??
        newestReading?.moisture ??
        null,
      oxygen:
        liveMetrics?.oxygen ??
        machine.latestReadings?.oxygen ??
        newestReading?.oxygen ??
        null,
      co2:
        liveMetrics?.co2 ??
        machine.latestReadings?.co2 ??
        newestReading?.co2 ??
        null,
    }
  }, [combinedReadings, liveSnapshot, machine.latestReadings])

  const updatedLabel = useMemo(() => {
    const iso =
      liveSnapshot?.timestamp ??
      machine.latestReadings?.updatedAt ??
      combinedReadings[0]?.recordedAt
    if (!iso) return null
    return formatTooltipTimestamp(iso)
  }, [liveSnapshot, machine.latestReadings?.updatedAt, combinedReadings])

  const details = machine.latestReadings?.details
  const visibleConfigs =
    selectedMetric === 'all'
      ? SENSOR_CONFIGS
      : SENSOR_CONFIGS.filter((c) => c.key === selectedMetric)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-bold text-foreground">
            Sensor readings
          </label>
          {updatedLabel && (
            <p className="text-[11px] text-text-email mt-0.5">
              Last updated {updatedLabel}
            </p>
          )}
        </div>

        <div
          className="inline-flex items-center rounded-[12px] border border-border bg-transparent p-0.5"
          role="group"
          aria-label="Sensor time range"
        >
          {TIME_RANGES.map((range) => {
            const active = timeRange === range.key
            return (
              <button
                key={range.key}
                type="button"
                onClick={() => setTimeRange(range.key)}
                className={`px-2.5 py-1 rounded-[10px] text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-brand-100 text-brand-700 font-bold'
                    : 'text-text-email hover:text-foreground'
                }`}
              >
                {range.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {SENSOR_CONFIGS.map((cfg) => {
          const Icon = cfg.icon
          const isSelected = selectedMetric === cfg.key
          const val = latestValues[cfg.key]
          return (
            <button
              key={cfg.key}
              type="button"
              onClick={() =>
                setSelectedMetric((prev) => (prev === cfg.key ? 'all' : cfg.key))
              }
              title={isSelected ? 'Click to show all sensors' : `Focus ${cfg.label}`}
              className={`rounded-[14px] border px-3 py-2.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-primary bg-brand-100/25 ring-1 ring-primary/30'
                  : 'border-border bg-transparent hover:bg-black/2'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="text-[11px] font-medium text-text-email truncate">
                  {cfg.label}
                </span>
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: cfg.color }} />
              </div>
              <div className="text-sm font-bold text-foreground">
                {formatMetricValue(val, cfg.unit, cfg.precision)}
              </div>
            </button>
          )
        })}
      </div>

      {details && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-email">
          {(details.temperature?.left != null ||
            details.temperature?.middle != null ||
            details.temperature?.right != null) && (
            <span className="flex-1 min-w-fit rounded-full border border-border bg-transparent px-3 py-1 text-center whitespace-nowrap">
              Probes (L/M/R):{' '}
              <strong className="text-foreground">
                {[
                  details.temperature?.left,
                  details.temperature?.middle,
                  details.temperature?.right,
                ]
                  .map((v) => (v != null ? `${v}°C` : '—'))
                  .join(' / ')}
              </strong>
            </span>
          )}
          {(details.ambient?.temperature != null || details.ambient?.humidity != null) && (
            <span className="flex-1 min-w-fit rounded-full border border-border bg-transparent px-3 py-1 text-center whitespace-nowrap">
              Ambient:{' '}
              <strong className="text-foreground">
                {details.ambient?.temperature != null ? `${details.ambient.temperature}°C` : '—'}
                {' · '}
                {details.ambient?.humidity != null ? `${details.ambient.humidity}% RH` : '—'}
              </strong>
            </span>
          )}
          {(details.moisture?.left != null || details.moisture?.right != null) && (
            <span className="flex-1 min-w-fit rounded-full border border-border bg-transparent px-3 py-1 text-center whitespace-nowrap">
              Moisture (L/R):{' '}
              <strong className="text-foreground">
                {details.moisture?.left != null ? `${details.moisture.left}%` : '—'}
                {' / '}
                {details.moisture?.right != null ? `${details.moisture.right}%` : '—'}
              </strong>
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedMetric('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              selectedMetric === 'all'
                ? 'border-primary bg-brand-100 text-brand-700 font-bold'
                : 'border-border bg-transparent text-text-email hover:text-foreground'
            }`}
          >
            All sensors
          </button>
          {SENSOR_CONFIGS.map((cfg) => (
            <button
              key={cfg.key}
              type="button"
              onClick={() => setSelectedMetric(cfg.key)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                selectedMetric === cfg.key
                  ? 'border-primary bg-brand-100 text-brand-700 font-bold'
                  : 'border-border bg-transparent text-text-email hover:text-foreground'
              }`}
            >
              {cfg.shortLabel}
            </button>
          ))}
        </div>

        {combinedReadings.length > 0 && (
          <span className="text-[11px] text-text-email">
            {combinedReadings.length} {combinedReadings.length === 1 ? 'reading' : 'readings'}
            {data?.hasMore ? '+' : ''}
          </span>
        )}
      </div>

      {isError ? (
        <div className="rounded-[18px] border border-border bg-transparent p-6 flex flex-col items-center justify-center gap-2.5 text-center">
          <p className="text-xs text-text-email">
            Could not load sensor readings right now.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-[12px] border border-border bg-transparent px-3 py-1.5 text-xs font-medium text-foreground hover:bg-black/5 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <div
          className={
            selectedMetric === 'all'
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
              : 'grid grid-cols-1 gap-3'
          }
        >
          {visibleConfigs.map((cfg) => (
            <SensorChartCard
              key={cfg.key}
              config={cfg}
              points={seriesByMetric[cfg.key]}
              expanded={selectedMetric !== 'all'}
              isLoading={isLoading}
              gradientId={`machine-sensor-${machine.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${cfg.key}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
