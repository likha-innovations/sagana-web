import {
  Recycle,
  Sprout,
  Wind,
  Cpu,
  Clock,
} from 'lucide-react'
import { api } from '@sagana/shared/api/client'
import type {
  DashboardData,
  MethaneEmissionsData,
  MethaneEmissionsSummary,
} from '@/types/dashboard'
import type { KpiCardProps } from '@/components/dashboard/kpi-card'
import type { ActiveBatchPhase } from '@/components/dashboard/active-batches-chart'
import type { UserStatusSegment } from '@/components/dashboard/user-status-chart'
import type { BatchRow } from '@/components/dashboard/recent-batches-table'
import {
  type CompostBatch,
  getBatchPhase,
  getDaysComposting,
  formatBatchDate,
} from '@/types/batch'
import { applyOperatorNamesToBatches, batchApi } from './batch.api'
import { fetchMachineStatsAsOf } from './machine.api'
import type { MachineStatsData } from '@/types/machine'
import { createLogger } from '@sagana/shared/lib/logger'
import { isDateInRange, resolveDateRange } from '@sagana/shared/lib/date-range'

const logger = createLogger('Dashboard')
import { fetchOperatorStatsAsOf, operatorApi } from './operator.api'
import type { OperatorAccount, OperatorStatsData } from '@/types/operator'

export type { MethaneEmissionsSummary, MethaneEmissionsData }

function formatExactNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return Number(value.toFixed(4)).toString()
}

function extractMethaneSummary(
  input?: MethaneEmissionsSummary | MethaneEmissionsData | null
): { summary: MethaneEmissionsSummary | null; data: MethaneEmissionsData | null } {
  if (!input) return { summary: null, data: null }
  if ('summary' in input) {
    return { summary: input.summary, data: input }
  }
  return { summary: input, data: null }
}

export function computeDashboardData(
  machineStats: MachineStatsData,
  operatorStats: OperatorStatsData,
  batches: CompostBatch[],
  dateRange = 'all',
  methaneInput?: MethaneEmissionsSummary | MethaneEmissionsData | null
): DashboardData {
  const { summary: methaneSummary, data: methaneData } =
    extractMethaneSummary(methaneInput)
  const scopedBatches =
    dateRange && dateRange !== 'all'
      ? batches.filter((b) => isDateInRange(b.startDate, dateRange))
      : batches

  const completedBatches = scopedBatches.filter(
    (b) => b.completionDate != null || b.status?.toLowerCase() === 'completed'
  )
  const activeBatches = scopedBatches.filter(
    (b) => !b.completionDate && b.status?.toLowerCase() !== 'completed'
  )

  const totalWaste = scopedBatches.reduce((sum, b) => sum + (b.totalWeight ?? 0), 0)
  const compostProducedNum = completedBatches.reduce(
    (sum, b) => sum + (b.finalWeight ?? 0),
    0
  )
  const avoidedMethane = methaneSummary ? methaneSummary.avoidedCo2eKg : 0
  const avoidedCh4 = methaneSummary ? methaneSummary.avoidedCh4Kg : 0
  const avoidedCh4Label = `${formatExactNumber(avoidedCh4)} kg CH₄`

  const avgDays =
    completedBatches.length > 0
      ? Math.round(
          completedBatches.reduce((s, b) => s + getDaysComposting(b), 0) /
            completedBatches.length
        )
      : 0

  const kpis: KpiCardProps[] = [
    {
      label: 'Total waste processed',
      value:
        totalWaste % 1 === 0 ? totalWaste.toFixed(0) : totalWaste.toFixed(1),
      unit: 'kg',
      delta: `${scopedBatches.length} batches`,
      deltaTone: 'good',
      icon: Recycle,
    },
    {
      label: 'Curing-ready compost produced',
      value:
        compostProducedNum % 1 === 0
          ? compostProducedNum.toFixed(0)
          : compostProducedNum.toFixed(1),
      unit: 'kg',
      delta: `${completedBatches.length} completed`,
      deltaTone: 'good',
      icon: Sprout,
    },
    {
      label: 'Estimated avoided methane',
      value: formatExactNumber(avoidedMethane),
      unit: 'kg CO₂e',
      delta: avoidedCh4Label,
      subtitle: avoidedCh4Label,
      deltaTone: 'good',
      icon: Wind,
    },
    {
      label: 'Machines online',
      value: String(machineStats.online),
      unit: `/ ${machineStats.registered}`,
      delta:
        machineStats.registered > 0
          ? `${machineStats.online}/${machineStats.registered}`
          : '0',
      deltaTone: 'good',
      icon: Cpu,
    },
    {
      label: 'Avg. days to stabilization',
      value: String(avgDays),
      unit: 'days',
      delta: completedBatches.length > 0 ? `${avgDays} days` : 'N/A',
      deltaTone: 'good',
      icon: Clock,
    },
  ]


  let coolingCount = 0
  let thermophilicCount = 0
  let mesophilicCount = 0

  for (const b of activeBatches) {
    const phase = getBatchPhase(b)
    if (phase === 'Cooling') coolingCount++
    else if (phase === 'Thermophilic') thermophilicCount++
    else if (phase === 'Mesophilic') mesophilicCount++
  }

  const phaseData: ActiveBatchPhase[] = [
    { name: 'Cooling', value: coolingCount, color: '#C9E752' },
    { name: 'Thermophilic', value: thermophilicCount, color: '#97BC39' },
    { name: 'Mesophilic', value: mesophilicCount, color: '#566811' },
  ]


  const userStatusData: UserStatusSegment[] = [
    { name: 'Active', value: operatorStats.active, color: '#97BC39' },
    { name: 'Suspended', value: operatorStats.inactive, color: '#DCDBD5' },
  ]


  const recentBatches: BatchRow[] = [...completedBatches]
    .sort((a, b) => {
      const timeA = new Date(a.completionDate || a.startDate).getTime()
      const timeB = new Date(b.completionDate || b.startDate).getTime()
      return timeB - timeA
    })
    .slice(0, 5)
    .map((b) => ({
      id: b.id,
      barangay: operatorStats.barangayName !== 'Unknown' ? operatorStats.barangayName : 'Assigned Barangay',
      machine: b.machineName || 'Machine',
      weight: `${b.totalWeight} kg`,
      days: `${getDaysComposting(b)} days`,
      completed: formatBatchDate(b.completionDate || b.startDate),
    }))

  return {
    kpis,
    phaseData,
    userStatusData,
    recentBatches,
    totalThisMonth: completedBatches.length,
    barangayName:
      operatorStats.barangayName && operatorStats.barangayName !== 'Unknown'
        ? operatorStats.barangayName
        : undefined,
    methaneData,
  }
}

