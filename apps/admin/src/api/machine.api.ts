import { api } from '@sagana/shared/api/client'
import { batchApi } from './batch.api'
import { operatorApi } from './operator.api'
import { isDateInRange, isOnOrBeforeDate } from '@sagana/shared/lib/date-range'
import { createLogger } from '@sagana/shared/lib/logger'
import { paginateList } from '@sagana/shared/lib/utils'
import { getBatchPhase, getBatchDirectStartedBy, type CompostBatch } from '@/types/batch'
import { getOperatorName, type OperatorAccount } from '@/types/operator'
import {
  getMachineDirectRegisteredBy,
  getMachineUserIds,
  isMachineOnline,
  machineReadingsResponseSchema,
  type Machine,
  type MachineListResponse,
  type MachineQueryParams,
  type MachineReadingsQueryParams,
  type MachineReadingsResponse,
  type MachineStatsData,
} from '@/types/machine'

const logger = createLogger('MachineApi')

function doesBatchBelongToMachine(batch: CompostBatch, machine: Machine): boolean {
  if (batch.machineId === machine.id) return true
  return Boolean(
    batch.machineName && batch.machineName.toLowerCase() === machine.name.toLowerCase()
  )
}

function isBatchActive(batch: CompostBatch): boolean {
  const status = batch.status?.trim().toLowerCase() || ''
  const latestPhase =
    batch.compostingPhases?.[batch.compostingPhases.length - 1]?.phaseName?.trim().toLowerCase() ||
    ''
  return !batch.completionDate && !status.includes('complet') && !latestPhase.includes('complet')
}

function resolveBatchStageLabel(batch: CompostBatch): string {
  const phase = getBatchPhase(batch)
  if (phase === 'Completed') return 'Completed'
  const status = batch.status?.trim().toLowerCase() || ''
  const latestPhase =
    batch.compostingPhases?.[batch.compostingPhases.length - 1]?.phaseName?.trim().toLowerCase() ||
    ''
  if (status.includes('complet') || latestPhase.includes('complet')) return 'Completed'
  return phase
}

function findOperatorNameFromBatches(
  machine: Machine,
  batches: CompostBatch[],
  operatorById: Map<string, string>
): string | null {
  for (const batch of batches) {
    if (!doesBatchBelongToMachine(batch, machine)) continue
    const embeddedName = getBatchDirectStartedBy(batch)
    if (embeddedName) return embeddedName
    if (batch.userId) {
      const mappedName = operatorById.get(batch.userId)
      if (mappedName) return mappedName
    }
  }
  return null
}

function findCurrentMachineBatches(
  machine: Machine,
  batches: CompostBatch[]
): Machine['batches'] | undefined {
  const matching = batches.filter((b) => doesBatchBelongToMachine(b, machine))
  if (matching.length === 0) return undefined

  const active = matching
    .filter((b) => isBatchActive(b))
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())

  const selected =
    active.length > 0
      ? active
      : [...matching].sort(
        (a, b) =>
          new Date(b.completionDate || b.startDate).getTime() -
          new Date(a.completionDate || a.startDate).getTime()
      )

  return selected.map((b) => ({
    id: b.id,
    userId: b.userId,
    user: b.user
      ? { id: b.user.id, fullName: b.user.fullName ?? null, email: b.user.email }
      : undefined,
    compostingPhases: [{ phaseName: resolveBatchStageLabel(b) }],
  }))
}

function findDirectOperatorIdForMachine(
  machine: Machine,
  operatorById: Map<string, string>
): string | null {
  for (const id of getMachineUserIds(machine)) {
    const mappedName = operatorById.get(id)
    if (mappedName) return mappedName
  }
  return null
}

function findBarangayOperatorFallback(
  machine: Machine,
  operators: OperatorAccount[]
): { id: string; name: string } | null {
  const barangayOps = operators.filter((op) => op.barangayId === machine.barangayId)
  const activeBarangayOps = barangayOps.filter((op) => op.status === 'active')
  const matched =
    activeBarangayOps.length === 1
      ? activeBarangayOps[0]
      : barangayOps.length === 1
        ? barangayOps[0]
        : null
  return matched ? { id: matched.id, name: getOperatorName(matched) } : null
}

async function listOperatorsSafely(): Promise<OperatorAccount[]> {
  try {
    const raw = await operatorApi.list()
    return Array.isArray(raw) ? raw : []
  } catch (err) {
    logger.warn('Failed to fetch operators for machine name lookup:', err)
    return []
  }
}

