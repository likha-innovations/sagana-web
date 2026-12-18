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

function isEndpointMissingError(err: unknown): boolean {
  return err instanceof ApiError && (err.statusCode === 404 || err.statusCode === 405)
}

export const superadminApi = {
  listBarangays: async (): Promise<BarangayOption[]> => {
    const raw = await api.get<BarangayOption[]>('/superadmin/barangays')
    return (Array.isArray(raw) ? raw : []).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    )
  },

  createBarangay: (input: CreateBarangayInput): Promise<CreatedBarangayResult> =>
    api.post<CreatedBarangayResult>('/superadmin/barangays', input),

  updateBarangay: (
    id: string,
    input: UpdateBarangayInput
  ): Promise<BarangayOption> =>
    api.patch<BarangayOption>(`/superadmin/barangays/${encodeURIComponent(id)}`, input),

  deleteBarangay: (id: string): Promise<{ id: string; deleted: boolean }> =>
    api.delete<{ id: string; deleted: boolean }>(
      `/superadmin/barangays/${encodeURIComponent(id)}`
    ),

  getBarangayCode: async (barangayId: string): Promise<{ code: string | null }> => {
    try {
      return await api.get<{ code: string | null }>(
        `/superadmin/barangays/${encodeURIComponent(barangayId)}/code`
      )
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      return api.get<{ code: string | null }>(
        `/barangays/code?barangayId=${encodeURIComponent(barangayId)}`
      )
    }
  },

  rotateBarangayCode: async (
    barangayId: string
  ): Promise<{ barangayId: string; code: string }> => {
    try {
      return await api.post<{ barangayId: string; code: string }>(
        `/superadmin/barangays/${encodeURIComponent(barangayId)}/code/rotate`
      )
    } catch (err) {
      if (!isEndpointMissingError(err)) throw err
      return api.post<{ barangayId: string; code: string }>(
        `/barangays/code/rotate?barangayId=${encodeURIComponent(barangayId)}`
      )
    }
  },

  listAdmins: async (): Promise<AdminAccount[]> => {
    const raw = await api.get<AdminAccount[]>('/superadmin/admins')
    return Array.isArray(raw) ? raw : []
  },

  createAdmin: (input: CreateAdminInput): Promise<CreateAdminResult> =>
    api.post<CreateAdminResult>('/superadmin/admins', input),

  updateAdmin: (id: string, input: UpdateAdminInput): Promise<AdminAccount> =>
    api.patch<AdminAccount>(`/superadmin/admins/${encodeURIComponent(id)}`, input),

  updateAdminStatus: (
    id: string,
    status: 'active' | 'suspended'
  ): Promise<AdminAccount> =>
    api.patch<AdminAccount>(
      `/superadmin/admins/${encodeURIComponent(id)}/status`,
      { status }
    ),

  deleteAdmin: (id: string): Promise<DeleteAdminResult> =>
    api.delete<DeleteAdminResult>(`/superadmin/admins/${encodeURIComponent(id)}`),

  resetAdminPassword: (id: string): Promise<ResetAdminPasswordResult> =>
    api.post<ResetAdminPasswordResult>(
      `/superadmin/admins/${encodeURIComponent(id)}/reset-password`
    ),

  listAdminAuditLogs: async (adminId: string): Promise<SuperadminAuditLog[]> => {
    const actorQs = new URLSearchParams({ actorId: adminId, limit: '100', offset: '0' })
    const entityQs = new URLSearchParams({ entityId: adminId, limit: '100', offset: '0' })
    const [byActor, byEntity] = await Promise.all([
      api.get<{ items?: SuperadminAuditLog[] }>(`/audit-logs?${actorQs.toString()}`),
      api.get<{ items?: SuperadminAuditLog[] }>(`/audit-logs?${entityQs.toString()}`),
    ])

    const byId = new Map<string, SuperadminAuditLog>()
    for (const item of [...(byActor?.items ?? []), ...(byEntity?.items ?? [])]) {
      byId.set(item.id, item)
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  },

  listMachineAuditLogs: async (machineId: string): Promise<SuperadminAuditLog[]> => {
    const qs = new URLSearchParams({
      action: 'machine.register',
      entityType: 'machine',
      entityId: machineId,
      limit: '50',
      offset: '0',
    })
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
    return (Array.isArray(raw) ? raw : []).filter((item) => !item.removedAt)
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

  registerAndAllocateMachine: (
    input: RegisterAndAllocateMachineInput
  ): Promise<SuperadminMachine> =>
    api.post<SuperadminMachine>('/superadmin/machines', input),

  deleteMachine: async (id: string): Promise<{ id: string; deleted: boolean }> => {
    await api.delete<void>(`/machines/${encodeURIComponent(id)}`)
    return { id, deleted: true }
  },
}
