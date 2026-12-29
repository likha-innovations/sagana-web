import { isOnOrBeforeDate } from '@sagana/shared/lib/date-range'
import { isDateInSuperadminRange, resolveSuperadminDateRange } from '@/lib/date-range'
import {
  isMachineAllocated,
  type AdminAccount,
  type BarangayOption,
  type SuperadminMachine,
  type SuperadminMachineBatch,
  type SuperadminMethaneBatch,
  type SuperadminMethaneData,
} from '@/types/admin'

export interface OverviewKpiSummary {
  totalBarangays: number
  activeBarangays: number
  totalAdmins: number
  activeAdmins: number
  pendingAdmins: number
  suspendedAdmins: number
  totalMachines: number
  onlineMachines: number
  offlineMachines: number
  allocatedMachines: number
  totalBatches: number
  activeBatches: number
  completedBatches: number
  avoidedCo2eKg: number
  avoidedCh4Kg: number
  totalFeedstockKg: number
}

export interface EmissionsTrendPoint {
  key: string
  label: string
  feedstockKg: number
  avoidedCo2eKg: number
  avoidedCh4Kg: number
  batchCount: number
}

export interface BarangayDeploymentPoint {
  id: string
  shortName: string
  fullName: string
  machines: number
  users: number
  batches: number
  status: string
}

export interface DonutSegment {
  name: string
  value: number
  color: string
}

export function formatCompactWeight(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0'
  if (Math.abs(value) >= 1000) {
    return `${Number((value / 1000).toFixed(2))} t`
  }
  return `${Number(value.toFixed(1))} kg`
}

export function formatExactKg(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0'
  return Number(value.toFixed(maxDecimals)).toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
  })
}

export function computeOverviewKpis(params: {
  barangays: BarangayOption[]
  admins: AdminAccount[]
  machines: SuperadminMachine[]
  batches: SuperadminMachineBatch[]
  methaneData?: SuperadminMethaneData | null
  dateRange?: string
}): OverviewKpiSummary {
  const {
    barangays,
    admins,
    machines,
    batches,
    methaneData,
    dateRange = 'all',
  } = params

  const asOf = resolveSuperadminDateRange(dateRange)?.end

  const scopedBarangays = asOf
    ? barangays.filter((b) => !b.createdAt || isOnOrBeforeDate(b.createdAt, asOf))
    : barangays
  const nonArchivedAdmins = admins
    .filter((a) => !a.archivedAt)
    .filter((a) => !asOf || isOnOrBeforeDate(a.createdAt, asOf))
  const scopedMachines = asOf
    ? machines.filter((m) => isOnOrBeforeDate(m.createdAt, asOf))
    : machines

  const scopedBatches =
    dateRange === 'all'
      ? batches
      : batches.filter((b) => isDateInSuperadminRange(b.startDate, dateRange))

  const activeBarangays = scopedBarangays.filter(
    (b) => (b.status || 'active').toLowerCase() === 'active'
  ).length
  const activeAdmins = nonArchivedAdmins.filter(
    (a) => a.status.toLowerCase() === 'active'
  ).length
  const pendingAdmins = nonArchivedAdmins.filter(
    (a) => a.status.toLowerCase() === 'pending'
  ).length
  const suspendedAdmins = nonArchivedAdmins.filter(
    (a) => a.status.toLowerCase() === 'suspended'
  ).length

  const onlineMachines = scopedMachines.filter(
    (m) => m.status.toLowerCase() === 'online'
  ).length
  const offlineMachines = Math.max(0, scopedMachines.length - onlineMachines)
  const allocatedMachines = scopedMachines.filter((m) => isMachineAllocated(m)).length

  const completedBatches = scopedBatches.filter(
    (b) => b.completionDate != null || b.status.toLowerCase() === 'completed'
  ).length
  const activeBatches = Math.max(0, scopedBatches.length - completedBatches)

  const fallbackFeedstockKg = scopedBatches.reduce(
    (sum, b) => sum + (Number(b.totalWeight) || 0),
    0
  )

  return {
    totalBarangays: scopedBarangays.length,
    activeBarangays,
    totalAdmins: nonArchivedAdmins.length,
    activeAdmins,
    pendingAdmins,
    suspendedAdmins,
    totalMachines: scopedMachines.length,
    onlineMachines,
    offlineMachines,
    allocatedMachines,
    totalBatches:
      scopedBatches.length > 0
        ? scopedBatches.length
        : methaneData?.summary.batchCount ?? 0,
    activeBatches,
    completedBatches,
    avoidedCo2eKg: methaneData?.summary.avoidedCo2eKg ?? 0,
    avoidedCh4Kg: methaneData?.summary.avoidedCh4Kg ?? 0,
    totalFeedstockKg:
      methaneData != null ? methaneData.summary.totalFeedstockKg : fallbackFeedstockKg,
  }
}