async function listBatchesSafely(): Promise<CompostBatch[]> {
  try {
    return await batchApi.list()
  } catch (err) {
    logger.warn('Failed to fetch batches for machine registrant lookup:', err)
    return []
  }
}

async function enrichMachines(machines: Machine[]): Promise<Machine[]> {
  const needsOperatorLookup = machines.some((m) => !getMachineDirectRegisteredBy(m))
  const needsBatchLookup = machines.some((m) => !m.batches || m.batches.length === 0)
  if (!needsOperatorLookup && !needsBatchLookup) return machines

  const operators = needsOperatorLookup ? await listOperatorsSafely() : []
  const operatorById = new Map(operators.map((op) => [op.id, getOperatorName(op)]))

  const withDirectIds = machines.map((machine) => {
    if (getMachineDirectRegisteredBy(machine)) return machine
    const resolvedName = findDirectOperatorIdForMachine(machine, operatorById)
    return resolvedName ? { ...machine, registeredBy: resolvedName } : machine
  })

  const stillNeedsOperator = withDirectIds.some((m) => !getMachineDirectRegisteredBy(m))
  if (!needsBatchLookup && !stillNeedsOperator) {
    return withDirectIds
  }

  const batches = await listBatchesSafely()

  return withDirectIds.map((machine) => {
    const updatedBatches =
      machine.batches && machine.batches.length > 0
        ? machine.batches
        : findCurrentMachineBatches(machine, batches)

    const currentName = getMachineDirectRegisteredBy(machine)
    const batchResolvedName = currentName
      ? null
      : findOperatorNameFromBatches(machine, batches, operatorById)
    const barangayFallback =
      currentName || batchResolvedName
        ? null
        : findBarangayOperatorFallback(machine, operators)

    const resolvedName = batchResolvedName ?? barangayFallback?.name ?? null
    const resolvedUserId = !machine.userId ? (barangayFallback?.id ?? null) : null

    if (!updatedBatches && !resolvedName && !resolvedUserId) return machine

    return {
      ...machine,
      ...(updatedBatches ? { batches: updatedBatches } : {}),
      ...(resolvedName ? { registeredBy: resolvedName } : {}),
      ...(resolvedUserId ? { userId: resolvedUserId } : {}),
    }
  })
}

export const machineApi = {
  list: (): Promise<Machine[]> => api.get<Machine[]>('/machines'),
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
      `/machines/${encodeURIComponent(id)}/readings${qs ? `?${qs}` : ''}`
    )
    return machineReadingsResponseSchema.parse(raw)
  },
}

export async function fetchMachineReadings(
  machineId: string,
  params: MachineReadingsQueryParams = {}
): Promise<MachineReadingsResponse> {
  return machineApi.getReadings(machineId, params)
}

export async function fetchMachines(
  params: MachineQueryParams = {}
): Promise<MachineListResponse> {
  const {
    search = '',
    status = 'all',
    dateRange = 'all',
    page = 1,
    pageSize = 10,
  } = params

  const rawMachines = await machineApi.list()
  const allMachines = await enrichMachines(rawMachines)
  logger.debug('Fetched machines', { count: allMachines.length, status, dateRange })
  const q = search.trim().toLowerCase()

  const filtered = allMachines.filter((machine) => {
    const registeredBy = getMachineDirectRegisteredBy(machine)
    const userIds = getMachineUserIds(machine)
    const matchesSearch =
      !q ||
      machine.id.toLowerCase().includes(q) ||
      machine.name.toLowerCase().includes(q) ||
      Boolean(registeredBy && registeredBy.toLowerCase().includes(q)) ||
      userIds.some((id) => id.toLowerCase().includes(q))

    const machineStatus = isMachineOnline(machine) ? 'online' : 'offline'
    const matchesStatus =
      status === 'all' || machineStatus === status.toLowerCase()

    return matchesSearch && matchesStatus && isDateInRange(machine.createdAt, dateRange)
  })

  return paginateList(filtered, page, pageSize)
}

export async function fetchMachineStatsAsOf(asOf?: Date): Promise<MachineStatsData> {
  const allMachines = await machineApi.list()
  const scoped = asOf
    ? allMachines.filter((m) => isOnOrBeforeDate(m.createdAt, asOf))
    : allMachines
  const online = scoped.filter((m) => isMachineOnline(m)).length

  return {
    registered: scoped.length,
    online,
    offline: scoped.length - online,
  }
}

export function fetchMachineStats(): Promise<MachineStatsData> {
  return fetchMachineStatsAsOf()
}
