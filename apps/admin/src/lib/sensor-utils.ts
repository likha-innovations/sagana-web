import type { TelemetryPayload } from '@sagana/shared/context/socket'

export type SensorMetricKey = 'temperature' | 'moisture' | 'oxygen' | 'co2'

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function averageFinite(values: unknown[]): number | null {
  const nums = values.map(asFiniteNumber).filter((n): n is number => n !== null)
  if (nums.length === 0) return null
  const sum = nums.reduce((acc, n) => acc + n, 0)
  return Math.round((sum / nums.length) * 10) / 10
}

export function extractLiveTelemetryMetrics(
  payload: TelemetryPayload | null | undefined
): Record<SensorMetricKey, number | null> | null {
  if (!payload) return null

  const rawTemp = payload.temperature
  const tempObj =
    typeof rawTemp === 'object' && rawTemp !== null
      ? (rawTemp as Record<string, unknown>)
      : null
  const ambientObj =
    typeof payload.ambient === 'object' && payload.ambient !== null
      ? (payload.ambient as Record<string, unknown>)
      : null
  const pileTemps = tempObj
    ? [tempObj.left, tempObj.middle, tempObj.right]
    : [payload.ds18b20?.probe1, payload.ds18b20?.probe2, payload.ds18b20?.probe3]
  const ambientTemp = ambientObj?.temperature ?? payload.bme280?.temp

  const temperature =
    asFiniteNumber(rawTemp) ?? averageFinite([...pileTemps, ambientTemp])

  const rawMoisture = payload.moisture as Record<string, unknown> | number | undefined
  const moistureObj =
    typeof rawMoisture === 'object' && rawMoisture !== null ? rawMoisture : null
  const moisture =
    asFiniteNumber(rawMoisture) ??
    averageFinite([moistureObj?.left, moistureObj?.right]) ??
    averageFinite([moistureObj?.sensor1, moistureObj?.sensor2])

  const oxygen = asFiniteNumber(payload.oxygen) ?? asFiniteNumber(payload.o2)
  const co2 = asFiniteNumber(payload.co2) ?? asFiniteNumber(payload.scd41?.co2)

  return { temperature, moisture, oxygen, co2 }
}

export function formatAxisTime(timestamp: number, spanMs: number): string {
  const d = new Date(timestamp)
  if (Number.isNaN(d.getTime())) return ''
  if (spanMs <= 36 * 60 * 60 * 1000) {
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
  }
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export function formatTooltipTimestamp(recordedAt: string): string {
  const d = new Date(recordedAt)
  if (Number.isNaN(d.getTime())) return recordedAt
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function computeSeriesStats(
  values: number[]
): { min: number; max: number; avg: number } | null {
  if (values.length === 0) return null
  let min = values[0]
  let max = values[0]
  let sum = 0
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
    sum += v
  }
  return {
    min,
    max,
    avg: sum / values.length,
  }
}