function shouldUseDailyBuckets(dates: Date[], dateRange: string): boolean {
  if (dateRange === '7d' || dateRange === 'this-month') return true
  const resolved = resolveSuperadminDateRange(dateRange)
  if (resolved) {
    const spanDays =
      (resolved.end.getTime() - resolved.start.getTime()) / (1000 * 60 * 60 * 24)
    if (spanDays <= 45) return true
  }
  if (dates.length <= 1) return true
  let minMs = dates[0].getTime()
  let maxMs = dates[0].getTime()
  for (const d of dates) {
    const ms = d.getTime()
    if (ms < minMs) minMs = ms
    if (ms > maxMs) maxMs = ms
  }
  return (maxMs - minMs) / (1000 * 60 * 60 * 24) <= 45
}

export function buildEmissionsTrendSeries(params: {
  methaneBatches?: SuperadminMethaneBatch[] | null
  batches?: SuperadminMachineBatch[]
  dateRange?: string
}): EmissionsTrendPoint[] {
  const { methaneBatches, batches = [], dateRange = 'all' } = params

  const useMethaneSource = Array.isArray(methaneBatches) && methaneBatches.length > 0

  const entries = useMethaneSource
    ? methaneBatches
        .map((b) => ({
          date: new Date(b.startDate),
          feedstockKg: Number(b.totalWeightKg) || 0,
          avoidedCo2eKg: Number(b.avoidedCo2eKg) || 0,
          avoidedCh4Kg: Number(b.avoidedCh4Kg) || 0,
        }))
        .filter((item) => !Number.isNaN(item.date.getTime()))
    : batches
        .filter((b) =>
          dateRange === 'all' ? true : isDateInSuperadminRange(b.startDate, dateRange)
        )
        .map((b) => ({
          date: new Date(b.startDate),
          feedstockKg: Number(b.totalWeight) || 0,
          avoidedCo2eKg: 0,
          avoidedCh4Kg: 0,
        }))
        .filter((item) => !Number.isNaN(item.date.getTime()))

  if (entries.length === 0) return []

  const daily = shouldUseDailyBuckets(
    entries.map((e) => e.date),
    dateRange
  )

  const buckets = new Map<string, EmissionsTrendPoint>()

  for (const entry of entries) {
    const d = entry.date
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')

    const key = daily ? `${year}-${month}-${day}` : `${year}-${month}`
    const label = daily
      ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

    const existing = buckets.get(key)
    if (existing) {
      existing.feedstockKg = Number((existing.feedstockKg + entry.feedstockKg).toFixed(2))
      existing.avoidedCo2eKg = Number(
        (existing.avoidedCo2eKg + entry.avoidedCo2eKg).toFixed(2)
      )
      existing.avoidedCh4Kg = Number(
        (existing.avoidedCh4Kg + entry.avoidedCh4Kg).toFixed(3)
      )
      existing.batchCount += 1
    } else {
      buckets.set(key, {
        key,
        label,
        feedstockKg: Number(entry.feedstockKg.toFixed(2)),
        avoidedCo2eKg: Number(entry.avoidedCo2eKg.toFixed(2)),
        avoidedCh4Kg: Number(entry.avoidedCh4Kg.toFixed(3)),
        batchCount: 1,
      })
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key))
}

function shortenBarangayLabel(name: string): string {
  return name.replace(/^Barangay\s+/i, 'Brgy. ')
}

