import { z } from 'zod'
import { formatDate, type PaginatedResult } from '@sagana/shared/lib/utils'

export const batchFeedstockSchema = z.object({
  id: z.string(),
  feedstockId: z.string().optional(),
  name: z.string(),
  category: z.string(),
  weightKg: z.number().nonnegative(),
})
export type BatchFeedstock = z.infer<typeof batchFeedstockSchema>

export const compostingPhaseSchema = z.object({
  id: z.string().optional(),
  batchId: z.string().optional(),
  phaseName: z.string(),
  status: z.string().optional(),
  timestamp: z.string().optional(),
})
export type CompostingPhase = z.infer<typeof compostingPhaseSchema>

export const batchTemperatureReadingSchema = z.object({
  day: z.number().optional(),
  timestamp: z.string().optional(),
  recordedAt: z.string().optional(),
  temperature: z.number().nullable().optional(),
  temp: z.number().nullable().optional(),
})
export type BatchTemperatureReading = z.infer<typeof batchTemperatureReadingSchema>


export const batchUserSchema = z.object({
  id: z.string().optional(),
  fullName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
})
export type BatchUser = z.infer<typeof batchUserSchema>

export const compostBatchSchema = z.object({
  id: z.string(),
  machineId: z.string(),
  userId: z.string().optional(),
  status: z.string().default('active'),
  startDate: z.string(),
  completionDate: z.string().nullable().optional(),
  totalWeight: z.number().nonnegative(),
  finalWeight: z.number().nonnegative().nullable().optional(),
  machineName: z.string().optional(),
  startedBy: z.string().nullable().optional(),
  operatorName: z.string().nullable().optional(),
  userName: z.string().nullable().optional(),
  user: batchUserSchema.nullable().optional(),
  operator: batchUserSchema.nullable().optional(),
  feedstocks: z.array(batchFeedstockSchema).optional().default([]),
  compostingPhases: z.array(compostingPhaseSchema).optional().default([]),
  temperatureLogs: z.array(batchTemperatureReadingSchema).optional().default([]),
})
export type CompostBatch = z.infer<typeof compostBatchSchema>


export type Batch = CompostBatch
export type BatchPhase = 'Cooling' | 'Thermophilic' | 'Mesophilic' | 'Completed'

export interface BatchStatsData {
  allTimeTotalProduced: string
  totalCompostBatches: number
  finishedBatches: number
  ongoingBatches: number
}

export interface BatchQueryParams {
  search?: string
  status?: 'all' | string
  dateRange?: string
  page?: number
  pageSize?: number
}

export type BatchListResponse = PaginatedResult<CompostBatch>

export function getBatchPhase(batch: CompostBatch): BatchPhase {
  if (batch.completionDate || batch.status?.toLowerCase() === 'completed') {
    return 'Completed'
  }
  const phases = batch.compostingPhases || []
  const latestPhase = phases[phases.length - 1]?.phaseName?.toLowerCase()
  if (latestPhase?.includes('cool')) return 'Cooling'
  if (latestPhase?.includes('thermo')) return 'Thermophilic'
  return 'Mesophilic'
}

export function getDaysComposting(batch: CompostBatch): number {
  const start = new Date(batch.startDate).getTime()
  if (isNaN(start)) return 0
  const end = batch.completionDate ? new Date(batch.completionDate).getTime() : Date.now()
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)))
}

export function formatBatchDate(dateStr: string): string {
  return formatDate(dateStr, 'Unknown date', 'Unknown date')
}

export function getBatchDirectStartedBy(
  batch: Pick<CompostBatch, 'startedBy' | 'operatorName' | 'userName' | 'user' | 'operator'>
): string | null {
  const directName =
    batch.startedBy?.trim() ||
    batch.operatorName?.trim() ||
    batch.userName?.trim() ||
    batch.user?.fullName?.trim() ||
    batch.operator?.fullName?.trim()
  if (directName) return directName

  const email = batch.user?.email || batch.operator?.email
  if (email) return email.split('@')[0]

  return null
}

export function getBatchStartedBy(
  batch: Pick<CompostBatch, 'startedBy' | 'operatorName' | 'userName' | 'user' | 'operator'>
): string {
  return getBatchDirectStartedBy(batch) || '—'
}
