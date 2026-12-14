jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

import { api } from '@sagana/shared/api/client'
import { fetchAuditLogs, fetchAuditLogStats } from '@/api/audit-log.api'
import {
  formatAuditActionLabel,
  formatAuditDateParts,
  formatAuditEntityLabel,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
} from '@/types/audit-log'

describe('audit-log.api', () => {
  const sampleLogs: AuditLog[] = [
    {
      id: 'al-1',
      actorId: 'user_admin_1',
      actorRole: 'admin',
      barangayId: 'brgy_176',
      action: 'machine.update',
      entityType: 'machine',
      entityId: 'M7K9P2X',
      description: 'Updated machine settings or automation',
      details: { name: 'Composter Alpha' },
      createdAt: '2026-12-10T08:00:00.000Z',
      actor: {
        id: 'user_admin_1',
        firstName: 'Juan',
        lastName: 'Dela Cruz',
        email: 'juan@example.com',
        role: 'admin',
      },
      barangay: { id: 'brgy_176', name: 'Barangay 176' },
    },
    {
      id: 'al-2',
      actorId: 'user_op_1',
      actorRole: 'operator',
      barangayId: 'brgy_176',
      action: 'batch.create',
      entityType: 'batch',
      entityId: 'CB2612ABC',
      description: 'Created compost batch',
      details: null,
      createdAt: '2026-12-09T09:30:00.000Z',
      actor: {
        id: 'user_op_1',
        firstName: null,
        lastName: null,
        email: 'maria.santos@example.com',
        role: 'operator',
      },
      barangay: { id: 'brgy_176', name: 'Barangay 176' },
    },
  ]

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('formats actor names, action labels, and entity labels', () => {
    expect(getAuditActorName(sampleLogs[0])).toBe('Juan Dela Cruz')
    expect(getAuditActorName(sampleLogs[1])).toBe('maria.santos')
    expect(
      getAuditActorName({
        ...sampleLogs[0],
        actor: null,
        actorId: null,
      })
    ).toBe('System')

    expect(formatAuditActionLabel('machine.update')).toBe('Machine updated')
    expect(formatAuditActionLabel('custom.event_name')).toBe('Custom Event Name')
    expect(formatAuditEntityLabel('batch')).toBe('Compost Batch')
  })

  it('resolves target names instead of IDs and formats split date/time parts', () => {
    const barangayLog: AuditLog = {
      ...sampleLogs[1],
      action: 'operator.barangay_assign',
      entityType: 'barangay',
      entityId: 'brgy_176',
    }
    expect(getAuditTargetInfo(barangayLog)).toEqual({
      name: 'Barangay 176',
      typeLabel: 'Barangay',
    })

    const selfPasswordLog: AuditLog = {
      ...sampleLogs[0],
      action: 'admin.change_password',
      entityType: 'user',
      entityId: 'user_admin_1',
    }
    expect(getAuditTargetInfo(selfPasswordLog)).toEqual({
      name: 'Juan Dela Cruz',
      typeLabel: 'User',
    })

    const deletedUserLog: AuditLog = {
      ...sampleLogs[0],
      action: 'operator.delete',
      entityType: 'user',
      entityId: 'user_deleted_99',
      details: null,
    }
    expect(getAuditTargetInfo(deletedUserLog)).toEqual({
      name: 'Deleted User',
      typeLabel: 'User',
    })

    const lookup = {
      machinesById: new Map([['M7K9P2X', 'SAGANA-5']]),
      batchesById: new Map([['CB2612ABC', { machineName: 'SAGANA-5' }]]),
    }
    expect(getAuditTargetInfo(sampleLogs[0], lookup)).toEqual({
      name: 'SAGANA-5',
      typeLabel: 'Machine',
    })
    expect(getAuditTargetInfo(sampleLogs[1], lookup)).toEqual({
      name: 'SAGANA-5',
      typeLabel: 'Compost Batch',
    })

    const parts = formatAuditDateParts('2026-12-10T08:00:00.000Z')
    expect(parts.date).toBeTruthy()
    expect(parts.time).toBeTruthy()
  })

  it('fetches paginated audit logs with backend filter params', async () => {
    jest.mocked(api.get).mockResolvedValueOnce({
      items: [sampleLogs[0]],
      total: 25,
      limit: 10,
      offset: 10,
    })

    const res = await fetchAuditLogs({
      entityType: 'machine',
      actorRole: 'admin',
      action: 'machine.update',
      dateRange: 'custom:2026-12-01_2026-12-10',
      page: 2,
      pageSize: 10,
    })

    const calledUrl = jest.mocked(api.get).mock.calls[0][0]
    expect(calledUrl).toContain('/audit-logs?')
    expect(calledUrl).toContain('entityType=machine')
    expect(calledUrl).toContain('actorRole=admin')
    expect(calledUrl).toContain('action=machine.update')
    expect(calledUrl).toContain('from=')
    expect(calledUrl).toContain('to=')
    expect(calledUrl).toContain('offset=10')
    expect(calledUrl).toContain('limit=10')

    expect(res.data).toHaveLength(1)
    expect(res.total).toBe(25)
    expect(res.totalPages).toBe(3)
    expect(res.page).toBe(2)
  })

  it('filters client-side across actor, action, description, and target ID when search is provided', async () => {
    jest.mocked(api.get).mockResolvedValueOnce({
      items: sampleLogs,
      total: 2,
      limit: 200,
      offset: 0,
    })

    const res = await fetchAuditLogs({
      search: 'CB2612ABC',
      page: 1,
      pageSize: 10,
    })

    expect(api.get).toHaveBeenCalledWith('/audit-logs?offset=0&limit=200')
    expect(res.data).toHaveLength(1)
    expect(res.data[0].id).toBe('al-2')
  })

  it('fetches total, admin, and operator action counts for stats cards', async () => {
    jest
      .mocked(api.get)
      .mockResolvedValueOnce({ items: [], total: 42, limit: 1, offset: 0 })
      .mockResolvedValueOnce({ items: [], total: 15, limit: 1, offset: 0 })
      .mockResolvedValueOnce({ items: [], total: 27, limit: 1, offset: 0 })

    const stats = await fetchAuditLogStats()
    expect(api.get).toHaveBeenNthCalledWith(1, '/audit-logs?offset=0&limit=1')
    expect(api.get).toHaveBeenNthCalledWith(2, '/audit-logs?actorRole=admin&offset=0&limit=1')
    expect(api.get).toHaveBeenNthCalledWith(3, '/audit-logs?actorRole=operator&offset=0&limit=1')
    expect(stats).toEqual({
      total: 42,
      adminActions: 15,
      operatorActions: 27,
    })
  })
})
