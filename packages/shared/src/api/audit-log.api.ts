import { api } from './client'
import { resolveDateRange } from '../lib/date-range'
import { paginateList } from '../lib/utils'
import {
  auditLogListResponseSchema,
  formatAuditActionLabel,
  formatAuditEntityLabel,
  getAuditActorName,
  type AuditLog,
  type AuditLogApiResponse,
  type AuditLogListResponse,
  type AuditLogQueryParams,
  type AuditLogStatsData,
} from '../types/audit-log'

export interface BackendAuditLogFilters {
  barangayId?: 'global' | string
  entityType?: string
  entityId?: string
  actorId?: string
  actorRole?: string
  action?: string
  from?: string
  to?: string
  offset: number
  limit: number
}

export function buildAuditLogQueryString(filters: BackendAuditLogFilters): string {
  const search = new URLSearchParams()
  if (filters.barangayId && filters.barangayId !== 'all') {
    search.set('barangayId', filters.barangayId)
  }
  if (filters.entityType && filters.entityType !== 'all') {
    search.set('entityType', filters.entityType)
  }
  if (filters.entityId?.trim()) {
    search.set('entityId', filters.entityId.trim())
  }
  if (filters.actorId?.trim()) {
    search.set('actorId', filters.actorId.trim())
  }
  if (filters.actorRole && filters.actorRole !== 'all') {
    search.set('actorRole', filters.actorRole)
  }
  if (filters.action && filters.action !== 'all') {
    search.set('action', filters.action)
  }
  if (filters.from) {
    search.set('from', filters.from)
  }
  if (filters.to) {
    search.set('to', filters.to)
  }
  search.set('offset', String(filters.offset))
  search.set('limit', String(filters.limit))
  return search.toString()
}

function detailsMatchQuery(
  details: Record<string, unknown> | null | undefined,
  q: string
): boolean {
  if (!details) return false
  return Object.values(details).some(
    (val) => typeof val === 'string' && val.toLowerCase().includes(q)
  )
}

export function matchesAuditLogSearch(log: AuditLog, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true

  return (
    log.description.toLowerCase().includes(q) ||
    log.action.toLowerCase().includes(q) ||
    formatAuditActionLabel(log.action).toLowerCase().includes(q) ||
    log.entityType.toLowerCase().includes(q) ||
    formatAuditEntityLabel(log.entityType).toLowerCase().includes(q) ||
    Boolean(log.barangay?.name && log.barangay.name.toLowerCase().includes(q)) ||
    Boolean(log.entityId && log.entityId.toLowerCase().includes(q)) ||
    getAuditActorName(log).toLowerCase().includes(q) ||
    Boolean(log.actor?.email && log.actor.email.toLowerCase().includes(q)) ||
    Boolean(log.actorId && log.actorId.toLowerCase().includes(q)) ||
    detailsMatchQuery(log.details, q)
  )
}

function resolveAuditDateBounds(params: AuditLogQueryParams): {
  from?: string
  to?: string
} {
  if (params.from !== undefined || params.to !== undefined) {
    return { from: params.from, to: params.to }
  }
  const range = params.dateRange ? resolveDateRange(params.dateRange) : null
  return {
    from: range?.start.toISOString(),
    to: range?.end.toISOString(),
  }
}

export const auditLogApi = {
  list: async (filters: BackendAuditLogFilters): Promise<AuditLogApiResponse> => {
    const qs = buildAuditLogQueryString(filters)
    const raw = await api.get<unknown>(`/audit-logs?${qs}`)
    return auditLogListResponseSchema.parse(raw)
  },
}

export async function fetchAuditLogs(
  params: AuditLogQueryParams = {}
): Promise<AuditLogListResponse> {
  const {
    search = '',
    barangayId,
    entityType = 'all',
    entityId,
    actorId,
    actorRole = 'all',
    action = 'all',
    page = 1,
    pageSize = 10,
  } = params

  const { from, to } = resolveAuditDateBounds(params)
  const trimmedSearch = search.trim()

  if (!trimmedSearch) {
    const safePage = Math.max(1, page)
    const offset = (safePage - 1) * pageSize
    const res = await auditLogApi.list({
      barangayId,
      entityType,
      entityId,
      actorId,
      actorRole,
      action,
      from,
      to,
      offset,
      limit: pageSize,
    })

    return {
      data: res.items,
      total: res.total,
      page: safePage,
      pageSize,
      totalPages: Math.max(1, Math.ceil(res.total / pageSize)),
    }
  }

  // ponytail: backend /audit-logs has no search param; reuse fetchAllAuditLogs so table matches export
  const filtered = await fetchAllAuditLogs({
    search: trimmedSearch,
    barangayId,
    entityType,
    entityId,
    actorId,
    actorRole,
    action,
    from,
    to,
  })
  return paginateList(filtered, Math.max(1, page), pageSize)
}

const EXPORT_BATCH_SIZE = 200
const MAX_BACKEND_OFFSET = 100000

export async function fetchAllAuditLogs(
  params: Omit<AuditLogQueryParams, 'page' | 'pageSize'> = {}
): Promise<AuditLog[]> {
  const {
    search = '',
    barangayId,
    entityType = 'all',
    entityId,
    actorId,
    actorRole = 'all',
    action = 'all',
  } = params
  const { from, to } = resolveAuditDateBounds(params)
  const trimmedSearch = search.trim()

  const allItems: AuditLog[] = []
  let offset = 0

  while (offset <= MAX_BACKEND_OFFSET) {
    const res = await auditLogApi.list({
      barangayId,
      entityType,
      entityId,
      actorId,
      actorRole,
      action,
      from,
      to,
      offset,
      limit: EXPORT_BATCH_SIZE,
    })

    allItems.push(...res.items)
    if (res.items.length === 0 || allItems.length >= res.total) {
      break
    }
    offset += res.items.length
  }

  return trimmedSearch
    ? allItems.filter((log) => matchesAuditLogSearch(log, trimmedSearch))
    : allItems
}

export async function fetchAuditLogStats(): Promise<AuditLogStatsData> {
  const [allRes, adminRes, operatorRes] = await Promise.all([
    auditLogApi.list({ offset: 0, limit: 1 }),
    auditLogApi.list({ actorRole: 'admin', offset: 0, limit: 1 }),
    auditLogApi.list({ actorRole: 'operator', offset: 0, limit: 1 }),
  ])

  return {
    total: allRes.total,
    adminActions: adminRes.total,
    operatorActions: operatorRes.total,
  }
}
