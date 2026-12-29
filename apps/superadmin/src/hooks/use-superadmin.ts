import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAuditLogs } from '@sagana/shared/api/audit-log'
import { useAuthContext } from '@sagana/shared/hooks/use-auth-context'
import type {
  AuditLogListResponse,
  AuditLogQueryParams,
} from '@sagana/shared/types/audit-log'
import { superadminApi } from '@/api/superadmin.api'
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
  SuperadminAuditLogStats,
  SuperadminMachine,
  SuperadminMachineBatch,
  SuperadminMethaneData,
  SuperadminOperator,
  UpdateAdminInput,
  UpdateBarangayInput,
} from '@/types/admin'

export const superadminKeys = {
  all: ['superadmin'] as const,
  admins: ['superadmin', 'admins'] as const,
  barangays: ['superadmin', 'barangays'] as const,
  machines: ['superadmin', 'machines'] as const,
  batches: ['superadmin', 'batches'] as const,
  methane: (dateRange = 'all') => ['superadmin', 'methane', dateRange] as const,
  machineBatches: (machineId: string) => ['superadmin', 'machine-batches', machineId] as const,
  machineLogs: (machineId: string) => ['superadmin', 'machine-logs', machineId] as const,
  barangayCode: (barangayId: string) => ['superadmin', 'barangay-code', barangayId] as const,
  adminLogs: (actorId: string) => ['superadmin', 'admin-logs', actorId] as const,
  barangayLogs: (barangayId: string) => ['superadmin', 'barangay-logs', barangayId] as const,
  barangayMachinesAll: ['superadmin', 'barangay-machines'] as const,
  barangayMachines: (barangayId: string) => ['superadmin', 'barangay-machines', barangayId] as const,
  barangayOperators: (barangayId: string) => ['superadmin', 'barangay-operators', barangayId] as const,
  auditLogs: (params: AuditLogQueryParams = {}) => ['superadmin', 'audit-logs', params] as const,
  auditLogStats: ['superadmin', 'audit-logs', 'stats'] as const,
}

export function useAdmins() {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<AdminAccount[]>({
    queryKey: superadminKeys.admins,
    queryFn: superadminApi.listAdmins,
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useBarangays() {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<BarangayOption[]>({
    queryKey: superadminKeys.barangays,
    queryFn: superadminApi.listBarangays,
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 60 * 5,
  })
}

export function useCreateAdmin() {
  const queryClient = useQueryClient()

  return useMutation<CreateAdminResult, Error, CreateAdminInput>({
    mutationFn: (input) => superadminApi.createAdmin(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: superadminKeys.admins })
    },
  })
}

export function useUpdateAdmin() {
  const queryClient = useQueryClient()

  return useMutation<
    AdminAccount,
    Error,
    { id: string; data: UpdateAdminInput }
  >({
    mutationFn: ({ id, data }) => superadminApi.updateAdmin(id, data),
    onSuccess: (updated, vars) => {
      queryClient.setQueryData<AdminAccount[]>(superadminKeys.admins, (prev) =>
        prev?.map((item) => (item.id === vars.id ? { ...item, ...updated } : item))
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.admins })
    },
  })
}

export function useUpdateAdminStatus() {
  const queryClient = useQueryClient()

  return useMutation<
    AdminAccount,
    Error,
    { id: string; status: 'active' | 'suspended' }
  >({
    mutationFn: ({ id, status }) => superadminApi.updateAdminStatus(id, status),
    onSuccess: (updated, vars) => {
      queryClient.setQueryData<AdminAccount[]>(superadminKeys.admins, (prev) =>
        prev?.map((item) => (item.id === vars.id ? { ...item, ...updated } : item))
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.admins })
    },
  })
}

export function useDeleteAdmin() {
  const queryClient = useQueryClient()

  return useMutation<DeleteAdminResult, Error, string>({
    mutationFn: (id) => superadminApi.deleteAdmin(id),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<AdminAccount[]>(superadminKeys.admins, (prev) =>
        prev?.filter((item) => item.id !== id)
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.admins })
    },
  })
}

export function useResetAdminPassword() {
  return useMutation<ResetAdminPasswordResult, Error, string>({
    mutationFn: (id) => superadminApi.resetAdminPassword(id),
  })
}

export function useCreateBarangay() {
  const queryClient = useQueryClient()

  return useMutation<CreatedBarangayResult, Error, CreateBarangayInput>({
    mutationFn: (input) => superadminApi.createBarangay(input),
    onSuccess: (created) => {
      queryClient.setQueryData<BarangayOption[]>(superadminKeys.barangays, (prev) => {
        const nextItem: BarangayOption = {
          id: created.id,
          name: created.name,
          code: created.code,
          status: created.status,
          createdAt: created.createdAt,
        }
        const filtered = (prev ?? []).filter((b) => b.id !== created.id)
        return [...filtered, nextItem].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true })
        )
      })
      void queryClient.invalidateQueries({ queryKey: superadminKeys.barangays })
    },
  })
}

export function useUpdateBarangay() {
  const queryClient = useQueryClient()

  return useMutation<
    BarangayOption,
    Error,
    { id: string; data: UpdateBarangayInput }
  >({
    mutationFn: ({ id, data }) => superadminApi.updateBarangay(id, data),
    onSuccess: (updated, vars) => {
      queryClient.setQueryData<BarangayOption[]>(superadminKeys.barangays, (prev) =>
        prev
          ?.map((b) => (b.id === vars.id ? { ...b, ...updated } : b))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      )
      queryClient.setQueryData<AdminAccount[]>(superadminKeys.admins, (prev) =>
        prev?.map((a) =>
          a.barangayId === vars.id && a.barangay && updated.name
            ? { ...a, barangay: { ...a.barangay, name: updated.name } }
            : a
        )
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.barangays })
    },
  })
}

