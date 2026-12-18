import {
  fetchBatches,
  fetchBatchReadings,
  fetchBatchStats,
  fetchBatchTemperature,
  batchApi,
} from '@/api/batch.api'
import {
  type CompostBatch,
  getBatchPhase,
  getBatchDirectStartedBy,
  getBatchStartedBy,
  getDaysComposting,
  formatBatchDate,
} from '@/types/batch'
import { api } from '@sagana/shared/api/client'

jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

describe('batch.api', () => {
  const mockCompostBatch: CompostBatch = {
    id: 'CB2610QC1001',
    machineId: 'm-1',
    userId: 'u-1',
    status: 'active',
    startDate: '2026-10-01T00:00:00.000Z',
    completionDate: null,
    totalWeight: 300,
    finalWeight: null,
    machineName: 'AIVSP-001',
    compostingPhases: [{ phaseName: 'thermophilic', status: 'active', timestamp: '2026-10-02' }],
    feedstocks: [{ id: 'f-1', name: 'Leaves', category: 'brown', weightKg: 300 }],
    temperatureLogs: [],
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('CompostBatch helpers', () => {
    it('determines batch phase correctly', () => {
      expect(getBatchPhase(mockCompostBatch)).toBe('Thermophilic')

      const completed: CompostBatch = {
        ...mockCompostBatch,
        completionDate: '2026-10-15T00:00:00.000Z',
        finalWeight: 180,
      }
      expect(getBatchPhase(completed)).toBe('Completed')
    })

    it('calculates days composting and formats start date', () => {
      const days = getDaysComposting(mockCompostBatch)
      expect(days).toBeGreaterThanOrEqual(0)
      expect(formatBatchDate(mockCompostBatch.startDate)).toBe('Oct 01, 2026')
    })
    it('resolves Started by operator name cleanly', () => {
      expect(
        getBatchStartedBy({
          ...mockCompostBatch,
          user: { fullName: 'Juan Dela Cruz', email: 'juan@example.com' },
        })
      ).toBe('Juan Dela Cruz')
      expect(
        getBatchStartedBy({
          ...mockCompostBatch,
          user: { fullName: null, email: 'maria@example.com' },
        })
      ).toBe('maria')
      expect(getBatchDirectStartedBy(mockCompostBatch)).toBeNull()
      expect(getBatchStartedBy(mockCompostBatch)).toBe('—')
    })
  })

  describe('batchApi.list', () => {
    it('fetches and parses backend batches without batchCode via Zod', async () => {
      jest.mocked(api.get).mockResolvedValueOnce([
        { ...mockCompostBatch, user: { fullName: 'Juan Dela Cruz' } },
      ])

      const result = await batchApi.list()
      expect(api.get).toHaveBeenCalledWith('/batches')
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe('CB2610QC1001')
      expect(getBatchStartedBy(result[0])).toBe('Juan Dela Cruz')
    })
  })

  describe('fetchBatches', () => {
    it('enriches Started by name from operators when userId is present without nested user', async () => {
      jest
        .mocked(api.get)
        .mockResolvedValueOnce([mockCompostBatch])
        .mockResolvedValueOnce([
          {
            id: 'u-1',
            fullName: 'Maria Santos',
            email: 'maria@example.com',
            role: 'operator',
            status: 'active',
            createdAt: '2026-10-01T00:00:00Z',
            birthday: null,
            barangayId: 'b-1',
          },
        ])

      const result = await fetchBatches({ search: 'CB2610QC1001' })
      expect(result.total).toBe(1)
      expect(getBatchStartedBy(result.data[0])).toBe('Maria Santos')
    })

    it('applies client-side search filtering across batch id and machineName', async () => {
      jest.mocked(api.get).mockResolvedValueOnce([mockCompostBatch])

      const result = await fetchBatches({ search: 'CB2610QC1001' })
      expect(result.total).toBe(1)
      expect(result.data[0].id).toBe('CB2610QC1001')
    })

    it('returns empty list when search filter does not match', async () => {
      jest.mocked(api.get).mockResolvedValueOnce([mockCompostBatch])

      const result = await fetchBatches({ search: 'NON_EXISTENT' })
      expect(result.total).toBe(0)
      expect(result.data).toHaveLength(0)
    })
  })

  describe('fetchBatchStats', () => {
    it('aggregates finished, ongoing, and total weights correctly', async () => {
      const completedBatch: CompostBatch = {
        ...mockCompostBatch,
        id: 'CB2609QC0900',
        status: 'completed',
        completionDate: '2026-09-20T00:00:00.000Z',
        finalWeight: 150,
      }
      jest.mocked(api.get).mockResolvedValueOnce([mockCompostBatch, completedBatch])

      const stats = await fetchBatchStats()
      expect(stats.totalCompostBatches).toBe(2)
      expect(stats.finishedBatches).toBe(1)
      expect(stats.ongoingBatches).toBe(1)
      expect(stats.allTimeTotalProduced).toBe('150 kg')
    })
  })

  describe('fetchBatchTemperature', () => {
    it('reads readings payload from /batches/:id/readings including nullable sensor metrics', async () => {
      jest.mocked(api.get).mockResolvedValueOnce({
        sensors: [],
        readings: [
          {
            id: 'reading:1',
            batchId: 'CB2610QC1001',
            recordedAt: '2026-10-02T08:00:00.000Z',
            temperature: 48.5,
            moisture: 58,
            oxygen: 16.2,
            co2: 1200,
          },
          {
            id: 'reading:2',
            batchId: 'CB2610QC1001',
            recordedAt: '2026-10-02T09:00:00.000Z',
            temperature: null,
            moisture: 57,
            oxygen: null,
            co2: null,
          },
        ],
        hasMore: false,
      })

      const readings = await fetchBatchTemperature('CB2610QC1001')
      expect(api.get).toHaveBeenCalledWith('/batches/CB2610QC1001/readings?limit=1000')
      expect(readings).toHaveLength(2)
      expect(readings[0].temperature).toBe(48.5)
      expect(readings[0].recordedAt).toBe('2026-10-02T08:00:00.000Z')
    })

    it('keeps valid temperature entries even if another item is malformed and follows hasMore pagination', async () => {
      const firstPageReadings = Array.from({ length: 1000 }, (_, i) => ({
        id: `reading:${i}`,
        batchId: 'CB2610QC1001',
        recordedAt: '2026-10-02T08:00:00.000Z',
        temperature: 45 + (i % 10),
      }))
      firstPageReadings[5] = {
        id: 'reading:bad',
        batchId: 'CB2610QC1001',
        recordedAt: '2026-10-02T08:00:00.000Z',
        temperature: 'not-a-number' as unknown as number,
      }

      jest
        .mocked(api.get)
        .mockResolvedValueOnce({
          sensors: [],
          readings: firstPageReadings,
          hasMore: true,
        })
        .mockResolvedValueOnce({
          sensors: [],
          readings: [
            {
              id: 'reading:1000',
              batchId: 'CB2610QC1001',
              recordedAt: '2026-10-01T08:00:00.000Z',
              temperature: 40.2,
            },
          ],
          hasMore: false,
        })

      const readings = await fetchBatchTemperature('CB2610QC1001')
      expect(api.get).toHaveBeenNthCalledWith(
        1,
        '/batches/CB2610QC1001/readings?limit=1000'
      )
      expect(api.get).toHaveBeenNthCalledWith(
        2,
        '/batches/CB2610QC1001/readings?offset=1000&limit=1000'
      )
      expect(readings).toHaveLength(1000)
      expect(readings[readings.length - 1].temperature).toBe(40.2)
    })
  })

  describe('fetchBatchReadings', () => {
    it('fetches sensor readings scoped to a batch id', async () => {
      jest.mocked(api.get).mockResolvedValueOnce({
        sensors: [{ id: 's-1', machineId: 'm-1', sensorType: 'temperature', status: 'active' }],
        readings: [
          {
            id: 'reading:1',
            machineId: 'm-1',
            batchId: 'CB2610QC1001',
            recordedAt: '2026-10-02T08:00:00.000Z',
            temperature: 48.5,
            moisture: 54.2,
            oxygen: 17.8,
            co2: 720,
          },
        ],
        hasMore: false,
      })

      const res = await fetchBatchReadings('CB2610QC1001', { limit: 500 })
      expect(api.get).toHaveBeenCalledWith('/batches/CB2610QC1001/readings?limit=500')
      expect(res.readings).toHaveLength(1)
      expect(res.readings[0].batchId).toBe('CB2610QC1001')
      expect(res.readings[0].co2).toBe(720)
    })
  })
})
