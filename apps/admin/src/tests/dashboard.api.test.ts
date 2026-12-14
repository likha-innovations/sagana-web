import { computeDashboardData, fetchDashboardData } from '@/api/dashboard.api'
import { api } from '@sagana/shared/api/client'
import { DATE_RANGE_OPTIONS, formatDateRangeLabel, resolveDateRange } from '@sagana/shared/lib/date-range'
import {
  buildDashboardKpiPdfRows,
  buildShareDistributionPdfRows,
} from '@/lib/export-dashboard-report'
import type { CompostBatch } from '@/types/batch'
import type { MachineStatsData } from '@/types/machine'
import type { OperatorStatsData } from '@/types/operator'

jest.mock('@/lib/pdf-utils', () => ({
  PDF_MARGIN: 16,
  SAGANA_BRAND: {},
}))

jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

describe('dashboard.api', () => {
  const machineStats: MachineStatsData = {
    registered: 5,
    online: 4,
    offline: 1,
  }

  const operatorStats: OperatorStatsData = {
    total: 3,
    active: 2,
    inactive: 1,
    barangayCode: 'QC-176',
    barangayName: 'Barangay 176-E',
  }

  const mockBatches: CompostBatch[] = [
    {
      id: 'CB2610QC001',
      machineId: 'm-1',
      userId: 'u-1',
      status: 'active',
      startDate: '2026-10-01T00:00:00Z',
      completionDate: null,
      totalWeight: 200,
      finalWeight: null,
      machineName: 'Machine 1',
      compostingPhases: [{ phaseName: 'Thermophilic' }],
      feedstocks: [],
      temperatureLogs: [],
    },
    {
      id: 'CB2609QC002',
      machineId: 'm-2',
      userId: 'u-2',
      status: 'completed',
      startDate: '2026-09-01T00:00:00Z',
      completionDate: '2026-09-20T00:00:00Z',
      totalWeight: 300,
      finalWeight: 180,
      machineName: 'Machine 2',
      user: { fullName: 'Maria Santos' },
      compostingPhases: [],
      feedstocks: [],
      temperatureLogs: [],
    },
  ]

  it('computes live KPIs and metrics directly from CompostBatch domain model', () => {
    const data = computeDashboardData(machineStats, operatorStats, mockBatches)

    expect(data.kpis).toBeDefined()
    // Total waste: 200 + 300 = 500
    const wasteKpi = data.kpis.find((k) => k.label === 'Total waste processed')
    expect(wasteKpi?.value).toBe('500')

    // Compost produced: 180
    const compostKpi = data.kpis.find((k) => k.label === 'Curing-ready compost produced')
    expect(compostKpi?.value).toBe('180')

    // Machines online: 4 / 5
    const machineKpi = data.kpis.find((k) => k.label === 'Machines online')
    expect(machineKpi?.value).toBe('4')
    expect(machineKpi?.unit).toBe('/ 5')

    // Operator accounts chart: 2 active, 1 suspended
    expect(data.userStatusData).toEqual([
      { name: 'Active', value: 2, color: '#97BC39' },
      { name: 'Suspended', value: 1, color: '#DCDBD5' },
    ])

    // Recent batches: 1 completed batch using id, machine, and completionDate
    expect(data.recentBatches).toHaveLength(1)
    expect(data.recentBatches[0].id).toBe('CB2609QC002')
    expect(data.recentBatches[0].machine).toBe('Machine 2')
    expect(data.recentBatches[0].completed).toBe('Sep 20, 2026')
    expect('account' in data.recentBatches[0]).toBe(false)
  })

  it('sorts completed recent batches descending by completionDate and does not count missing finalWeight as compost produced', () => {
    const data = computeDashboardData(machineStats, operatorStats, [
      ...mockBatches,
      {
        id: 'CB2609QC003',
        machineId: 'm-3',
        userId: 'u-3',
        status: 'completed',
        startDate: '2026-09-05T00:00:00Z',
        completionDate: '2026-09-25T00:00:00Z',
        totalWeight: 100,
        finalWeight: null,
        machineName: 'Machine 3',
        compostingPhases: [],
        feedstocks: [],
        temperatureLogs: [],
      },
    ])

    expect(data.kpis.find((k) => k.label === 'Curing-ready compost produced')?.value).toBe('180')
    expect(data.recentBatches.map((r) => r.id)).toEqual(['CB2609QC003', 'CB2609QC002'])
  })

  it('handles empty datasets gracefully without crashing', () => {
    const data = computeDashboardData(
      { registered: 0, online: 0, offline: 0 },
      { total: 0, active: 0, inactive: 0, barangayCode: '', barangayName: '' },
      []
    )

    expect(data.kpis).toHaveLength(5)
    expect(data.recentBatches).toEqual([])
    expect(data.totalThisMonth).toBe(0)
  })

  it('filters dashboard batches by selected custom month and zeroes out empty months', () => {
    const octData = computeDashboardData(
      machineStats,
      operatorStats,
      mockBatches,
      'custom:2026-10-01_2026-10-31'
    )
    expect(octData.kpis.find((k) => k.label === 'Total waste processed')?.value).toBe('200')
    expect(octData.phaseData.find((p) => p.name === 'Thermophilic')?.value).toBe(1)
    expect(octData.recentBatches).toHaveLength(0)

    const emptyMonth = computeDashboardData(
      { registered: 0, online: 0, offline: 0 },
      { total: 0, active: 0, inactive: 0, barangayCode: '', barangayName: 'Barangay 176-E' },
      mockBatches,
      'custom:2026-08-01_2026-08-31'
    )
    expect(emptyMonth.kpis.find((k) => k.label === 'Total waste processed')?.value).toBe('0')
    expect(emptyMonth.kpis.find((k) => k.label === 'Curing-ready compost produced')?.value).toBe('0')
    expect(emptyMonth.phaseData.every((p) => p.value === 0)).toBe(true)
    expect(emptyMonth.recentBatches).toEqual([])
    expect(emptyMonth.totalThisMonth).toBe(0)
  })

  it('excludes this-month from date range presets and resolves active presets cleanly', () => {
    expect(DATE_RANGE_OPTIONS.some((o) => o.value === 'this-month')).toBe(false)
    expect(DATE_RANGE_OPTIONS.map((o) => o.value)).toEqual(['all', '7d', '30d', 'this-year'])
    expect(resolveDateRange('all')).toBeNull()
    const yearRange = resolveDateRange('this-year')
    expect(yearRange).not.toBeNull()
    expect(yearRange?.start.getMonth()).toBe(0)
    expect(yearRange?.start.getDate()).toBe(1)
    expect(formatDateRangeLabel('all')).toBe('All Time')
    expect(formatDateRangeLabel('7d')).toBe('Last 7 Days')
    expect(formatDateRangeLabel('30d')).toBe('Last 30 Days')
    expect(formatDateRangeLabel('this-year')).toBe('This Year')
    expect(formatDateRangeLabel('custom:2026-10-01_2026-10-31')).toBe('Oct 1–31, 2026')
  })

  it('formats empty dashboard PDF rows with 0.0% totals, CO2 ASCII unit, and No Data status', () => {
    const emptyMonth = computeDashboardData(
      { registered: 0, online: 0, offline: 0 },
      { total: 0, active: 0, inactive: 0, barangayCode: '', barangayName: 'Barangay 176' },
      mockBatches,
      'custom:2026-08-01_2026-08-31'
    )

    const kpiRows = buildDashboardKpiPdfRows(emptyMonth.kpis)
    expect(kpiRows.every((row) => row[3] === 'No Data')).toBe(true)
    const methaneRow = kpiRows.find((row) => row[0] === 'Estimated avoided methane')
    expect(methaneRow?.[1]).toBe('0 kg CO2e')

    const { rows: phaseRows } = buildShareDistributionPdfRows(
      emptyMonth.phaseData,
      'Total Active Batches'
    )
    expect(phaseRows[phaseRows.length - 1]).toEqual(['Total Active Batches', '0', '0.0%'])

    const { rows: operatorRows } = buildShareDistributionPdfRows(
      emptyMonth.userStatusData,
      'Total Operator Accounts'
    )
    expect(operatorRows[operatorRows.length - 1]).toEqual(['Total Operator Accounts', '0', '0.0%'])
  })

  it('uses exact backend /emissions/methane calculation data for Estimated avoided methane in fetchDashboardData', async () => {
    const mockMethanePayload = {
      barangayId: 'brgy_176',
      baseline: 'managed_landfill',
      methodology: {
        standard: 'IPCC 2006 Volume 5 (Waste) Tier 1 / AR6 GWP100',
        parameters: {
          doc: 0.15,
          docf: 0.5,
          mcf: 1,
          f: 0.5,
          molecularWeightRatio: 1.3333,
          ox: 0.1,
          efLandfill: 0.045,
          efCompost: 0.004,
          netCh4Factor: 0.041,
          gwp100: 27.2,
          netCo2eFactor: 1.1152,
        },
      },
      summary: {
        batchCount: 2,
        totalGreensKg: 50,
        totalFeedstockKg: 75,
        avoidedCh4Kg: 2.05,
        avoidedCo2eKg: 55.76,
      },
      batches: [
        {
          batchId: 'CB2610QC001',
          machineId: 'm-1',
          machineName: 'Machine 1',
          barangayId: 'brgy_176',
          status: 'active',
          startDate: '2026-10-01T00:00:00Z',
          completionDate: null,
          greensWeightKg: 50,
          totalWeightKg: 75,
          avoidedCh4Kg: 2.05,
          avoidedCo2eKg: 55.76,
        },
      ],
    }

    jest.mocked(api.get).mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/emissions/methane')) {
        return mockMethanePayload
      }
      if (endpoint === '/operators') return []
      if (endpoint === '/machines') return []
      if (endpoint === '/batches') return []
      if (endpoint === '/barangays/code') return { code: 'ABC123' }
      return []
    })

    const data = await fetchDashboardData('custom:2026-10-01_2026-10-31')
    const methaneCall = jest
      .mocked(api.get)
      .mock.calls.find(([url]) => url.startsWith('/emissions/methane'))
    expect(methaneCall?.[0]).toContain('startDate=')
    expect(methaneCall?.[0]).toContain('endDate=')

    const methaneKpi = data.kpis.find((k) => k.label === 'Estimated avoided methane')
    expect(methaneKpi?.value).toBe('55.76')
    expect(methaneKpi?.unit).toBe('kg CO₂e')
    expect(methaneKpi?.delta).toBe('2.05 kg CH₄')
    expect(methaneKpi?.subtitle).toBe('2.05 kg CH₄')
    expect(data.methaneData).toEqual(mockMethanePayload)
  })
})
