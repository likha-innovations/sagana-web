jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}))

import { api } from '@sagana/shared/api/client'
import { fetchAllAuditLogs, fetchAuditLogs } from '@sagana/shared/api/audit-log'
import { ApiError } from '@sagana/shared/types/api'
import { superadminApi } from '@/api/superadmin.api'
import {
  isValidEmail,
  isValidMacAddress,
  normalizeMacAddress,
  sanitizeMacAddressInput,
  sanitizeNoEmoji,
  sanitizePasswordInput,
  sanitizePersonNameInput,
} from '@/lib/input-validation'
import {
  formatSuperadminDateRangeLabel,
  resolveSuperadminDateRange,
  SUPERADMIN_DATE_RANGE_OPTIONS,
} from '@/lib/date-range'
import {
  clampPage,
  computeAdminSummaryCounts,
  computeBarangaySummaryCounts,
  computeMachineSummaryCounts,
  filterAdminsForTable,
  filterBarangays,
  filterMachines,
  resolveRegistrationCode,
  sortAdmins,
  sortBarangays,
  sortMachines,
  summarizeSettledResults,
} from '@/lib/directory-filters'
import {
  buildAdminExportRows,
  buildAuditLogExportRows,
  buildBarangayExportRows,
  buildMachineExportRows,
} from '@/lib/export-reports'
import {
  buildAdminStatusSegments,
  buildBarangayDeploymentSeries,
  buildEmissionsTrendSeries,
  buildMachineFleetSegments,
  computeOverviewKpis,
} from '@/lib/overview-metrics'
import {
  buildOverviewCsvRows,
  buildOverviewKpiRows,
  buildOverviewShareRows,
} from '@/lib/export-overview-report'
import type {
  AdminAccount,
  BarangayOption,
  SuperadminMachine,
  SuperadminMachineBatch,
  SuperadminMethaneData,
} from '@/types/admin'

describe('superadmin input validation & date range', () => {
  it('sanitizes names by removing emojis, special chars, and double spaces', () => {
    expect(sanitizePersonNameInput('Juan😀  Dela@  Cruz!!')).toBe('Juan Dela Cruz')
    expect(sanitizePersonNameInput('   Maria123   Clara')).toBe('Maria Clara')
    expect(sanitizeNoEmoji('Search 🚀 query')).toBe('Search  query')
  })

  it('strips spaces and emojis from passwords and validates emails', () => {
    expect(sanitizePasswordInput('Pass 🔒 Word 123!')).toBe('PassWord123!')
    expect(isValidEmail('admin@sagana.ph')).toBe(true)
    expect(isValidEmail('invalid-email')).toBe(false)
  })

  it('resolves superadmin date range presets including this-month and custom range', () => {
    expect(SUPERADMIN_DATE_RANGE_OPTIONS.map((o) => o.value)).toEqual([
      'all',
      '7d',
      'this-month',
      'this-year',
    ])
    const monthRange = resolveSuperadminDateRange('this-month')
    expect(monthRange?.start.getDate()).toBe(1)
    expect(formatSuperadminDateRangeLabel('this-month')).toBe('This Month')
    expect(formatSuperadminDateRangeLabel('custom:2026-10-01_2026-10-15')).toBe(
      'Oct 1–15, 2026'
    )
  })
})

