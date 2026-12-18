jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

jest.mock('@sagana/shared/hooks/use-socket-context', () => ({
  useSocketContext: () => ({ isConnected: true }),
}))

import { machineKeys } from '@/hooks/use-machines'
import { batchKeys } from '@/hooks/use-batches'
import { operatorKeys } from '@/hooks/use-operators'
import { dashboardKeys } from '@/hooks/use-dashboard-data'
import { auditLogKeys } from '@/hooks/use-audit-logs'

describe('Query Key Factories', () => {
  it('generates consistent machine query keys', () => {
    expect(machineKeys.all).toEqual(['machines'])
    expect(machineKeys.stats).toEqual(['machines', 'stats'])
    expect(machineKeys.list({ search: 'alpha' })).toEqual([
      'machines',
      'list',
      { search: 'alpha' },
    ])
    expect(machineKeys.readings('m-1', { limit: 500 })).toEqual([
      'machines',
      'readings',
      'm-1',
      { limit: 500 },
    ])
  })

  it('generates consistent batch query keys', () => {
    expect(batchKeys.all).toEqual(['batches'])
    expect(batchKeys.stats).toEqual(['batches', 'stats'])
    expect(batchKeys.list({ page: 2 })).toEqual([
      'batches',
      'list',
      { page: 2 },
    ])
    expect(batchKeys.readings('b-1', { limit: 500 })).toEqual([
      'batches',
      'readings',
      'b-1',
      { limit: 500 },
    ])
  })

  it('generates consistent operator query keys', () => {
    expect(operatorKeys.all).toEqual(['operators'])
    expect(operatorKeys.stats).toEqual(['operators', 'stats'])
    expect(operatorKeys.archive).toEqual(['operators', 'archive'])
    expect(operatorKeys.list({ status: 'active' })).toEqual([
      'operators',
      'list',
      { status: 'active' },
    ])
  })

  it('generates consistent dashboard query keys', () => {
    expect(dashboardKeys.all).toEqual(['dashboard'])
    expect(dashboardKeys.data).toEqual(['dashboard', 'data'])
  })

  it('generates consistent audit log query keys', () => {
    expect(auditLogKeys.all).toEqual(['audit-logs'])
    expect(auditLogKeys.stats).toEqual(['audit-logs', 'stats'])
    expect(auditLogKeys.list({ entityType: 'machine', page: 2 })).toEqual([
      'audit-logs',
      'list',
      { entityType: 'machine', page: 2 },
    ])
  })
})
