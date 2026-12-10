import { z } from 'zod'
import type { PaginatedResult } from '@sagana/shared/lib/utils'
import type { Barangay } from './barangay'

export interface MachineUserRef {
  id?: string
  fullName?: string | null
  email?: string | null
}

export interface Machine {
  id: string
  barangayId: string
  userId?: string | null
  registeredById?: string | null
  createdById?: string | null
  operatorId?: string | null
  macAddress: string
  name: string
  status: string
  wifiSsid: string | null
  lastSeen: string | null
  createdAt: string
  removedAt: string | null
  barangay?: Pick<Barangay, 'id' | 'name'> | null
  user?: MachineUserRef | null
  operator?: MachineUserRef | null
  createdBy?: string | MachineUserRef | null
  registeredBy?: string | MachineUserRef | null
  registeredByName?: string | null
  operatorName?: string | null
  userName?: string | null
  batches?: Array<{
    id: string
    userId?: string
    user?: { id?: string; fullName: string | null; email?: string | null }
    compostingPhases?: Array<{ phaseName: string }>
  }>
  latestReadings?: {
    temperature: number | null
    moisture: number | null
    oxygen: number | null
    co2: number | null
    details?: {
      temperature?: {
        left?: number | null
        middle?: number | null
        right?: number | null
      }
      ambient?: {
        temperature?: number | null
        humidity?: number | null
      }
      moisture?: {
        left?: number | null
        right?: number | null
      }
    }
    updatedAt: string
  }
}

export const machineSensorSchema = z.object({
  id: z.string(),
  machineId: z.string(),
  sensorType: z.string(),
  location: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  status: z.string().default('active'),
})
export type MachineSensor = z.infer<typeof machineSensorSchema>

export const machineSensorReadingSchema = z.object({
  id: z.string(),
  machineId: z.string().optional(),
  batchId: z.string().nullable().optional(),
  recordedAt: z.string(),
  temperature: z.number().nullable().optional(),
  moisture: z.number().nullable().optional(),
  oxygen: z.number().nullable().optional(),
  co2: z.number().nullable().optional(),
})
export type MachineSensorReading = z.infer<typeof machineSensorReadingSchema>

export const machineReadingsResponseSchema = z.object({
  sensors: z.array(machineSensorSchema).default([]),
  readings: z.array(machineSensorReadingSchema).default([]),
  hasMore: z.boolean().default(false),
})
export type MachineReadingsResponse = z.infer<typeof machineReadingsResponseSchema>

export interface MachineReadingsQueryParams {
  startDate?: string
  endDate?: string
  offset?: number
  limit?: number
}

export interface MachineStatsData {
  registered: number
  online: number
  offline: number
}

export interface MachineQueryParams {
  search?: string
  status?: 'all' | 'online' | 'offline'
  dateRange?: string
  page?: number
  pageSize?: number
}

export type MachineListResponse = PaginatedResult<Machine>

export function isMachineOnline(machine: Pick<Machine, 'status'>): boolean {
  return machine.status === 'active' || machine.status === 'online'
}

function extractMachineUserName(ref?: string | MachineUserRef | null): string | null {
  if (!ref) return null
  if (typeof ref === 'string') return ref.trim() || null
  const fullName = ref.fullName?.trim()
  if (fullName) return fullName
  if (ref.email) return ref.email.split('@')[0]
  return null
}

export function getMachineDirectRegisteredBy(machine: Machine): string | null {
  const direct =
    extractMachineUserName(machine.registeredBy) ||
    extractMachineUserName(machine.registeredByName) ||
    extractMachineUserName(machine.operatorName) ||
    extractMachineUserName(machine.userName) ||
    extractMachineUserName(machine.user) ||
    extractMachineUserName(machine.operator) ||
    extractMachineUserName(machine.createdBy)
  if (direct) return direct

  for (const batch of machine.batches ?? []) {
    const batchUserName = extractMachineUserName(batch.user)
    if (batchUserName) return batchUserName
  }

  return null
}

export function getMachineUserIds(machine: Machine): string[] {
  const ids = new Set<string>()
  const add = (value?: string | null) => {
    const trimmed = value?.trim()
    if (trimmed) ids.add(trimmed)
  }

  add(machine.userId)
  add(machine.registeredById)
  add(machine.createdById)
  add(machine.operatorId)
  add(machine.user?.id)
  add(machine.operator?.id)
  if (typeof machine.createdBy === 'object' && machine.createdBy) {
    add(machine.createdBy.id)
  }
  if (typeof machine.registeredBy === 'object' && machine.registeredBy) {
    add(machine.registeredBy.id)
  }

  for (const batch of machine.batches ?? []) {
    add(batch.userId)
    add(batch.user?.id)
  }

  return Array.from(ids)
}

export function getMachineRegisteredBy(machine: Machine): string {
  return getMachineDirectRegisteredBy(machine) || '—'
}

function formatMachinePhase(phase?: string): string {
  const trimmed = phase?.trim()
  if (!trimmed) return 'Mesophilic'
  const lower = trimmed.toLowerCase()
  if (lower.includes('complet')) return 'Completed'
  if (lower.includes('cool')) return 'Cooling'
  if (lower.includes('thermo')) return 'Thermophilic'
  if (lower.includes('meso')) return 'Mesophilic'
  return trimmed
}

export function getMachineCurrentBatch(
  machine: Machine
): { id: string; stage: string } | null {
  const activeBatch = machine.batches?.[0]
  if (!activeBatch) return null
  const phases = activeBatch.compostingPhases ?? []
  const latestPhase = phases[phases.length - 1]?.phaseName
  return {
    id: activeBatch.id,
    stage: formatMachinePhase(latestPhase),
  }
}
