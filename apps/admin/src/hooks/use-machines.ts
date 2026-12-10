import { useQuery } from '@tanstack/react-query'
import {
  fetchMachineReadings,
  fetchMachines,
  fetchMachineStats,
} from '@/api/machine.api'
import type {
  MachineListResponse,
  MachineQueryParams,
  MachineReadingsQueryParams,
  MachineReadingsResponse,
  MachineStatsData,
} from '@/types/machine'

export const machineKeys = {
  all: ['machines'] as const,
  list: (params: MachineQueryParams = {}) => ['machines', 'list', params] as const,
  stats: ['machines', 'stats'] as const,
  readings: (machineId: string, params: MachineReadingsQueryParams = {}) =>
    ['machines', 'readings', machineId, params] as const,
}

export function useMachines(params: MachineQueryParams = {}) {
  return useQuery<MachineListResponse>({
    queryKey: machineKeys.list(params),
    queryFn: () => fetchMachines(params),
    staleTime: 1000 * 30,
  })
}

export function useMachineStats() {
  return useQuery<MachineStatsData>({
    queryKey: machineKeys.stats,
    queryFn: fetchMachineStats,
    staleTime: 1000 * 30,
  })
}

export function useMachineReadings(
  machineId?: string,
  params: MachineReadingsQueryParams = {}
) {
  return useQuery<MachineReadingsResponse>({
    queryKey: machineKeys.readings(machineId ?? '', params),
    queryFn: () => fetchMachineReadings(machineId as string, params),
    enabled: Boolean(machineId),
    staleTime: 1000 * 30,
  })
}
