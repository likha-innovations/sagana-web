import { useQuery } from '@tanstack/react-query'
import { fetchAuditLogs, fetchAuditLogStats } from '@/api/audit-log.api'
import type {
  AuditLogListResponse,
  AuditLogQueryParams,
  AuditLogStatsData,
} from '@/types/audit-log'

export const auditLogKeys = {
  all: ['audit-logs'] as const,
  list: (params: AuditLogQueryParams = {}) => ['audit-logs', 'list', params] as const,
  stats: ['audit-logs', 'stats'] as const,
}

export function useAuditLogs(params: AuditLogQueryParams = {}) {
  return useQuery<AuditLogListResponse>({
    queryKey: auditLogKeys.list(params),
    queryFn: () => fetchAuditLogs(params),
    staleTime: 1000 * 30,
  })
}

export function useAuditLogStats() {
  return useQuery<AuditLogStatsData>({
    queryKey: auditLogKeys.stats,
    queryFn: fetchAuditLogStats,
    staleTime: 1000 * 30,
  })
}