describe('superadmin filtering, dynamic summary counts, sorting, and export rows', () => {
  const sampleAdmins: AdminAccount[] = [
    {
      id: 'adm_2',
      barangayId: 'brgy_176',
      firstName: 'Ana',
      lastName: 'Reyes',
      email: 'ana@example.com',
      role: 'admin',
      status: 'active',
      createdAt: '2026-12-01T10:00:00.000Z',
      barangay: { id: 'brgy_176', name: 'Barangay 176' },
    },
    {
      id: 'adm_1',
      barangayId: 'brgy_170',
      firstName: 'Zed',
      lastName: 'Santos',
      email: 'zed@example.com',
      role: 'admin',
      status: 'suspended',
      createdAt: '2026-12-05T10:00:00.000Z',
      barangay: { id: 'brgy_170', name: 'Barangay 170' },
    },
    {
      id: 'adm_3',
      barangayId: 'brgy_176',
      firstName: 'Ben',
      lastName: 'Cruz',
      email: 'ben@example.com',
      role: 'admin',
      status: 'pending',
      createdAt: '2026-11-15T10:00:00.000Z',
      barangay: { id: 'brgy_176', name: 'Barangay 176' },
    },
  ]

  const sampleBarangays: BarangayOption[] = [
    {
      id: 'B-002',
      name: 'Barangay 176',
      status: 'active',
      createdAt: '2026-12-02T00:00:00.000Z',
    },
    {
      id: 'B-001',
      name: 'Barangay 170',
      status: 'inactive',
      createdAt: '2026-12-10T00:00:00.000Z',
    },
  ]

  it('dynamically computes admin summary counts and table rows for active filters', () => {
    expect(
      computeAdminSummaryCounts(sampleAdmins, {
        search: '',
        status: 'all',
        barangayId: 'all',
        dateRange: 'all',
      })
    ).toEqual({ total: 3, active: 2, suspended: 1 })

    expect(
      computeAdminSummaryCounts(sampleAdmins, {
        search: '',
        status: 'all',
        barangayId: 'brgy_176',
        dateRange: 'all',
      })
    ).toEqual({ total: 2, active: 2, suspended: 0 })

    expect(
      computeAdminSummaryCounts(sampleAdmins, {
        search: '',
        status: 'suspended',
        barangayId: 'all',
        dateRange: 'all',
      })
    ).toEqual({ total: 1, active: 0, suspended: 1 })

    const activeTable = filterAdminsForTable(sampleAdmins, {
      search: '',
      status: 'all',
      barangayId: 'all',
      dateRange: 'all',
    })
    expect(activeTable.map((a) => a.id)).toEqual(['adm_2', 'adm_3'])
  })

  it('sorts admins and barangays ascending/descending and builds export rows', () => {
    expect(sortAdmins(sampleAdmins, 'name', 'asc').map((a) => a.id)).toEqual([
      'adm_2',
      'adm_3',
      'adm_1',
    ])
    expect(sortAdmins(sampleAdmins, 'name', 'desc').map((a) => a.id)).toEqual([
      'adm_1',
      'adm_3',
      'adm_2',
    ])

    expect(
      computeBarangaySummaryCounts(sampleBarangays, {
        search: '',
        status: 'all',
        dateRange: 'custom:2026-12-01_2026-12-05',
      })
    ).toEqual({ total: 1, active: 1, inactive: 0 })

    expect(
      filterBarangays(sampleBarangays, {
        search: '170',
        status: 'all',
        dateRange: 'all',
      }).map((b) => b.id)
    ).toEqual(['B-001'])

    expect(
      sortBarangays(sampleBarangays, 'id', 'asc').map((b) => b.id)
    ).toEqual(['B-001', 'B-002'])

    const adminRows = buildAdminExportRows([sampleAdmins[0]])
    expect(adminRows[0][0]).toBe('adm_2')
    expect(adminRows[0][1]).toBe('Ana Reyes')

    const brgyRows = buildBarangayExportRows([sampleBarangays[0]])
    expect(brgyRows[0][0]).toBe('B-002')
    expect(brgyRows[0][1]).toBe('Barangay 176')
  })
})

