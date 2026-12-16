jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}))

import { api } from '@sagana/shared/api/client'
import { ApiError } from '@sagana/shared/types/api'
import {
  clearSuperadminApiOverlaysForTests,
  superadminApi,
} from '@/api/superadmin.api'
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
  computeAdminSummaryCounts,
  computeBarangaySummaryCounts,
  computeMachineSummaryCounts,
  filterAdminsForTable,
  filterBarangays,
  filterMachines,
  sortAdmins,
  sortBarangays,
  sortMachines,
} from '@/lib/directory-filters'
import {
  buildAdminExportRows,
  buildBarangayExportRows,
  buildMachineExportRows,
} from '@/lib/export-reports'
import type { AdminAccount, BarangayOption, SuperadminMachine } from '@/types/admin'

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

describe('superadminApi backend integration & 404 fallback overlays', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    clearSuperadminApiOverlaysForTests()
  })

  it('wires real audit-logs, barangay code, machines, and operators endpoints', async () => {
    jest.mocked(api.get).mockResolvedValue({ items: [] })
    await superadminApi.listAdminAuditLogs('user_1')
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?actorId=user_1&limit=100&offset=0'
    )

    await superadminApi.listBarangayAuditLogs('brgy_176')
    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?barangayId=brgy_176&limit=100&offset=0'
    )

    jest.mocked(api.get).mockResolvedValue([])
    await superadminApi.listBarangayMachines('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/machines?barangayId=brgy_176')

    await superadminApi.listBarangayOperators('brgy_176')
    expect(api.get).toHaveBeenCalledWith('/operators?barangayId=brgy_176')

    jest.mocked(api.post).mockResolvedValue({ barangayId: 'brgy_176', code: 'NEW123' })
    const rotated = await superadminApi.rotateBarangayCode('brgy_176')
    expect(api.post).toHaveBeenCalledWith('/barangays/code/rotate?barangayId=brgy_176')
    expect(rotated.code).toBe('NEW123')
  })

  it('falls back gracefully on 404 for missing admin/barangay mutation endpoints', async () => {
    jest
      .mocked(api.patch)
      .mockRejectedValueOnce(new ApiError(404, 'Cannot PATCH /superadmin/admins/u1'))
      .mockRejectedValueOnce(new ApiError(404, 'Cannot PATCH /superadmin/admins/u1/status'))
      .mockRejectedValueOnce(new ApiError(404, 'Cannot PATCH /superadmin/barangays/b1'))

    const nameRes = await superadminApi.updateAdmin('u1', {
      firstName: 'Updated',
      lastName: 'Admin',
    })
    expect(nameRes.pendingBackend).toBe(true)

    const statusRes = await superadminApi.updateAdminStatus('u1', 'suspended')
    expect(statusRes.pendingBackend).toBe(true)

    jest.mocked(api.get).mockResolvedValueOnce([
      {
        id: 'u1',
        barangayId: 'b1',
        firstName: 'Old',
        lastName: 'Name',
        email: 'u1@example.com',
        role: 'admin',
        status: 'active',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ])
    const admins = await superadminApi.listAdmins()
    expect(admins[0].firstName).toBe('Updated')
    expect(admins[0].status).toBe('suspended')

    const brgyRes = await superadminApi.updateBarangay('b1', {
      name: 'Barangay Renamed',
    })
    expect(brgyRes.pendingBackend).toBe(true)
  })

  it('validates and normalizes MAC addresses, filters machines, and handles machine overlays', async () => {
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

    jest
      .mocked(api.post)
      .mockRejectedValueOnce(new ApiError(404, 'Cannot POST /superadmin/machines'))
    const reg = await superadminApi.registerAndAllocateMachine(
      { macAddress: 'AA:BB:CC:DD:EE:99', barangayId: 'brgy_176' },
      { barangayName: 'Barangay 176' }
    )
    expect(reg.pendingBackend).toBe(true)

    jest.mocked(api.get).mockResolvedValueOnce(sampleMachines)
    const listed = await superadminApi.listMachines()
    expect(listed.some((m) => m.macAddress === 'AA:BB:CC:DD:EE:99')).toBe(true)

    jest.mocked(api.delete).mockResolvedValueOnce({ success: true })
    const del = await superadminApi.deleteMachine('M1')
    expect(del.deleted).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/machines/M1')
  })
})
