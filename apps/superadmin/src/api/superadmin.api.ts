import { api } from '@sagana/shared/api/client'
import { ApiError } from '@sagana/shared/types/api'
import type {
  AdminAccount,
  BarangayOption,
  CreateAdminInput,
  CreateAdminResult,
  CreateBarangayInput,
  CreatedBarangayResult,
  DeleteAdminResult,
  RegisterAndAllocateMachineInput,
  ResetAdminPasswordResult,
  SuperadminAuditLog,
  SuperadminMachine,
  SuperadminMachineBatch,
  SuperadminOperator,
  UpdateAdminInput,
  UpdateBarangayInput,
} from '@/types/admin'

// Client-side session overlays used only when backend endpoints return 404 (not yet implemented).
const adminOverrides = new Map<string, Partial<AdminAccount>>()
const barangayOverrides = new Map<string, Partial<BarangayOption>>()
const deletedBarangayIds = new Set<string>()
const createdBarangaysCache = new Map<string, BarangayOption>()
const createdMachinesCache = new Map<string, SuperadminMachine>()
const deletedMachineIds = new Set<string>()

function isEndpointMissingError(err: unknown): boolean {
  return err instanceof ApiError && (err.statusCode === 404 || err.statusCode === 405)
}

function applyAdminOverrides(admin: AdminAccount): AdminAccount {
  const patch = adminOverrides.get(admin.id)
  const base = patch ? { ...admin, ...patch } : admin
  if (base.barangay?.id) {
    const brgyPatch = barangayOverrides.get(base.barangay.id)
    if (brgyPatch) {
      return { ...base, barangay: { ...base.barangay, ...brgyPatch } }
    }
  }
  return base
}

function applyBarangayOverrides(barangay: BarangayOption): BarangayOption {
  const cached = createdBarangaysCache.get(barangay.id)
  const patch = barangayOverrides.get(barangay.id)
  return {
    status: 'active',
    ...cached,
    ...barangay,
    ...patch,
  }
}

export function clearSuperadminApiOverlaysForTests(): void {
  adminOverrides.clear()
  barangayOverrides.clear()
  deletedBarangayIds.clear()
  createdBarangaysCache.clear()
  createdMachinesCache.clear()
  deletedMachineIds.clear()
}

