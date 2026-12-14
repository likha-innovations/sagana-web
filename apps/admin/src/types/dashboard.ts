import { Recycle, Sprout, Wind, Cpu, Clock } from 'lucide-react'
import type { KpiCardProps } from '@/components/dashboard/kpi-card'
import type { ActiveBatchPhase } from '@/components/dashboard/active-batches-chart'
import type { UserStatusSegment } from '@/components/dashboard/user-status-chart'
import type { BatchRow } from '@/components/dashboard/recent-batches-table'

export interface MethaneEmissionsSummary {
  batchCount: number
  totalGreensKg: number
  totalFeedstockKg: number
  avoidedCh4Kg: number
  avoidedCo2eKg: number
}

export interface MethaneMethodologyParameters {
  doc: number
  docf: number
  mcf: number
  f: number
  molecularWeightRatio: number
  ox: number
  efLandfill: number
  efCompost: number
  netCh4Factor: number
  gwp100: number
  netCo2eFactor: number
}

export interface MethaneMethodology {
  standard: string
  parameters: MethaneMethodologyParameters
}

export interface MethaneBatchBreakdown {
  batchId: string
  machineId: string
  machineName: string
  barangayId: string
  status: string
  startDate: string
  completionDate: string | null
  greensWeightKg: number
  totalWeightKg: number
  avoidedCh4Kg: number
  avoidedCo2eKg: number
}

export interface MethaneEmissionsData {
  barangayId: string | null
  baseline: string
  methodology?: MethaneMethodology | null
  summary: MethaneEmissionsSummary
  batches: MethaneBatchBreakdown[]
}

export interface DashboardData {
  kpis: KpiCardProps[]
  phaseData: ActiveBatchPhase[]
  userStatusData: UserStatusSegment[]
  recentBatches: BatchRow[]
  totalThisMonth: number
  barangayName?: string
  methaneData?: MethaneEmissionsData | null
}

export const emptyDashboardData: DashboardData = {
  kpis: [
    {
      label: 'Total waste processed',
      value: '0',
      unit: 'kg',
      delta: '0 batches',
      deltaTone: 'good',
      icon: Recycle,
    },
    {
      label: 'Curing-ready compost produced',
      value: '0',
      unit: 'kg',
      delta: '0 completed',
      deltaTone: 'good',
      icon: Sprout,
    },
    {
      label: 'Estimated avoided methane',
      value: '0',
      unit: 'kg CO₂e',
      delta: '0 kg CH₄',
      subtitle: '0 kg CH₄',
      deltaTone: 'good',
      icon: Wind,
    },
    {
      label: 'Machines online',
      value: '0',
      unit: '/ 0',
      delta: '0',
      deltaTone: 'good',
      icon: Cpu,
    },
    {
      label: 'Avg. days to stabilization',
      value: '0',
      unit: 'days',
      delta: 'N/A',
      deltaTone: 'good',
      icon: Clock,
    },
  ],
  phaseData: [
    { name: 'Cooling', value: 0, color: '#C9E752' },
    { name: 'Thermophilic', value: 0, color: '#97BC39' },
    { name: 'Mesophilic', value: 0, color: '#566811' },
  ],
  userStatusData: [
    { name: 'Active', value: 0, color: '#97BC39' },
    { name: 'Suspended', value: 0, color: '#DCDBD5' },
  ],
  recentBatches: [],
  totalThisMonth: 0,
  methaneData: null,
}

export const defaultDashboardData: DashboardData = emptyDashboardData
export const initialDashboardData: DashboardData = emptyDashboardData