describe('superadminApi backend integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('wires real superadmin barangays, audit-logs, barangay code, machines, and operators endpoints', async () => {
    jest.mocked(api.get).mockResolvedValueOnce([
      {
        id: 'B-7K9P',
        name: 'Barangay 181',
        code: 'ABC123',
        status: 'active',
        createdAt: '2026-10-10T00:00:00.000Z',
        userCount: 2,
        machineCount: 1,
      },
    ])
    const barangays = await superadminApi.listBarangays()
    expect(api.get).toHaveBeenCalledWith('/superadmin/barangays')
    expect(barangays[0].code).toBe('ABC123')

    jest
      .mocked(api.get)
      .mockResolvedValueOnce({
        items: [
          {
            id: 'AD-1',
            actorId: 'user_1',
            actorRole: 'admin',
            action: 'batch.start',
            entityType: 'batch',
            description: 'Started batch',
            createdAt: '2026-12-10T00:00:00.000Z',
          },
        ],
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: 'AD-2',
            actorId: 'sa_1',
            actorRole: 'superadmin',
            action: 'admin.update',
            entityType: 'user',
            entityId: 'user_1',
            description: 'Updated barangay admin profile',
            createdAt: '2026-12-12T00:00:00.000Z',
          },
        ],
      })
    const adminLogs = await superadminApi.listAdminAuditLogs('user_1')
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?actorId=user_1&limit=100&offset=0'
    )
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?entityId=user_1&limit=100&offset=0'
    )
    expect(adminLogs.map((l) => l.id)).toEqual(['AD-2', 'AD-1'])

    jest.mocked(api.get).mockResolvedValueOnce({ items: [] })
    await superadminApi.listMachineAuditLogs('M1')
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?action=machine.register&entityType=machine&entityId=M1&limit=50&offset=0'
    )

    jest.mocked(api.get).mockResolvedValue({ items: [] })
    await superadminApi.listBarangayAuditLogs('brgy_176')
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?barangayId=brgy_176&limit=100&offset=0'
    )

    jest.mocked(api.get).mockResolvedValue([])
    await superadminApi.listBarangayMachines('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/machines?barangayId=brgy_176')

    await superadminApi.listBarangayOperators('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/operators?barangayId=brgy_176')

    jest
      .mocked(api.get)
      .mockResolvedValueOnce({ code: 'ABC123' })
    const fetchedCode = await superadminApi.getBarangayCode('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/superadmin/barangays/brgy_176/code')
    expect(fetchedCode.code).toBe('ABC123')

    jest
      .mocked(api.get)
      .mockRejectedValueOnce(new ApiError(404, 'Cannot GET /superadmin/barangays/brgy_176/code'))
      .mockResolvedValueOnce({ code: 'FALLBACK' })
    const fallbackCode = await superadminApi.getBarangayCode('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/barangays/code?barangayId=brgy_176')
    expect(fallbackCode.code).toBe('FALLBACK')

    jest.mocked(api.post).mockResolvedValueOnce({ barangayId: 'brgy_176', code: 'NEW123' })
    const rotated = await superadminApi.rotateBarangayCode('brgy_176')
    expect(api.post).toHaveBeenCalledWith('/superadmin/barangays/brgy_176/code/rotate')
    expect(rotated.code).toBe('NEW123')

    jest
      .mocked(api.post)
      .mockRejectedValueOnce(new ApiError(404, 'Cannot POST /superadmin/barangays/brgy_176/code/rotate'))
      .mockResolvedValueOnce({ barangayId: 'brgy_176', code: 'ROT456' })
    const rotatedFallback = await superadminApi.rotateBarangayCode('brgy_176')
    expect(api.post).toHaveBeenCalledWith('/barangays/code/rotate?barangayId=brgy_176')
    expect(rotatedFallback.code).toBe('ROT456')
  })

  it('wires admin and barangay mutation endpoints directly', async () => {
    jest
      .mocked(api.patch)
      .mockResolvedValueOnce({
        id: 'u1',
        barangayId: 'b1',
        firstName: 'Updated',
        lastName: 'Admin',
        email: 'u1@example.com',
        role: 'admin',
        status: 'active',
        createdAt: '2026-12-01T00:00:00.000Z',
      })
      .mockResolvedValueOnce({
        id: 'u1',
        barangayId: 'b1',
        firstName: 'Updated',
        lastName: 'Admin',
        email: 'u1@example.com',
        role: 'admin',
        status: 'suspended',
        archivedAt: '2026-12-17T00:00:00.000Z',
        createdAt: '2026-12-01T00:00:00.000Z',
      })
      .mockResolvedValueOnce({
        id: 'b1',
        name: 'Barangay Renamed',
        status: 'inactive',
      })

    const updatedAdmin = await superadminApi.updateAdmin('u1', {
      firstName: 'Updated',
      lastName: 'Admin',
    })
    expect(api.patch).toHaveBeenCalledWith('/superadmin/admins/u1', {
      firstName: 'Updated',
      lastName: 'Admin',
    })
    expect(updatedAdmin.firstName).toBe('Updated')

    const suspendedAdmin = await superadminApi.updateAdminStatus('u1', 'suspended')
    expect(api.patch).toHaveBeenCalledWith('/superadmin/admins/u1/status', {
      status: 'suspended',
    })
    expect(suspendedAdmin.status).toBe('suspended')

    const updatedBrgy = await superadminApi.updateBarangay('b1', {
      name: 'Barangay Renamed',
      status: 'inactive',
    })
    expect(api.patch).toHaveBeenCalledWith('/superadmin/barangays/b1', {
      name: 'Barangay Renamed',
      status: 'inactive',
    })
    expect(updatedBrgy.status).toBe('inactive')

    jest.mocked(api.delete).mockResolvedValueOnce({ id: 'b1', deleted: true })
    const deletedBrgy = await superadminApi.deleteBarangay('b1')
    expect(api.delete).toHaveBeenCalledWith('/superadmin/barangays/b1')
    expect(deletedBrgy.deleted).toBe(true)
  })

  it('validates and normalizes MAC addresses, filters machines, and wires machine mutations', async () => {
    expect(sanitizeMacAddressInput('aa:bb cc😀:dd:ee:ff')).toBe('aa:bbcc:dd:ee:ff')
    expect(isValidMacAddress('aa:bb:cc:dd:ee:ff')).toBe(true)
    expect(isValidMacAddress('aabbccddeeff')).toBe(true)
    expect(isValidMacAddress('invalid-mac')).toBe(false)
    expect(normalizeMacAddress('aabbccddeeff')).toBe('AA:BB:CC:DD:EE:FF')

    const sampleMachines: SuperadminMachine[] = [
      {
        id: 'M1',
        barangayId: 'brgy_176',
        macAddress: 'AA:BB:CC:DD:EE:01',
        name: null,
        status: 'online',
        createdAt: '2026-12-10T00:00:00.000Z',
        barangay: { id: 'brgy_176', name: 'Barangay 176' },
      },
      {
        id: 'M2',
        barangayId: null,
        macAddress: 'AA:BB:CC:DD:EE:02',
        name: 'Composter 2',
        status: 'offline',
        createdAt: '2026-12-09T00:00:00.000Z',
        barangay: null,
      },
    ]

    const brgyMap = new Map([['brgy_176', 'Barangay 176']])
    expect(
      computeMachineSummaryCounts(
        sampleMachines,
        { search: '', status: 'all', barangayId: 'all', dateRange: 'all' },
        brgyMap
      )
    ).toEqual({ total: 2, allocated: 1, unallocated: 1 })

    const allocatedOnly = filterMachines(
      sampleMachines,
      { search: '176', status: 'allocated', barangayId: 'all', dateRange: 'all' },
      brgyMap
    )
    expect(allocatedOnly.map((m) => m.id)).toEqual(['M1'])

    const sortedByIdDesc = sortMachines(sampleMachines, 'id', 'desc', brgyMap)
    expect(sortedByIdDesc.map((m) => m.id)).toEqual(['M2', 'M1'])
    expect(buildMachineExportRows(sampleMachines, brgyMap)[1][3]).toBe('Unallocated')

    jest.mocked(api.post).mockResolvedValueOnce({
      id: 'M_REAL',
      barangayId: 'brgy_176',
      macAddress: 'AA:BB:CC:DD:EE:88',
      name: 'SAGANA-EE88',
      status: 'offline',
      createdAt: '2026-12-10T00:00:00.000Z',
    })
    const realReg = await superadminApi.registerAndAllocateMachine({
      macAddress: 'AA:BB:CC:DD:EE:88',
      barangayId: 'brgy_176',
    })
    expect(api.post).toHaveBeenCalledWith('/superadmin/machines', {
      macAddress: 'AA:BB:CC:DD:EE:88',
      barangayId: 'brgy_176',
    })
    expect(realReg.id).toBe('M_REAL')

    jest.mocked(api.get).mockResolvedValueOnce(sampleMachines)
    const afterServerRemoval = await superadminApi.listMachines()
    expect(afterServerRemoval.some((m) => m.id === 'M_REAL')).toBe(false)

    jest.mocked(api.delete).mockResolvedValueOnce({ success: true })
    const del = await superadminApi.deleteMachine('M1')
    expect(del.deleted).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/machines/M1')
  })

  it('clamps pagination, respects explicit null barangay codes, and tracks failed bulk archive IDs', () => {
    expect(clampPage(3, 25, 10)).toBe(3)
    expect(clampPage(3, 20, 10)).toBe(2)
    expect(clampPage(2, 0, 10)).toBe(1)

    expect(
      resolveRegistrationCode({
        codeData: { code: null },
        snapshotCode: 'STALE1',
        isError: false,
      })
    ).toBe('—')
    expect(
      resolveRegistrationCode({
        codeData: undefined,
        snapshotCode: 'SNAP12',
        isError: false,
      })
    ).toBe('SNAP12')
    expect(
      resolveRegistrationCode({
        codeData: { code: 'LIVE99' },
        snapshotCode: 'STALE1',
        isError: true,
      })
    ).toBe('—')

    const targets = [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }]
    const settled: PromiseSettledResult<unknown>[] = [
      { status: 'fulfilled', value: { id: 'a1' } },
      { status: 'rejected', reason: new Error('Clerk rate limit') },
      { status: 'fulfilled', value: { id: 'a3' } },
    ]
    expect(
      summarizeSettledResults(targets, settled, 'Fallback error')
    ).toEqual({
      failedIds: ['a2'],
      firstError: 'Clerk rate limit',
    })
  })

  it('wires global audit logs queries, date filtering, and export rows', async () => {
    const sampleLogs = [
      {
        id: 'AD-GLOBAL-1',
        actorId: 'sa_1',
        actorRole: 'superadmin',
        barangayId: null,
        action: 'barangay.create',
        entityType: 'barangay',
        entityId: 'B-7K9P',
        description: 'Created barangay',
        details: { name: 'Barangay 181' },
        createdAt: '2026-12-18T10:00:00.000Z',
        actor: {
          id: 'sa_1',
          firstName: 'Likha',
          lastName: 'Superadmin',
          email: 'sa@example.com',
          role: 'superadmin',
        },
        barangay: null,
      },
    ]

    jest.mocked(api.get).mockResolvedValueOnce({
      items: sampleLogs,
      total: 12,
      limit: 10,
      offset: 10,
    })

    const res = await fetchAuditLogs({
      barangayId: 'global',
      actorRole: 'superadmin',
      entityType: 'barangay',
      entityId: 'B-7K9P',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-31T23:59:59.999Z',
      page: 2,
      pageSize: 10,
    })

    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?barangayId=global&entityType=barangay&entityId=B-7K9P&actorRole=superadmin&from=2026-12-01T00%3A00%3A00.000Z&to=2026-12-31T23%3A59%3A59.999Z&offset=10&limit=10'
    )
    expect(res.total).toBe(12)
    expect(res.totalPages).toBe(2)

    jest.mocked(api.get).mockResolvedValueOnce({
      items: sampleLogs,
      total: 1,
      limit: 200,
      offset: 0,
    })
    const exportLogs = await fetchAllAuditLogs({
      barangayId: 'global',
      actorRole: 'superadmin',
    })
    expect(exportLogs).toHaveLength(1)

    const exportRows = buildAuditLogExportRows(exportLogs)
    expect(exportRows[0][1]).toBe('Likha Superadmin (Superadmin)')
    expect(exportRows[0][2]).toBe('Global')
    expect(exportRows[0][3]).toBe('Barangay created')
    expect(exportRows[0][4]).toBe('Barangay: B-7K9P')
  })
})

