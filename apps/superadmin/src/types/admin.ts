export type AdminAccountStatus = 'active' | 'pending' | 'suspended' | string

export interface BarangayOption {
  id: string
  name: string
  code?: string | null
  status?: string
  createdAt?: string
  userCount?: number
  machineCount?: number
}

export interface CreateBarangayInput {
  name: string
  status?: 'active' | 'inactive'
}

export interface UpdateBarangayInput {
  name?: string
  status?: 'active' | 'inactive'
}

export interface CreatedBarangayResult {
  id: string
  name: string
  code: string
  status: string
  createdAt: string
}

export interface AdminAccount {
  id: string
  barangayId: string | null
  firstName?: string | null
  lastName?: string | null
  fullName?: string | null
  birthday?: string | null
  email: string
  role: string
  status: AdminAccountStatus
  createdAt: string
  archivedAt?: string | null
  barangay?: BarangayOption | null
}

export interface CreateAdminInput {
  email: string
  barangayId: string
  password?: string
  firstName?: string
  lastName?: string
}

export interface UpdateAdminInput {
  firstName: string
  lastName: string
}

export interface CreateAdminResult {
  user: AdminAccount
  temporaryPassword: string
  emailSent: boolean
}

export interface DeleteAdminResult {
  id: string
  barangayId: string | null
  deleted: boolean
  deletedOperatorIds: string[]
}

export interface ResetAdminPasswordResult {
  emailSent: boolean
  temporaryPassword?: string
}

export interface SuperadminAuditLog {
  id: string
  actorId?: string | null
  actorRole: string
  barangayId?: string | null
  action: string
  entityType: string
  entityId?: string | null
  description: string
  details?: Record<string, unknown> | null
  createdAt: string
  actor?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    email?: string | null
    role?: string
  } | null
  barangay?: {
    id: string
    name: string
  } | null
}

export interface SuperadminAuditLogStats {
  total: number
  superadminActions: number
  adminActions: number
  operatorActions: number
}

export interface SuperadminUserRef {
  id?: string
  firstName?: string | null
  lastName?: string | null
  fullName?: string | null
  email?: string | null
}

export interface SuperadminMachine {
  id: string
  barangayId?: string | null
  macAddress: string
  name?: string | null
  status: string
  wifiSsid?: string | null
  lastSeen?: string | null
  createdAt: string
  removedAt?: string | null
  registeredBy?: string | SuperadminUserRef | null
  registeredByName?: string | null
  allocatedBy?: string | SuperadminUserRef | null
  allocatedByName?: string | null
  barangay?: {
    id: string
    name: string
  } | null
}

export interface SuperadminMachineBatch {
  id: string
  machineId: string
  machineName?: string | null
  barangayId?: string | null
  status: string
  startDate: string
  completionDate?: string | null
  totalWeight?: number
  greensWeight?: number
  finalWeight?: number | null
}

export interface SuperadminMethaneSummary {
  batchCount: number
  totalGreensKg: number
  totalFeedstockKg: number
  avoidedCh4Kg: number
  avoidedCo2eKg: number
}

export interface SuperadminMethaneBatch {
  batchId: string
  machineId: string
  machineName: string
  barangayId: string
  status: string
  startDate: string
  completionDate: string | null
  greensWeightKg: number
  totalWeightKg: number
  avoidedCh4Kg: number
  avoidedCo2eKg: number
}

export interface SuperadminMethaneData {
  barangayId: string | null
  baseline: string
  summary: SuperadminMethaneSummary
  batches: SuperadminMethaneBatch[]
}

export interface RegisterAndAllocateMachineInput {
  macAddress: string
  barangayId: string
}

export interface SuperadminOperator {
  id: string
  firstName?: string | null
  lastName?: string | null
  fullName?: string | null
  email: string
  role: string
  status: string
  createdAt: string
  barangayId: string | null
}

export function resolveAdminNameParts(
  admin?: Pick<AdminAccount, 'firstName' | 'lastName' | 'fullName'> | null
): { firstName: string; lastName: string } {
  if (!admin) return { firstName: '', lastName: '' }
  if (admin.firstName != null || admin.lastName != null) {
    return {
      firstName: admin.firstName?.trim() || '',
      lastName: admin.lastName?.trim() || '',
    }
  }
  const parts = (admin.fullName || '').trim().split(/\s+/).filter(Boolean)
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  }
}

export function getAdminDisplayName(
  admin: Pick<AdminAccount, 'fullName' | 'firstName' | 'lastName' | 'email'>
): string {
  const joined = [admin.firstName, admin.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
  if (joined) return joined
  const full = admin.fullName?.trim()
  if (full) return full
  return admin.email.split('@')[0] || 'Admin'
}

export function getOperatorDisplayName(
  op: Pick<SuperadminOperator, 'fullName' | 'firstName' | 'lastName' | 'email'>
): string {
  const joined = [op.firstName, op.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
  if (joined) return joined
  const full = op.fullName?.trim()
  if (full) return full
  return op.email.split('@')[0] || 'Operator'
}

function resolveUserRefName(
  ref?: string | SuperadminUserRef | null,
  explicitName?: string | null
): string | null {
  if (explicitName?.trim()) return explicitName.trim()
  if (!ref) return null
  if (typeof ref === 'string') return ref.trim() || null
  const joined = [ref.firstName, ref.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
  if (joined) return joined
  if (ref.fullName?.trim()) return ref.fullName.trim()
  if (ref.email?.trim()) return ref.email.split('@')[0] || null
  return null
}

export function isMachineAllocated(
  machine: Pick<SuperadminMachine, 'barangayId'>
): boolean {
  return Boolean(machine.barangayId && machine.barangayId.trim())
}

export function getMachineDisplayName(
  machine: Pick<SuperadminMachine, 'name'>
): string {
  const trimmed = machine.name?.trim()
  return trimmed ? trimmed : '--'
}

export function getMachineRegisteredByName(
  machine: Pick<SuperadminMachine, 'registeredBy' | 'registeredByName'>
): string {
  return resolveUserRefName(machine.registeredBy, machine.registeredByName) ?? '--'
}

export function getMachineAllocatedByName(
  machine: Pick<SuperadminMachine, 'barangayId' | 'allocatedBy' | 'allocatedByName'>
): string {
  if (!isMachineAllocated(machine)) return '--'
  return resolveUserRefName(machine.allocatedBy, machine.allocatedByName) ?? '--'
}
