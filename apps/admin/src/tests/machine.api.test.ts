import { fetchMachineReadings, fetchMachines, fetchMachineStats } from '@/api/machine.api'
import {
  getMachineCurrentBatch,
  getMachineRegisteredBy,
  getMachineUserIds,
  isMachineOnline,
  type Machine,
} from '@/types/machine'
import { api } from '@sagana/shared/api/client'

jest.mock('@sagana/shared/api/client', () => ({
  api: {
    get: jest.fn(),
  },
}))

describe('machine.api', () => {
  const mockMachine: Machine = {
    id: 'M7K9P2X',
    barangayId: 'b-1',
    macAddress: 'AA:BB:CC:DD:EE:FF',
    name: 'Composter Alpha',
    status: 'online',
    wifiSsid: 'SaganaNet',
    lastSeen: '2026-11-01T10:00:00Z',
    createdAt: '2026-10-01T00:00:00Z',
    removedAt: null,
    barangay: { id: 'b-1', name: 'Barangay 176-E' },
    batches: [
      {
        id: 'CB2610QC1001',
        userId: 'user_2bXJuan123',
        user: { id: 'user_2bXJuan123', fullName: 'Juan Dela Cruz' },
        compostingPhases: [{ phaseName: 'Mesophilic' }],
      },
    ],
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Machine helpers', () => {
    it('derives display helpers directly from backend Machine properties', () => {
      expect(isMachineOnline(mockMachine)).toBe(true)
      expect(getMachineRegisteredBy(mockMachine)).toBe('Juan Dela Cruz')
      expect(getMachineUserIds(mockMachine)).toEqual(['user_2bXJuan123'])
      expect(getMachineCurrentBatch(mockMachine)?.id).toBe('CB2610QC1001')
      expect(
        getMachineCurrentBatch({
          ...mockMachine,
          batches: [{ id: 'CB2610QC1001', compostingPhases: [{ phaseName: 'complete' }] }],
        })?.stage
      ).toBe('Completed')
    })

    it('treats inactive status as offline', () => {
      expect(isMachineOnline({ status: 'inactive' })).toBe(false)
    })
  })

  describe('fetchMachines', () => {
    it('filters by machine name, machine ID, operator name, and user ID', async () => {
      jest.mocked(api.get).mockResolvedValue([mockMachine])

      const byName = await fetchMachines({ search: 'Alpha' })
      expect(api.get).toHaveBeenCalledWith('/machines')
      expect(byName.total).toBe(1)
      expect(byName.data[0].name).toBe('Composter Alpha')

      const byId = await fetchMachines({ search: '7k9p' })
      expect(byId.total).toBe(1)
      expect(byId.data[0].id).toBe('M7K9P2X')

      const byOperator = await fetchMachines({ search: 'Juan' })
      expect(byOperator.total).toBe(1)
      expect(byOperator.data[0].id).toBe('M7K9P2X')

      const byUserId = await fetchMachines({ search: 'user_2bxjuan' })
      expect(byUserId.total).toBe(1)
      expect(byUserId.data[0].id).toBe('M7K9P2X')

      const byBarangay = await fetchMachines({ search: '176-E' })
      expect(byBarangay.total).toBe(0)

      const byBatch = await fetchMachines({ search: 'QC-1001' })
      expect(byBatch.total).toBe(0)
      jest.mocked(api.get).mockReset()
    })

    it('resolves Registered by operator name and searchable userId from operators when machine has no batches', async () => {
      const batchlessMachine: Machine = {
        ...mockMachine,
        id: 'm-2',
        batches: [],
      }
      jest
        .mocked(api.get)
        .mockResolvedValueOnce([batchlessMachine])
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
        .mockResolvedValueOnce([])

      const result = await fetchMachines({ search: 'u-1' })
      expect(result.data).toHaveLength(1)
      expect(getMachineRegisteredBy(result.data[0])).toBe('Maria Santos')
      expect(getMachineUserIds(result.data[0])).toContain('u-1')
    })

    it('returns — for Registered by when multiple operators exist and no userId is available', async () => {
      const batchlessMachine: Machine = {
        ...mockMachine,
        id: 'm-2',
        batches: [],
      }
      jest
        .mocked(api.get)
        .mockResolvedValueOnce([batchlessMachine])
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
          {
            id: 'u-2',
            fullName: 'Juan Dela Cruz',
            email: 'juan@example.com',
            role: 'operator',
            status: 'active',
            createdAt: '2026-10-02T00:00:00Z',
            birthday: null,
            barangayId: 'b-1',
          },
        ])
        .mockResolvedValueOnce([])

      const result = await fetchMachines()
      expect(result.data).toHaveLength(1)
      expect(getMachineRegisteredBy(result.data[0])).toBe('—')
    })

    it('falls back to /batches for active Current batch and operator lookup when machine.batches is empty', async () => {
      const batchlessMachine: Machine = {
        ...mockMachine,
        id: 'm-2',
        batches: [],
      }
      jest
        .mocked(api.get)
        .mockResolvedValueOnce([batchlessMachine])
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
          {
            id: 'u-2',
            fullName: 'Juan Dela Cruz',
            email: 'juan@example.com',
            role: 'operator',
            status: 'active',
            createdAt: '2026-10-02T00:00:00Z',
            birthday: null,
            barangayId: 'b-1',
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'CB2610QC1009',
            machineId: 'm-2',
            userId: 'u-2',
            status: 'completed',
            startDate: '2026-10-03T00:00:00.000Z',
            completionDate: '2026-10-18T00:00:00.000Z',
            totalWeight: 200,
            finalWeight: 120,
          },
          {
            id: 'CB2610QC1015',
            machineId: 'm-2',
            userId: 'u-2',
            status: 'active',
            startDate: '2026-10-20T00:00:00.000Z',
            completionDate: null,
            totalWeight: 250,
            finalWeight: null,
            compostingPhases: [{ phaseName: 'thermophilic' }],
          },
        ])

      const result = await fetchMachines()
      expect(result.data).toHaveLength(1)
      expect(getMachineRegisteredBy(result.data[0])).toBe('Juan Dela Cruz')
      expect(getMachineCurrentBatch(result.data[0])).toEqual({
        id: 'CB2610QC1015',
        stage: 'Thermophilic',
      })
    })

    it('writes Completed when the latest batch phase is completed', async () => {
      const batchlessMachine: Machine = {
        ...mockMachine,
        id: 'm-3',
        name: 'SAGANA-5 (Harvest Ready)',
        batches: [],
      }
      jest
        .mocked(api.get)
        .mockResolvedValueOnce([batchlessMachine])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: 'CB2610QC1009',
            machineId: 'm-3',
            userId: 'u-1',
            status: 'completed',
            startDate: '2026-10-03T00:00:00.000Z',
            completionDate: '2026-10-18T00:00:00.000Z',
            totalWeight: 200,
            finalWeight: 120,
            compostingPhases: [{ phaseName: 'completed' }],
          },
        ])

      const result = await fetchMachines()
      expect(getMachineCurrentBatch(result.data[0])).toEqual({
        id: 'CB2610QC1009',
        stage: 'Completed',
      })
    })
  })

  describe('fetchMachineStats', () => {
    it('computes online and offline stats accurately', async () => {
      const offlineMachine: Machine = {
        ...mockMachine,
        id: 'm-2',
        status: 'offline',
      }
      jest.mocked(api.get).mockResolvedValueOnce([mockMachine, offlineMachine])

      const stats = await fetchMachineStats()
      expect(stats.registered).toBe(2)
      expect(stats.online).toBe(1)
      expect(stats.offline).toBe(1)
    })
  })

  describe('fetchMachineReadings', () => {
    it('fetches and parses sensors, readings, and hasMore from /machines/:id/readings', async () => {
      jest.mocked(api.get).mockResolvedValueOnce({
        sensors: [
          {
            id: 'SN1',
            machineId: 'M7K9P2X',
            sensorType: 'temperature',
            location: 'core',
            unit: '°C',
            status: 'active',
          },
        ],
        readings: [
          {
            id: 'reading:1',
            machineId: 'M7K9P2X',
            batchId: 'CB1',
            recordedAt: '2026-12-09T10:00:00.000Z',
            temperature: 54.2,
            moisture: 58.1,
            oxygen: 15.4,
            co2: 920,
          },
          {
            id: 'reading:2',
            machineId: 'M7K9P2X',
            batchId: 'CB1',
            recordedAt: '2026-12-09T09:45:00.000Z',
            temperature: null,
            moisture: 57.5,
            oxygen: null,
            co2: 890,
          },
        ],
        hasMore: true,
      })

      const res = await fetchMachineReadings('M7K9P2X', {
        startDate: '2026-12-08T10:00:00.000Z',
        limit: 500,
      })

      expect(api.get).toHaveBeenCalledWith(
        '/machines/M7K9P2X/readings?startDate=2026-12-08T10%3A00%3A00.000Z&limit=500'
      )
      expect(res.sensors).toHaveLength(1)
      expect(res.readings).toHaveLength(2)
      expect(res.readings[0].temperature).toBe(54.2)
      expect(res.readings[1].temperature).toBeNull()
      expect(res.hasMore).toBe(true)
    })

    it('defaults limit to 200 when no query options are passed', async () => {
      jest.mocked(api.get).mockResolvedValueOnce({
        sensors: [],
        readings: [],
        hasMore: false,
      })

      const res = await fetchMachineReadings('machine/1')
      expect(api.get).toHaveBeenCalledWith('/machines/machine%2F1/readings?limit=200')
      expect(res).toEqual({ sensors: [], readings: [], hasMore: false })
    })
  })
})