describe('superadmin overview metrics, emissions trend, and fleet analytics', () => {
  it('fetches batches and methane summary with optional date range', async () => {
    jest.mocked(api.get).mockResolvedValueOnce([
      {
        id: 'CB-1',
        machineId: 'M-1',
        status: 'in_progress',
        startDate: '2026-12-10T08:00:00.000Z',
        totalWeight: 42,
      },
    ])

    const batches = await superadminApi.listBatches()
    expect(api.get).toHaveBeenCalledWith('/batches')
    expect(batches).toHaveLength(1)

    jest.mocked(api.get).mockResolvedValueOnce({
      barangayId: null,
      baseline: 'managed_landfill',
      summary: {
        batchCount: 2,
        totalGreensKg: 60,
        totalFeedstockKg: 100,
        avoidedCh4Kg: 4.2,
        avoidedCo2eKg: 117.6,
      },
      batches: [],
    })

    const summary = await superadminApi.getMethaneSummary('all')
    expect(api.get).toHaveBeenCalledWith('/emissions/methane')
    expect(summary?.summary.avoidedCo2eKg).toBe(117.6)

    jest.mocked(api.get).mockRejectedValueOnce(new ApiError(404, 'Not Found'))
    const missing = await superadminApi.getMethaneSummary('7d')
    expect(missing).toBeNull()
  })

  it('computes overview KPIs, trends, barangay deployment, and donut segments', () => {
    const barangays: BarangayOption[] = [
      { id: 'brgy_1', name: 'Barangay 176', status: 'active', userCount: 5, machineCount: 2 },
      { id: 'brgy_2', name: 'Barangay 170', status: 'inactive', userCount: 1, machineCount: 0 },
    ]
    const admins: AdminAccount[] = [
      {
        id: 'adm_1',
        barangayId: 'brgy_1',
        email: 'a1@example.com',
        role: 'admin',
        status: 'active',
        createdAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'adm_2',
        barangayId: 'brgy_1',
        email: 'a2@example.com',
        role: 'admin',
        status: 'pending',
        createdAt: '2026-11-05T00:00:00.000Z',
      },
      {
        id: 'adm_3',
        barangayId: 'brgy_2',
        email: 'a3@example.com',
        role: 'admin',
        status: 'suspended',
        createdAt: '2026-11-06T00:00:00.000Z',
      },
    ]
    const machines: SuperadminMachine[] = [
      {
        id: 'M-1',
        barangayId: 'brgy_1',
        macAddress: 'AA:BB:CC:DD:EE:01',
        status: 'online',
        createdAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'M-2',
        barangayId: null,
        macAddress: 'AA:BB:CC:DD:EE:02',
        status: 'offline',
        createdAt: '2026-11-02T00:00:00.000Z',
      },
    ]
    const batches: SuperadminMachineBatch[] = [
      {
        id: 'CB-1',
        machineId: 'M-1',
        status: 'completed',
        startDate: '2026-10-10T08:00:00.000Z',
        completionDate: '2026-10-25T08:00:00.000Z',
        totalWeight: 50,
      },
      {
        id: 'CB-2',
        machineId: 'M-1',
        status: 'in_progress',
        startDate: '2026-12-10T08:00:00.000Z',
        completionDate: null,
        totalWeight: 35,
      },
    ]
    const methaneData: SuperadminMethaneData = {
      barangayId: null,
      baseline: 'managed_landfill',
      summary: {
        batchCount: 2,
        totalGreensKg: 45,
        totalFeedstockKg: 85,
        avoidedCh4Kg: 3.1,
        avoidedCo2eKg: 86.8,
      },
      batches: [
        {
          batchId: 'CB-1',
          machineId: 'M-1',
          machineName: 'SAGANA-1',
          barangayId: 'brgy_1',
          status: 'completed',
          startDate: '2026-10-10T08:00:00.000Z',
          completionDate: '2026-10-25T08:00:00.000Z',
          greensWeightKg: 25,
          totalWeightKg: 50,
          avoidedCh4Kg: 1.8,
          avoidedCo2eKg: 50.4,
        },
        {
          batchId: 'CB-2',
          machineId: 'M-1',
          machineName: 'SAGANA-1',
          barangayId: 'brgy_1',
          status: 'in_progress',
          startDate: '2026-12-10T08:00:00.000Z',
          completionDate: null,
          greensWeightKg: 20,
          totalWeightKg: 35,
          avoidedCh4Kg: 1.3,
          avoidedCo2eKg: 36.4,
        },
      ],
    }

    const kpis = computeOverviewKpis({
      barangays,
      admins,
      machines,
      batches,
      methaneData,
      dateRange: 'all',
    })
    expect(kpis).toEqual({
      totalBarangays: 2,
      activeBarangays: 1,
      totalAdmins: 3,
      activeAdmins: 1,
      pendingAdmins: 1,
      suspendedAdmins: 1,
      totalMachines: 2,
      onlineMachines: 1,
      offlineMachines: 1,
      allocatedMachines: 1,
      totalBatches: 2,
      activeBatches: 1,
      completedBatches: 1,
      avoidedCo2eKg: 86.8,
      avoidedCh4Kg: 3.1,
      totalFeedstockKg: 85,
    })

    const trend = buildEmissionsTrendSeries({
      methaneBatches: methaneData.batches,
      batches,
      dateRange: 'all',
    })
    expect(trend).toHaveLength(2)
    expect(trend[0].key).toBe('2026-10')
    expect(trend[0].avoidedCo2eKg).toBe(50.4)
    expect(trend[1].key).toBe('2026-12')

    const deployment = buildBarangayDeploymentSeries({
      barangays,
      machines,
      batches,
      methaneBatches: methaneData.batches,
    })
    expect(deployment[0]).toMatchObject({
      id: 'brgy_1',
      shortName: 'Brgy. 176',
      machines: 1,
      users: 5,
      batches: 2,
    })

    expect(buildMachineFleetSegments(machines)).toEqual([
      { name: 'Online', value: 1, color: '#518251' },
      { name: 'Offline', value: 1, color: '#D99B26' },
    ])
    expect(buildAdminStatusSegments(admins)).toEqual([
      { name: 'Active', value: 1, color: '#518251' },
      { name: 'Pending', value: 1, color: '#D99B26' },
      { name: 'Suspended', value: 1, color: '#E84C4C' },
    ])

    // 30d preset + custom date range snapshot scoping + export row builders
    expect(resolveSuperadminDateRange('30d')).not.toBeNull()
    expect(formatSuperadminDateRangeLabel('30d')).toBe('Last 30 Days')

    const customKpis = computeOverviewKpis({
      barangays,
      admins,
      machines,
      batches,
      methaneData: null,
      dateRange: 'custom:2026-10-01_2026-11-01',
    })
    expect(customKpis.totalAdmins).toBe(1)
    expect(customKpis.totalMachines).toBe(1)
    expect(customKpis.totalBatches).toBe(1)

    const kpiPdfRows = buildOverviewKpiRows(kpis)
    expect(kpiPdfRows).toHaveLength(5)
    expect(kpiPdfRows[4][0]).toBe('Avoided Emissions (CO2e)')
    expect(kpiPdfRows[4][1]).toBe('86.8 kg')

    const machineShares = buildOverviewShareRows(
      buildMachineFleetSegments(machines),
      'Total Fleet Machines'
    )
    expect(machineShares.rows).toEqual([
      ['Online', '1', '50.0%'],
      ['Offline', '1', '50.0%'],
      ['Total Fleet Machines', '2', '100.0%'],
    ])

    const csvExport = buildOverviewCsvRows({
      kpis,
      barangayDeployment: deployment,
      emissionsTrend: trend,
      machineSegments: buildMachineFleetSegments(machines),
      adminSegments: buildAdminStatusSegments(admins),
      dateRange: '30d',
    })
    expect(csvExport.headers).toContain('Reporting Period')
    expect(
      csvExport.rows.some(
        (r) => r[0] === 'Barangay Deployment' && r[1] === 'Last 30 Days' && r[2] === 'Barangay 176'
      )
    ).toBe(true)
    expect(
      csvExport.rows.some((r) => r[0] === 'Emissions & Feedstock Trend' && r[2] === 'Oct 2026')
    ).toBe(true)
  })

  it('fetches superadmin audit log KPI stats by actor role', async () => {
    jest
      .mocked(api.get)
      .mockResolvedValueOnce({ items: [], total: 140, limit: 1, offset: 0 })
      .mockResolvedValueOnce({ items: [], total: 18, limit: 1, offset: 0 })
      .mockResolvedValueOnce({ items: [], total: 74, limit: 1, offset: 0 })
      .mockResolvedValueOnce({ items: [], total: 48, limit: 1, offset: 0 })

    const stats = await superadminApi.getAuditLogStats()
    expect(api.get).toHaveBeenCalledWith('/audit-logs?offset=0&limit=1')
    expect(api.get).toHaveBeenCalledWith('/audit-logs?actorRole=superadmin&offset=0&limit=1')
    expect(api.get).toHaveBeenCalledWith('/audit-logs?actorRole=admin&offset=0&limit=1')
    expect(api.get).toHaveBeenCalledWith('/audit-logs?actorRole=operator&offset=0&limit=1')
    expect(stats).toEqual({
      total: 140,
      superadminActions: 18,
      adminActions: 74,
      operatorActions: 48,
    })
  })
})