export function useDeleteBarangay() {
  const queryClient = useQueryClient()

  return useMutation<
    { id: string; deleted: boolean },
    Error,
    string
  >({
    mutationFn: (id) => superadminApi.deleteBarangay(id),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<BarangayOption[]>(superadminKeys.barangays, (prev) =>
        prev?.filter((b) => b.id !== id)
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.barangays })
    },
  })
}

export function useBarangayCode(barangayId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<{ code: string | null }>({
    queryKey: superadminKeys.barangayCode(barangayId ?? ''),
    queryFn: () => superadminApi.getBarangayCode(barangayId as string),
    enabled: Boolean(barangayId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useRotateBarangayCode() {
  const queryClient = useQueryClient()

  return useMutation<{ barangayId: string; code: string }, Error, string>({
    mutationFn: (barangayId) => superadminApi.rotateBarangayCode(barangayId),
    onSuccess: (res) => {
      queryClient.setQueryData<{ code: string | null }>(
        superadminKeys.barangayCode(res.barangayId),
        { code: res.code }
      )
      queryClient.setQueryData<BarangayOption[]>(superadminKeys.barangays, (prev) =>
        prev?.map((b) => (b.id === res.barangayId ? { ...b, code: res.code } : b))
      )
    },
  })
}

export function useAdminActivityLogs(actorId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminAuditLog[]>({
    queryKey: superadminKeys.adminLogs(actorId ?? ''),
    queryFn: () => superadminApi.listAdminAuditLogs(actorId as string),
    enabled: Boolean(actorId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useBarangayActivityLogs(barangayId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminAuditLog[]>({
    queryKey: superadminKeys.barangayLogs(barangayId ?? ''),
    queryFn: () => superadminApi.listBarangayAuditLogs(barangayId as string),
    enabled: Boolean(barangayId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useBarangayMachines(barangayId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminMachine[]>({
    queryKey: superadminKeys.barangayMachines(barangayId ?? ''),
    queryFn: () => superadminApi.listBarangayMachines(barangayId as string),
    enabled: Boolean(barangayId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useBarangayOperators(barangayId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminOperator[]>({
    queryKey: superadminKeys.barangayOperators(barangayId ?? ''),
    queryFn: () => superadminApi.listBarangayOperators(barangayId as string),
    enabled: Boolean(barangayId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useMachines() {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminMachine[]>({
    queryKey: superadminKeys.machines,
    queryFn: superadminApi.listMachines,
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useBatches() {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminMachineBatch[]>({
    queryKey: superadminKeys.batches,
    queryFn: superadminApi.listBatches,
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useMethaneSummary(dateRange = 'all') {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminMethaneData | null>({
    queryKey: superadminKeys.methane(dateRange),
    queryFn: () => superadminApi.getMethaneSummary(dateRange),
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useMachineBatches(machineId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminMachineBatch[]>({
    queryKey: superadminKeys.machineBatches(machineId ?? ''),
    queryFn: () => superadminApi.listMachineBatches(machineId as string),
    enabled: Boolean(machineId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useMachineAuditLogs(machineId?: string) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminAuditLog[]>({
    queryKey: superadminKeys.machineLogs(machineId ?? ''),
    queryFn: () => superadminApi.listMachineAuditLogs(machineId as string),
    enabled: Boolean(machineId) && isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useRegisterMachine() {
  const queryClient = useQueryClient()

  return useMutation<
    SuperadminMachine,
    Error,
    RegisterAndAllocateMachineInput
  >({
    mutationFn: (input) => superadminApi.registerAndAllocateMachine(input),
    onSuccess: (created) => {
      queryClient.setQueryData<SuperadminMachine[]>(superadminKeys.machines, (prev) => {
        const filtered = (prev ?? []).filter((m) => m.id !== created.id)
        return [created, ...filtered]
      })
      void queryClient.invalidateQueries({ queryKey: superadminKeys.machines })
      void queryClient.invalidateQueries({
        queryKey: superadminKeys.barangayMachines(created.barangayId ?? ''),
      })
    },
  })
}

export function useDeleteMachine() {
  const queryClient = useQueryClient()

  return useMutation<
    { id: string; deleted: boolean },
    Error,
    string
  >({
    mutationFn: (id) => superadminApi.deleteMachine(id),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<SuperadminMachine[]>(superadminKeys.machines, (prev) =>
        prev?.filter((m) => m.id !== id)
      )
      queryClient.setQueriesData<SuperadminMachine[]>(
        { queryKey: superadminKeys.barangayMachinesAll },
        (prev) => prev?.filter((m) => m.id !== id)
      )
      void queryClient.invalidateQueries({ queryKey: superadminKeys.machines })
      void queryClient.invalidateQueries({
        queryKey: superadminKeys.barangayMachinesAll,
      })
    },
  })
}

export function useSuperadminAuditLogs(params: AuditLogQueryParams = {}) {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<AuditLogListResponse>({
    queryKey: superadminKeys.auditLogs(params),
    queryFn: () => fetchAuditLogs(params),
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}

export function useSuperadminAuditLogStats() {
  const { isLoaded, isSignedIn, role } = useAuthContext()
  return useQuery<SuperadminAuditLogStats>({
    queryKey: superadminKeys.auditLogStats,
    queryFn: superadminApi.getAuditLogStats,
    enabled: isLoaded && isSignedIn && role === 'superadmin',
    staleTime: 1000 * 30,
  })
}