export function buildBarangayDeploymentSeries(params: {
  barangays: BarangayOption[]
  machines: SuperadminMachine[]
  batches: SuperadminMachineBatch[]
  methaneBatches?: SuperadminMethaneBatch[] | null
  dateRange?: string
  limit?: number
}): BarangayDeploymentPoint[] {
  const { barangays, machines, batches, methaneBatches, dateRange = 'all', limit = 8 } = params
  const asOf = resolveSuperadminDateRange(dateRange)?.end
  const scopedBarangays = asOf
    ? barangays.filter((b) => !b.createdAt || isOnOrBeforeDate(b.createdAt, asOf))
    : barangays
  if (scopedBarangays.length === 0) return []

  const scopedMachines = asOf
    ? machines.filter((m) => isOnOrBeforeDate(m.createdAt, asOf))
    : machines

  const machineBarangayById = new Map<string, string>()
  const machineCountByBarangay = new Map<string, number>()

  for (const m of scopedMachines) {
    if (m.barangayId) {
      machineBarangayById.set(m.id, m.barangayId)
      machineCountByBarangay.set(
        m.barangayId,
        (machineCountByBarangay.get(m.barangayId) ?? 0) + 1
      )
    }
  }

  const batchCountByBarangay = new Map<string, number>()
  if (Array.isArray(methaneBatches) && methaneBatches.length > 0) {
    for (const mb of methaneBatches) {
      if (mb.barangayId) {
        batchCountByBarangay.set(
          mb.barangayId,
          (batchCountByBarangay.get(mb.barangayId) ?? 0) + 1
        )
      }
    }
  } else {
    const scopedBatches =
      dateRange === 'all'
        ? batches
        : batches.filter((b) => isDateInSuperadminRange(b.startDate, dateRange))
    for (const b of scopedBatches) {
      const brgyId = b.barangayId || machineBarangayById.get(b.machineId)
      if (brgyId) {
        batchCountByBarangay.set(brgyId, (batchCountByBarangay.get(brgyId) ?? 0) + 1)
      }
    }
  }

  return scopedBarangays
    .map((b) => {
      const machineCount =
        machines.length > 0
          ? machineCountByBarangay.get(b.id) ?? 0
          : b.machineCount ?? 0
      return {
        id: b.id,
        shortName: shortenBarangayLabel(b.name),
        fullName: b.name,
        machines: machineCount,
        users: b.userCount ?? 0,
        batches: batchCountByBarangay.get(b.id) ?? 0,
        status: b.status || 'active',
      }
    })
    .sort((a, b) => {
      const scoreDiff =
        b.machines * 2 + b.users + b.batches - (a.machines * 2 + a.users + a.batches)
      if (scoreDiff !== 0) return scoreDiff
      return a.fullName.localeCompare(b.fullName, undefined, { numeric: true })
    })
    .slice(0, limit)
}

export function buildMachineFleetSegments(
  machines: SuperadminMachine[],
  dateRange = 'all'
): DonutSegment[] {
  const asOf = resolveSuperadminDateRange(dateRange)?.end
  const scoped = asOf
    ? machines.filter((m) => isOnOrBeforeDate(m.createdAt, asOf))
    : machines
  const online = scoped.filter((m) => m.status.toLowerCase() === 'online').length
  const offline = Math.max(0, scoped.length - online)
  return [
    { name: 'Online', value: online, color: '#518251' },
    { name: 'Offline', value: offline, color: '#D99B26' },
  ]
}

export function buildAdminStatusSegments(
  admins: AdminAccount[],
  dateRange = 'all'
): DonutSegment[] {
  const asOf = resolveSuperadminDateRange(dateRange)?.end
  const visible = admins
    .filter((a) => !a.archivedAt)
    .filter((a) => !asOf || isOnOrBeforeDate(a.createdAt, asOf))
  const active = visible.filter((a) => a.status.toLowerCase() === 'active').length
  const pending = visible.filter((a) => a.status.toLowerCase() === 'pending').length
  const suspended = visible.filter((a) => a.status.toLowerCase() === 'suspended').length
  return [
    { name: 'Active', value: active, color: '#518251' },
    { name: 'Pending', value: pending, color: '#D99B26' },
    { name: 'Suspended', value: suspended, color: '#E84C4C' },
  ]
}
