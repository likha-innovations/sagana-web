import { api } from '@sagana/shared/api/client'
import { operatorApi } from './operator.api'
import { isDateInRange } from '@sagana/shared/lib/date-range'
import { createLogger } from '@sagana/shared/lib/logger'
import { paginateList } from '@sagana/shared/lib/utils'
import { getOperatorName, type OperatorAccount } from '@/types/operator'
import {
  machineReadingsResponseSchema,
  type MachineReadingsQueryParams,
  type MachineReadingsResponse,
} from '@/types/machine'
import {
  type CompostBatch,
  type BatchTemperatureReading,
  type BatchStatsData,
  type BatchQueryParams,
  type BatchListResponse,
  compostBatchSchema,
  batchTemperatureReadingSchema,
  getBatchPhase,
  getBatchDirectStartedBy,
  formatBatchDate,
} from '@/types/batch'

const logger = createLogger('BatchApi')

function hasEmbeddedOperatorName(batch: CompostBatch): boolean {
  return Boolean(getBatchDirectStartedBy(batch))
}

export function applyOperatorNamesToBatches(
  batches: CompostBatch[],
  operators: OperatorAccount[]
): CompostBatch[] {
  if (operators.length === 0) return batches
  const operatorById = new Map(operators.map((op) => [op.id, getOperatorName(op)]))

  return batches.map((batch) => {
    if (hasEmbeddedOperatorName(batch) || !batch.userId) return batch
    const name = operatorById.get(batch.userId)
    return name ? { ...batch, startedBy: name } : batch
  })
}

async function listOperatorsSafely(): Promise<OperatorAccount[]> {
  try {
    const raw = await operatorApi.list()
    return Array.isArray(raw) ? raw : []
  } catch (err) {
    logger.warn('Failed to fetch operators for batch name lookup:', err)
    return []
  }
}

export const batchApi = {
  list: async (): Promise<CompostBatch[]> => {
    const raw = await api.get<unknown[]>('/batches')
    return compostBatchSchema.array().parse(raw)
  },
  get: async (id: string): Promise<CompostBatch> => {
    const raw = await api.get<unknown>(`/batches/${encodeURIComponent(id)}`)
    return compostBatchSchema.parse(raw)
  },
  getReadings: async (
    id: string,
    params: MachineReadingsQueryParams = {}
  ): Promise<MachineReadingsResponse> => {
    const search = new URLSearchParams()
    if (params.startDate) search.set('startDate', params.startDate)
    if (params.endDate) search.set('endDate', params.endDate)
    if (params.offset !== undefined) search.set('offset', String(params.offset))
    search.set('limit', String(params.limit ?? 200))

    const qs = search.toString()
    const raw = await api.get<unknown>(
      `/batches/${encodeURIComponent(id)}/readings${qs ? `?${qs}` : ''}`
    )
    return machineReadingsResponseSchema.parse(raw)
  },
}

export async function fetchBatchReadings(
  batchId: string,
  params: MachineReadingsQueryParams = {}
): Promise<MachineReadingsResponse> {
  return batchApi.getReadings(batchId, params)
}

export async function fetchBatches(
  params: BatchQueryParams = {}
): Promise<BatchListResponse> {
  const {
    search = '',
    status = 'all',
    dateRange = 'all',
    page = 1,
    pageSize = 10,
  } = params

  const rawBatches = await batchApi.list()
  const needsOperatorLookup = rawBatches.some(
    (batch) => !hasEmbeddedOperatorName(batch) && Boolean(batch.userId)
  )
  const operators = needsOperatorLookup ? await listOperatorsSafely() : []
  const allBatches = applyOperatorNamesToBatches(rawBatches, operators)

  const filtered = allBatches.filter((batch) => {
    const phase = getBatchPhase(batch)
    const startedOn = formatBatchDate(batch.startDate)
    const query = search.toLowerCase()
    const matchesSearch =
      !search ||
      batch.id.toLowerCase().includes(query) ||
      (batch.machineName && batch.machineName.toLowerCase().includes(query)) ||
      batch.status.toLowerCase().includes(query) ||
      phase.toLowerCase().includes(query) ||
      `${batch.totalWeight} kg`.toLowerCase().includes(query)

    const matchesStatus =
      status === 'all' ||
      batch.status.toLowerCase() === status.toLowerCase() ||
      phase.toLowerCase() === status.toLowerCase()

    const matchesDate = isDateInRange(startedOn, dateRange)

    return matchesSearch && matchesStatus && matchesDate
  })

  return paginateList(filtered, page, pageSize)
}

export async function fetchBatchStats(): Promise<BatchStatsData> {
  const allBatches = await batchApi.list()

  const finishedBatches = allBatches.filter(
    (b) => b.completionDate != null || b.status?.toLowerCase() === 'completed'
  ).length
  const ongoingBatches = allBatches.length - finishedBatches

  const totalProducedKg = allBatches
    .filter((b) => b.completionDate != null || b.status?.toLowerCase() === 'completed')
    .reduce((sum, b) => sum + (b.finalWeight ?? 0), 0)

  return {
    allTimeTotalProduced: `${Math.round(totalProducedKg)} kg`,
    totalCompostBatches: allBatches.length,
    finishedBatches,
    ongoingBatches,
  }
}

export async function fetchBatchTemperature(
  batchId: string
): Promise<BatchTemperatureReading[]> {
  const limit = 1000
  const maxPages = 5
  const collected: BatchTemperatureReading[] = []

  for (let page = 0; page < maxPages; page++) {
    const offset = page * limit
    const endpoint =
      offset === 0
        ? `/batches/${encodeURIComponent(batchId)}/readings?limit=${limit}`
        : `/batches/${encodeURIComponent(batchId)}/readings?offset=${offset}&limit=${limit}`

    const raw = await api.get<unknown>(endpoint)
    const readingsPayload =
      raw &&
      typeof raw === 'object' &&
      'readings' in raw &&
      Array.isArray((raw as { readings?: unknown }).readings)
        ? (raw as { readings: unknown[] }).readings
        : Array.isArray(raw)
          ? raw
          : null

    if (!readingsPayload) break

    for (const item of readingsPayload) {
      const parsed = batchTemperatureReadingSchema.safeParse(item)
      if (parsed.success) {
        collected.push(parsed.data)
      }
    }

    const hasMore =
      Boolean(
        raw &&
          typeof raw === 'object' &&
          'hasMore' in raw &&
          (raw as { hasMore?: unknown }).hasMore === true
      ) && readingsPayload.length >= limit

    if (!hasMore) break
  }

  return collected
}
