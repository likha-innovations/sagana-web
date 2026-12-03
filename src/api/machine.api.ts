import { api } from './client'
import { batchApi } from './batch.api'
import { operatorApi } from './operator.api'
import { isDateInRange, isOnOrBeforeDate } from '@/lib/date-range'
import { createLogger } from '@/lib/logger'
import { paginateList } from '@/lib/utils'
import { getBatchPhase, getBatchStartedBy, type CompostBatch } from '@/types/batch'
import { getOperatorName, type OperatorAccount } from '@/types/operator'
import {
  getMachineDirectRegisteredBy,
  isMachineOnline,
  type Machine,
  type MachineListResponse,
  type MachineQueryParams,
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
    const embeddedName = getBatchStartedBy(batch)
    if (embeddedName !== 'Operator') return embeddedName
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
    user: b.user ? { fullName: b.user.fullName ?? null, email: b.user.email } : undefined,
    compostingPhases: [{ phaseName: resolveBatchStageLabel(b) }],
  }))
}

function findDirectOperatorIdForMachine(
  machine: Machine,
  operatorById: Map<string, string>
): string | null {
  const createdById =
    typeof machine.createdBy === 'object' && machine.createdBy ? machine.createdBy.id : undefined
  const candidateId =
    machine.registeredById ||
    machine.userId ||
    machine.createdById ||
    machine.operatorId ||
    machine.user?.id ||
    machine.operator?.id ||
    createdById ||
    machine.batches?.find((b) => b.userId)?.userId
  return candidateId ? operatorById.get(candidateId) ?? null : null
}

function findBarangayOperatorFallback(
  machine: Machine,
  operators: OperatorAccount[]
): string | null {
  const barangayOps = operators.filter((op) => op.barangayId === machine.barangayId)
  const activeBarangayOps = barangayOps.filter((op) => op.status === 'active')
  if (activeBarangayOps.length === 1) return getOperatorName(activeBarangayOps[0])
  if (barangayOps.length === 1) return getOperatorName(barangayOps[0])
  return null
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
    const resolvedName = currentName
      ? null
      : findOperatorNameFromBatches(machine, batches, operatorById) ||
      findBarangayOperatorFallback(machine, operators)

    if (!updatedBatches && !resolvedName) return machine

    return {
      ...machine,
      ...(updatedBatches ? { batches: updatedBatches } : {}),
      ...(resolvedName ? { registeredBy: resolvedName } : {}),
    }
  })
}

export const machineApi = {
  list: (): Promise<Machine[]> => api.get<Machine[]>('/machines'),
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
    const matchesSearch =
      !q ||
      machine.id.toLowerCase().includes(q) ||
      machine.name.toLowerCase().includes(q)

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
