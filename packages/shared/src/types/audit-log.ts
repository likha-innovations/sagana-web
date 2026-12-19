import { z } from 'zod'
import type { PaginatedResult } from '../lib/utils'

export const AUDIT_LOG_ACTOR_ROLES = ['superadmin', 'admin', 'operator', 'system'] as const
export type AuditLogActorRole = (typeof AUDIT_LOG_ACTOR_ROLES)[number]

export const auditLogActorSchema = z.object({
  id: z.string(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  role: z.string().optional(),
})
export type AuditLogActor = z.infer<typeof auditLogActorSchema>

export const auditLogBarangaySchema = z.object({
  id: z.string(),
  name: z.string(),
})
export type AuditLogBarangay = z.infer<typeof auditLogBarangaySchema>

export const auditLogSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable().optional(),
  actorRole: z.string(),
  barangayId: z.string().nullable().optional(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string().nullable().optional(),
  description: z.string(),
  details: z.record(z.string(), z.unknown()).nullable().optional(),
  createdAt: z.string(),
  actor: auditLogActorSchema.nullable().optional(),
  barangay: auditLogBarangaySchema.nullable().optional(),
})
export type AuditLog = z.infer<typeof auditLogSchema>

export const auditLogListResponseSchema = z.object({
  items: z.array(auditLogSchema).default([]),
  total: z.number().int().nonnegative().default(0),
  limit: z.number().int().positive().default(50),
  offset: z.number().int().nonnegative().default(0),
})
export type AuditLogApiResponse = z.infer<typeof auditLogListResponseSchema>

export type AuditLogListResponse = PaginatedResult<AuditLog>

export interface AuditLogQueryParams {
  search?: string
  barangayId?: 'global' | string
  entityType?: string
  entityId?: string
  actorId?: string
  actorRole?: AuditLogActorRole | 'all' | string
  action?: string
  from?: string
  to?: string
  dateRange?: string
  page?: number
  pageSize?: number
}

export interface AuditLogStatsData {
  total: number
  adminActions: number
  operatorActions: number
}

const ACTION_LABELS: Record<string, string> = {
  'barangay.create': 'Barangay created',
  'barangay.update': 'Barangay updated',
  'barangay.delete': 'Barangay deleted',
  'barangay.code_rotate': 'Invite code rotated',
  'batch.create': 'Batch created',
  'batch.finish': 'Batch completed',
  'machine.register': 'Machine registered',
  'machine.update': 'Machine updated',
  'machine.remove': 'Machine removed',
  'machine.command': 'Machine command',
  'operator.status_update': 'Operator status updated',
  'operator.delete': 'Operator deleted',
  'operator.barangay_assign': 'Joined barangay',
  'admin.change_password': 'Password changed',
  'admin.create': 'Admin created',
  'admin.update': 'Admin updated',
  'admin.status_update': 'Admin status updated',
  'admin.reset_password': 'Admin password reset',
  'admin.delete': 'Admin deleted',
}

const ENTITY_LABELS: Record<string, string> = {
  machine: 'Machine',
  batch: 'Compost Batch',
  user: 'User',
  barangay: 'Barangay',
  feedstock: 'Feedstock',
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  operator: 'Operator',
  superadmin: 'Superadmin',
  system: 'System',
}

export interface AuditTargetLookup {
  usersById?: ReadonlyMap<string, string>
  machinesById?: ReadonlyMap<string, string>
  batchesById?: ReadonlyMap<string, { machineName?: string }>
  barangaysById?: ReadonlyMap<string, string>
}

export interface AuditTargetInfo {
  name: string
  typeLabel: string
}

function pickDetailString(
  details: Record<string, unknown> | null | undefined,
  keys: readonly string[]
): string | null {
  if (!details) return null
  for (const key of keys) {
    const val = details[key]
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim()
    }
  }
  return null
}

