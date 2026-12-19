jest.mock('../api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

import { api } from '../api/client'
import {
  buildAuditLogQueryString,
  fetchAllAuditLogs,
  fetchAuditLogs,
} from '../api/audit-log.api'

describe('shared audit-log.api', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('builds query strings including barangayId=global, actorRole, entityId, and from/to', () => {
    const qs = buildAuditLogQueryString({
      barangayId: 'global',
      actorRole: 'system',
      entityType: 'barangay',
      entityId: 'B-7K9P',
      action: 'barangay.create',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-18T23:59:59.999Z',
      offset: 20,
      limit: 10,
    })

    const params = new URLSearchParams(qs)
    expect(params.get('barangayId')).toBe('global')
    expect(params.get('actorRole')).toBe('system')
    expect(params.get('entityType')).toBe('barangay')
    expect(params.get('entityId')).toBe('B-7K9P')
    expect(params.get('action')).toBe('barangay.create')
    expect(params.get('from')).toBe('2026-12-01T00:00:00.000Z')
    expect(params.get('to')).toBe('2026-12-18T23:59:59.999Z')
    expect(params.get('offset')).toBe('20')
    expect(params.get('limit')).toBe('10')
  })

  it('fetches paginated audit logs and exports complete batches with fetchAllAuditLogs', async () => {
    jest.mocked(api.get).mockResolvedValueOnce({
      items: [
        {
          id: 'AD-1',
          actorId: 'sa_1',
          actorRole: 'superadmin',
          barangayId: null,
          action: 'barangay.create',
          entityType: 'barangay',
          entityId: 'B-1',
          description: 'Created barangay',
          details: { name: 'Barangay 181' },
          createdAt: '2026-12-18T00:00:00.000Z',
        },
      ],
      total: 25,
      limit: 10,
      offset: 10,
    })

    const pageRes = await fetchAuditLogs({
      barangayId: 'global',
      actorRole: 'superadmin',
      entityId: 'B-1',
      page: 2,
      pageSize: 10,
    })

    expect(api.get).toHaveBeenCalledWith(
      '/audit-logs?barangayId=global&entityId=B-1&actorRole=superadmin&offset=10&limit=10'
    )
    expect(pageRes.total).toBe(25)
    expect(pageRes.totalPages).toBe(3)
    expect(pageRes.data).toHaveLength(1)

    const sampleRow = (i: number) => ({
      id: `AD-${i}`,
      actorId: 'sa_1',
      actorRole: 'superadmin',
      barangayId: 'brgy_176',
      action: 'admin.create',
      entityType: 'user',
      entityId: `u_${i}`,
      description: `Created admin ${i}`,
      details: null,
      createdAt: '2026-12-18T00:00:00.000Z',
    })

    jest
      .mocked(api.get)
      .mockResolvedValueOnce({
        items: [sampleRow(1), sampleRow(2)],
        total: 3,
        limit: 200,
        offset: 0,
      })
      .mockResolvedValueOnce({
        items: [sampleRow(3)],
        total: 3,
        limit: 200,
        offset: 2,
      })

    const all = await fetchAllAuditLogs({
      barangayId: 'brgy_176',
      from: '2026-12-01T00:00:00.000Z',
    })
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      '/audit-logs?barangayId=brgy_176&from=2026-12-01T00%3A00%3A00.000Z&offset=0&limit=200'
    )
    expect(api.get).toHaveBeenNthCalledWith(
      3,
      '/audit-logs?barangayId=brgy_176&from=2026-12-01T00%3A00%3A00.000Z&offset=2&limit=200'
    )
    expect(all.map((l) => l.id)).toEqual(['AD-1', 'AD-2', 'AD-3'])
  })

  it('searches across all batches when search text is provided', async () => {
    const sampleRow = (i: number, description: string) => ({
      id: `AD-${i}`,
      actorId: 'sa_1',
      actorRole: 'superadmin',
      barangayId: 'brgy_176',
      action: 'admin.create',
      entityType: 'user',
      entityId: `u_${i}`,
      description,
      details: null,
      createdAt: '2026-12-18T00:00:00.000Z',
    })

    const firstBatch = Array.from({ length: 200 }, (_, i) =>
      sampleRow(i + 1, `Routine action ${i + 1}`)
    )
    const secondBatch = [sampleRow(201, 'Needle record in second batch')]

    jest
      .mocked(api.get)
      .mockResolvedValueOnce({
        items: firstBatch,
        total: 201,
        limit: 200,
        offset: 0,
      })
      .mockResolvedValueOnce({
        items: secondBatch,
        total: 201,
        limit: 200,
        offset: 200,
      })

    const result = await fetchAuditLogs({
      search: 'needle',
      barangayId: 'brgy_176',
      page: 1,
      pageSize: 10,
    })

    expect(api.get).toHaveBeenCalledTimes(2)
    expect(api.get).toHaveBeenNthCalledWith(
      1,
      '/audit-logs?barangayId=brgy_176&offset=0&limit=200'
    )
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      '/audit-logs?barangayId=brgy_176&offset=200&limit=200'
    )
    expect(result.total).toBe(1)
    expect(result.data.map((l) => l.id)).toEqual(['AD-201'])
  })
})