async function fetchMethaneData(
  dateRange = 'all'
): Promise<MethaneEmissionsData | null> {
  try {
    const resolved = resolveDateRange(dateRange)
    const search = new URLSearchParams()
    if (resolved) {
      search.set('startDate', resolved.start.toISOString())
      search.set('endDate', resolved.end.toISOString())
    }
    const qs = search.toString()
    const raw = await api.get<Partial<MethaneEmissionsData>>(
      `/emissions/methane${qs ? `?${qs}` : ''}`
    )
    if (!raw?.summary || typeof raw.summary.avoidedCo2eKg !== 'number') {
      return null
    }
    return {
      barangayId: raw.barangayId ?? null,
      baseline: raw.baseline ?? 'managed_landfill',
      methodology: raw.methodology ?? null,
      summary: {
        batchCount: raw.summary.batchCount ?? 0,
        totalGreensKg: raw.summary.totalGreensKg ?? 0,
        totalFeedstockKg: raw.summary.totalFeedstockKg ?? 0,
        avoidedCh4Kg: raw.summary.avoidedCh4Kg ?? 0,
        avoidedCo2eKg: raw.summary.avoidedCo2eKg,
      },
      batches: Array.isArray(raw.batches) ? raw.batches : [],
    }
  } catch (err) {
    logger.warn('Failed to fetch methane emissions summary:', err)
    return null
  }
}

export async function fetchDashboardData(dateRange = 'all'): Promise<DashboardData> {
  const resolved = resolveDateRange(dateRange)
  const asOf = resolved?.end

  const [machineStats, operatorStats, rawBatches, operators, methaneData] =
    await Promise.all([
      fetchMachineStatsAsOf(asOf).catch((err) => {
        logger.warn('Failed to fetch machine stats:', err)
        return { registered: 0, online: 0, offline: 0 }
      }),
      fetchOperatorStatsAsOf(asOf).catch((err) => {
        logger.warn('Failed to fetch operator stats:', err)
        return {
          total: 0,
          active: 0,
          inactive: 0,
          barangayCode: '',
          barangayName: '',
        }
      }),
      batchApi.list().catch((err) => {
        logger.warn('Failed to fetch batches:', err)
        return []
      }),
      operatorApi
        .list()
        .then((res) => (Array.isArray(res) ? res : []))
        .catch((err) => {
          logger.warn('Failed to fetch operators for recent batches:', err)
          return [] as OperatorAccount[]
        }),
      fetchMethaneData(dateRange),
    ])

  const batches = applyOperatorNamesToBatches(rawBatches, operators)
  return computeDashboardData(
    machineStats,
    operatorStats,
    batches,
    dateRange,
    methaneData
  )
}