function getDetailUserName(
  details: Record<string, unknown> | null | undefined
): string | null {
  if (!details) return null
  const first = typeof details.firstName === 'string' ? details.firstName.trim() : ''
  const last = typeof details.lastName === 'string' ? details.lastName.trim() : ''
  const combined = [first, last].filter(Boolean).join(' ')
  if (combined) return combined

  const direct = pickDetailString(details, [
    'fullName',
    'name',
    'operatorName',
    'adminName',
  ])
  if (direct) return direct

  const email = pickDetailString(details, ['email'])
  if (email) return email.split('@')[0]
  return null
}

export function getAuditTargetInfo(
  log: AuditLog,
  lookup?: AuditTargetLookup
): AuditTargetInfo {
  const entityKey = log.entityType.toLowerCase()
  const typeLabel = formatAuditEntityLabel(log.entityType)
  const entityId = log.entityId ?? null

  switch (entityKey) {
    case 'barangay': {
      const name =
        log.barangay?.name?.trim() ||
        (entityId ? lookup?.barangaysById?.get(entityId) : undefined) ||
        pickDetailString(log.details, ['name', 'barangayName']) ||
        typeLabel
      return { name, typeLabel }
    }
    case 'user': {
      const mapped = entityId ? lookup?.usersById?.get(entityId) : undefined
      const sameActor =
        entityId && log.actorId && entityId === log.actorId && log.actor
          ? getAuditActorName(log)
          : null
      const fromDetails = getDetailUserName(log.details)
      const fallback = log.action.toLowerCase().includes('delete')
        ? 'Deleted User'
        : typeLabel
      return {
        name: mapped || sameActor || fromDetails || fallback,
        typeLabel,
      }
    }
    case 'machine': {
      const mapped = entityId ? lookup?.machinesById?.get(entityId) : undefined
      const fromDetails = pickDetailString(log.details, ['name', 'machineName'])
      const fallback = log.action.toLowerCase().includes('remove')
        ? 'Removed Machine'
        : typeLabel
      return {
        name: mapped || fromDetails || fallback,
        typeLabel,
      }
    }
    case 'batch': {
      const batchInfo = entityId ? lookup?.batchesById?.get(entityId) : undefined
      const machineIdFromDetails = pickDetailString(log.details, ['machineId'])
      const machineName =
        batchInfo?.machineName ||
        (machineIdFromDetails
          ? lookup?.machinesById?.get(machineIdFromDetails)
          : undefined) ||
        pickDetailString(log.details, ['machineName'])
      return {
        name: machineName || typeLabel,
        typeLabel,
      }
    }
    case 'feedstock': {
      const name =
        pickDetailString(log.details, ['name', 'feedstockName']) || typeLabel
      return { name, typeLabel }
    }
    default: {
      const name = pickDetailString(log.details, ['name']) || typeLabel
      return { name, typeLabel }
    }
  }
}

export function formatAuditDateParts(iso: string): { date: string; time: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: iso, time: '—' }
  return {
    date: d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }),
  }
}

export function getAuditActorName(log: AuditLog): string {
  const fullName = [log.actor?.firstName, log.actor?.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
  if (fullName) return fullName
  if (log.actor?.email) return log.actor.email.split('@')[0]
  if (log.actorId) return log.actorId
  return 'System'
}

export function formatAuditActionLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action]
  return action
    .replace(/[._]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function formatAuditEntityLabel(entityType: string): string {
  const key = entityType.toLowerCase()
  return ENTITY_LABELS[key] || entityType.replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function formatAuditRoleLabel(actorRole: string): string {
  const key = actorRole.toLowerCase()
  return ROLE_LABELS[key] || actorRole.replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function getAuditActionBadgeClasses(action: string): string {
  const lower = action.toLowerCase()
  if (lower.includes('delete') || lower.includes('remove')) {
    return 'bg-[#FFEAEB] text-[#D92D20]'
  }
  if (lower.includes('create') || lower.includes('register') || lower.includes('finish')) {
    return 'bg-[#E4F4D6] text-[#3D7826]'
  }
  if (lower.includes('update') || lower.includes('command') || lower.includes('rotate')) {
    return 'bg-[#FEF3C7] text-[#B45309]'
  }
  return 'bg-brand-100 text-brand-700'
}
