export type AdminAccountStatus = 'active' | 'pending' | 'suspended' | string

export interface BarangayOption {
  id: string
  name: string
  code?: string | null
  status?: string
  createdAt?: string
}

export interface CreateBarangayInput {
  name: string
  status?: 'active' | 'inactive'
}

export interface UpdateBarangayInput {
  name: string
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
  pendingBackend?: boolean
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

export interface SuperadminMachine {
  id: string
  barangayId: string
  macAddress: string
  name: string
  status: string
  lastSeen?: string | null
  createdAt: string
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