export const superadminApi = {
  listBarangays: async (): Promise<BarangayOption[]> => {
    const raw = await api.get<BarangayOption[]>('/barangays')
    const mergedById = new Map<string, BarangayOption>()

    for (const item of raw) {
      if (deletedBarangayIds.has(item.id)) continue
      mergedById.set(item.id, applyBarangayOverrides(item))
    }

    for (const [id, cached] of createdBarangaysCache.entries()) {
      if (!deletedBarangayIds.has(id) && !mergedById.has(id)) {
        mergedById.set(id, applyBarangayOverrides(cached))
      }
    }

    return Array.from(mergedById.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    )
  },

  createBarangay: async (input: CreateBarangayInput): Promise<CreatedBarangayResult> => {
    const created = await api.post<CreatedBarangayResult>('/superadmin/barangays', input)
    createdBarangaysCache.set(created.id, {
      id: created.id,
      name: created.name,
      code: created.code,
      status: created.status,
      createdAt: created.createdAt,
    })
    return created
  },

  updateBarangay: async (
    id: string,
    input: UpdateBarangayInput
  ): Promise<{ barangay: Partial<BarangayOption>; pendingBackend: boolean }> => {
    try {
      const updated = await api.patch<BarangayOption>(
        `/superadmin/barangays/${encodeURIComponent(id)}`,
        input
      )
      barangayOverrides.delete(id)
      return { barangay: updated, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      const existing = barangayOverrides.get(id) ?? {}
      const next = { ...existing, name: input.name }
      barangayOverrides.set(id, next)
      const cached = createdBarangaysCache.get(id)
      if (cached) {
        createdBarangaysCache.set(id, { ...cached, name: input.name })
      }
      return { barangay: { id, ...next }, pendingBackend: true }
    }
  },

  deleteBarangay: async (
    id: string
  ): Promise<{ id: string; deleted: boolean; pendingBackend: boolean }> => {
    try {
      await api.delete<void>(`/superadmin/barangays/${encodeURIComponent(id)}`)
      deletedBarangayIds.add(id)
      createdBarangaysCache.delete(id)
      barangayOverrides.delete(id)
      return { id, deleted: true, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      deletedBarangayIds.add(id)
      createdBarangaysCache.delete(id)
      barangayOverrides.delete(id)
      return { id, deleted: true, pendingBackend: true }
    }
  },

  getBarangayCode: (barangayId: string): Promise<{ code: string | null }> =>
    api.get<{ code: string | null }>(
      `/barangays/code?barangayId=${encodeURIComponent(barangayId)}`
    ),

  rotateBarangayCode: async (
    barangayId: string
  ): Promise<{ barangayId: string; code: string }> => {
    const res = await api.post<{ barangayId: string; code: string }>(
      `/barangays/code/rotate?barangayId=${encodeURIComponent(barangayId)}`
    )
    const cached = createdBarangaysCache.get(barangayId)
    if (cached) {
      createdBarangaysCache.set(barangayId, { ...cached, code: res.code })
    }
    return res
  },

  listAdmins: async (): Promise<AdminAccount[]> => {
    const raw = await api.get<AdminAccount[]>('/superadmin/admins')
    for (const admin of raw) {
      if (admin.barangay?.id) {
        const existing = createdBarangaysCache.get(admin.barangay.id)
        createdBarangaysCache.set(admin.barangay.id, {
          ...admin.barangay,
          ...existing,
          createdAt: existing?.createdAt ?? admin.barangay.createdAt,
          status: existing?.status ?? admin.barangay.status ?? 'active',
        })
      }
    }
    return raw.map(applyAdminOverrides)
  },

  createAdmin: (input: CreateAdminInput): Promise<CreateAdminResult> =>
    api.post<CreateAdminResult>('/superadmin/admins', input),

  updateAdmin: async (
    id: string,
    input: UpdateAdminInput
  ): Promise<{ admin: Partial<AdminAccount>; pendingBackend: boolean }> => {
    try {
      const updated = await api.patch<AdminAccount>(
        `/superadmin/admins/${encodeURIComponent(id)}`,
        input
      )
      adminOverrides.delete(id)
      return { admin: updated, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      const existing = adminOverrides.get(id) ?? {}
      const fullName = `${input.firstName} ${input.lastName}`.trim()
      const next = {
        ...existing,
        firstName: input.firstName,
        lastName: input.lastName,
        fullName,
      }
      adminOverrides.set(id, next)
      return { admin: { id, ...next }, pendingBackend: true }
    }
  },

  updateAdminStatus: async (
    id: string,
    status: 'active' | 'suspended'
  ): Promise<{ id: string; status: string; pendingBackend: boolean }> => {
    try {
      await api.patch<void>(
        `/superadmin/admins/${encodeURIComponent(id)}/status`,
        { status }
      )
      adminOverrides.delete(id)
      return { id, status, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      const existing = adminOverrides.get(id) ?? {}
      adminOverrides.set(id, {
        ...existing,
        status,
        archivedAt: status === 'suspended' ? new Date().toISOString() : null,
      })
      return { id, status, pendingBackend: true }
    }
  },

  deleteAdmin: async (id: string): Promise<DeleteAdminResult> => {
    const res = await api.delete<DeleteAdminResult>(
      `/superadmin/admins/${encodeURIComponent(id)}`
    )
    adminOverrides.delete(id)
    return res
  },

  resetAdminPassword: async (id: string): Promise<ResetAdminPasswordResult> => {
    try {
      const res = await api.post<ResetAdminPasswordResult>(
        `/superadmin/admins/${encodeURIComponent(id)}/reset-password`
      )
      return { ...res, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      return { emailSent: false, pendingBackend: true }
    }
  },

  listAdminAuditLogs: async (actorId: string): Promise<SuperadminAuditLog[]> => {
    const qs = new URLSearchParams({ actorId, limit: '100', offset: '0' })
    const res = await api.get<{ items?: SuperadminAuditLog[] }>(`/audit-logs?${qs.toString()}`)
    return Array.isArray(res?.items) ? res.items : []
  },

  listBarangayAuditLogs: async (barangayId: string): Promise<SuperadminAuditLog[]> => {
    const qs = new URLSearchParams({ barangayId, limit: '100', offset: '0' })
    const res = await api.get<{ items?: SuperadminAuditLog[] }>(`/audit-logs?${qs.toString()}`)
    return Array.isArray(res?.items) ? res.items : []
  },

  listBarangayMachines: async (barangayId: string): Promise<SuperadminMachine[]> => {
    const res = await api.get<SuperadminMachine[]>(
      `/machines?barangayId=${encodeURIComponent(barangayId)}`
    )
    return Array.isArray(res) ? res : []
  },

  listBarangayOperators: async (barangayId: string): Promise<SuperadminOperator[]> => {
    const res = await api.get<SuperadminOperator[]>(
      `/operators?barangayId=${encodeURIComponent(barangayId)}`
    )
    return Array.isArray(res) ? res : []
  },

  listMachines: async (): Promise<SuperadminMachine[]> => {
    const raw = await api.get<SuperadminMachine[]>('/machines')
    const mergedById = new Map<string, SuperadminMachine>()

    for (const item of Array.isArray(raw) ? raw : []) {
      if (deletedMachineIds.has(item.id) || item.removedAt) continue
      const cachedBrgy = item.barangayId
        ? createdBarangaysCache.get(item.barangayId)
        : undefined
      mergedById.set(item.id, {
        ...item,
        barangay:
          item.barangay ??
          (cachedBrgy ? { id: cachedBrgy.id, name: cachedBrgy.name } : null),
      })
    }

    for (const [id, cached] of createdMachinesCache.entries()) {
      if (!deletedMachineIds.has(id) && !mergedById.has(id)) {
        mergedById.set(id, cached)
      }
    }

    return Array.from(mergedById.values())
  },

  listMachineBatches: async (machineId: string): Promise<SuperadminMachineBatch[]> => {
    const raw = await api.get<SuperadminMachineBatch[]>('/batches')
    return (Array.isArray(raw) ? raw : [])
      .filter((b) => b.machineId === machineId)
      .sort(
        (a, b) =>
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
      )
  },

  registerAndAllocateMachine: async (
    input: RegisterAndAllocateMachineInput,
    options?: { barangayName?: string; allocatedByName?: string }
  ): Promise<{ machine: SuperadminMachine; pendingBackend: boolean }> => {
    try {
      const created = await api.post<SuperadminMachine>(
        '/superadmin/machines',
        input
      )
      deletedMachineIds.delete(created.id)
      createdMachinesCache.set(created.id, created)
      return { machine: created, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      const hexTail = input.macAddress.replace(/[^0-9A-Fa-f]/g, '').slice(-4).toUpperCase()
      const id = `M${Date.now().toString(36).toUpperCase().slice(-4)}${hexTail}`
      const barangayName =
        options?.barangayName ??
        createdBarangaysCache.get(input.barangayId)?.name
      const machine: SuperadminMachine = {
        id,
        barangayId: input.barangayId,
        macAddress: input.macAddress,
        name: null,
        status: 'offline',
        createdAt: new Date().toISOString(),
        registeredByName: '--',
        allocatedByName: options?.allocatedByName || 'Superadmin',
        barangay: barangayName
          ? { id: input.barangayId, name: barangayName }
          : null,
      }
      createdMachinesCache.set(machine.id, machine)
      return { machine, pendingBackend: true }
    }
  },

  deleteMachine: async (
    id: string
  ): Promise<{ id: string; deleted: boolean; pendingBackend: boolean }> => {
    try {
      await api.delete<void>(`/machines/${encodeURIComponent(id)}`)
      deletedMachineIds.add(id)
      createdMachinesCache.delete(id)
      return { id, deleted: true, pendingBackend: false }
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      deletedMachineIds.add(id)
      createdMachinesCache.delete(id)
      return { id, deleted: true, pendingBackend: true }
    }
  },
}
