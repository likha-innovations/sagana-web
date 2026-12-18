import type {
  AdminSortField,
  BarangaySortField,
  MachineSortField,
  SortDirection,
} from '@/components/directory-tables'
import { isDateInSuperadminRange } from '@/lib/date-range'
import {
  getAdminDisplayName,
  isMachineAllocated,
  type AdminAccount,
  type BarangayOption,
  type SuperadminMachine,
} from '@/types/admin'

export interface AdminFilterCriteria {
  search: string
  status: string
  barangayId: string
  dateRange: string
}

export interface AdminSummaryCounts {
  total: number
  active: number
  suspended: number
}

function matchesAdminScope(
  admin: AdminAccount,
  { search, barangayId, dateRange }: Omit<AdminFilterCriteria, 'status'>
): boolean {
  const q = search.trim().toLowerCase()
  const name = getAdminDisplayName(admin).toLowerCase()
  const matchesSearch =
    !q || name.includes(q) || admin.id.toLowerCase().includes(q)

  const matchesBarangay =
    !barangayId || barangayId === 'all' || admin.barangayId === barangayId

  const matchesDate = isDateInSuperadminRange(admin.createdAt, dateRange)

  return matchesSearch && matchesBarangay && matchesDate
}

export function filterAdminsForSummary(
  admins: AdminAccount[],
  { search, status, barangayId, dateRange }: AdminFilterCriteria
): AdminAccount[] {
  return admins.filter((admin) => {
    if (!matchesAdminScope(admin, { search, barangayId, dateRange })) {
      return false
    }
    const isSuspended = admin.status === 'suspended'
    return (
      status === 'all' ||
      (status === 'suspended' ? isSuspended : !isSuspended)
    )
  })
}

export function computeAdminSummaryCounts(
  admins: AdminAccount[],
  criteria: AdminFilterCriteria
): AdminSummaryCounts {
  const scoped = filterAdminsForSummary(admins, criteria)
  const suspended = scoped.filter((a) => a.status === 'suspended').length
  const active = scoped.length - suspended
  return {
    total: scoped.length,
    active,
    suspended,
  }
}

export function filterAdminsForTable(
  admins: AdminAccount[],
  criteria: AdminFilterCriteria
): AdminAccount[] {
  return admins.filter((admin) => {
    if (!matchesAdminScope(admin, criteria)) {
      return false
    }
    const isSuspended = admin.status === 'suspended'
    if (criteria.status === 'all') return !isSuspended
    return criteria.status === 'suspended' ? isSuspended : !isSuspended
  })
}

export function sortAdmins(
  admins: AdminAccount[],
  field: AdminSortField,
  direction: SortDirection
): AdminAccount[] {
  const copy = [...admins]
  const factor = direction === 'asc' ? 1 : -1

  copy.sort((a, b) => {
    let cmp = 0
    switch (field) {
      case 'id':
        cmp = a.id.localeCompare(b.id)
        break
      case 'name':
        cmp = getAdminDisplayName(a).localeCompare(getAdminDisplayName(b))
        break
      case 'status':
        cmp = (a.status || '').localeCompare(b.status || '')
        break
      case 'email':
        cmp = a.email.localeCompare(b.email)
        break
      case 'createdAt':
        cmp =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        break
    }
    return cmp * factor
  })

  return copy
}

export interface BarangayFilterCriteria {
  search: string
  status: string
  dateRange: string
}

export interface BarangaySummaryCounts {
  total: number
  active: number
  inactive: number
}

export function filterBarangays(
  barangays: BarangayOption[],
  { search, status, dateRange }: BarangayFilterCriteria
): BarangayOption[] {
  const q = search.trim().toLowerCase()
  return barangays.filter((b) => {
    const matchesSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)

    const normalizedStatus = (b.status ?? 'active').toLowerCase()
    const matchesStatus = status === 'all' || normalizedStatus === status

    const matchesDate =
      !dateRange || dateRange === 'all'
        ? true
        : isDateInSuperadminRange(b.createdAt, dateRange)

    return matchesSearch && matchesStatus && matchesDate
  })
}

export function computeBarangaySummaryCounts(
  barangays: BarangayOption[],
  criteria: BarangayFilterCriteria
): BarangaySummaryCounts {
  const scoped = filterBarangays(barangays, criteria)
  const active = scoped.filter((b) => (b.status ?? 'active') === 'active').length
  return {
    total: scoped.length,
    active,
    inactive: scoped.length - active,
  }
}

export function sortBarangays(
  barangays: BarangayOption[],
  field: BarangaySortField,
  direction: SortDirection
): BarangayOption[] {
  const copy = [...barangays]
  const factor = direction === 'asc' ? 1 : -1

  copy.sort((a, b) => {
    let cmp = 0
    switch (field) {
      case 'id':
        cmp = a.id.localeCompare(b.id, undefined, { numeric: true })
        break
      case 'name':
        cmp = a.name.localeCompare(b.name, undefined, { numeric: true })
        break
      case 'status':
        cmp = (a.status ?? 'active').localeCompare(b.status ?? 'active')
        break
      case 'createdAt': {
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0
        cmp = tA - tB
        break
      }
    }
    return cmp * factor
  })

  return copy
}

export interface MachineFilterCriteria {
  search: string
  status: string
  barangayId: string
  dateRange: string
}

export interface MachineSummaryCounts {
  total: number
  allocated: number
  unallocated: number
}

export function resolveMachineBarangayName(
  machine: Pick<SuperadminMachine, 'barangayId' | 'barangay'>,
  barangayNameById?: Map<string, string>
): string {
  if (!machine.barangayId?.trim()) return 'Unallocated'
  return (
    machine.barangay?.name ||
    barangayNameById?.get(machine.barangayId) ||
    machine.barangayId
  )
}

export function filterMachines(
  machines: SuperadminMachine[],
  { search, status, barangayId, dateRange }: MachineFilterCriteria,
  barangayNameById?: Map<string, string>
): SuperadminMachine[] {
  const q = search.trim().toLowerCase()
  return machines.filter((machine) => {
    const allocated = isMachineAllocated(machine)
    const brgyId = machine.barangayId?.trim() || ''
    const brgyName = allocated
      ? resolveMachineBarangayName(machine, barangayNameById)
      : ''

    const matchesSearch =
      !q ||
      machine.id.toLowerCase().includes(q) ||
      machine.macAddress.toLowerCase().includes(q) ||
      brgyId.toLowerCase().includes(q) ||
      brgyName.toLowerCase().includes(q)

    const matchesStatus =
      status === 'all' ||
      (status === 'allocated' ? allocated : !allocated)

    const matchesBarangay =
      !barangayId || barangayId === 'all' || brgyId === barangayId

    const matchesDate = isDateInSuperadminRange(machine.createdAt, dateRange)

    return matchesSearch && matchesStatus && matchesBarangay && matchesDate
  })
}

export function computeMachineSummaryCounts(
  machines: SuperadminMachine[],
  criteria: MachineFilterCriteria,
  barangayNameById?: Map<string, string>
): MachineSummaryCounts {
  const scoped = filterMachines(machines, criteria, barangayNameById)
  const allocated = scoped.filter((m) => isMachineAllocated(m)).length
  return {
    total: scoped.length,
    allocated,
    unallocated: scoped.length - allocated,
  }
}

export function sortMachines(
  machines: SuperadminMachine[],
  field: MachineSortField,
  direction: SortDirection,
  barangayNameById?: Map<string, string>
): SuperadminMachine[] {
  const copy = [...machines]
  const factor = direction === 'asc' ? 1 : -1

  copy.sort((a, b) => {
    let cmp = 0
    switch (field) {
      case 'id':
        cmp = a.id.localeCompare(b.id, undefined, { numeric: true })
        break
      case 'macAddress':
        cmp = a.macAddress.localeCompare(b.macAddress)
        break
      case 'barangay':
        cmp = resolveMachineBarangayName(a, barangayNameById).localeCompare(
          resolveMachineBarangayName(b, barangayNameById),
          undefined,
          { numeric: true }
        )
        break
      case 'status':
        cmp = (isMachineAllocated(a) ? 'Allocated' : 'Unallocated').localeCompare(
          isMachineAllocated(b) ? 'Allocated' : 'Unallocated'
        )
        break
      case 'createdAt':
        cmp =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        break
    }
    return cmp * factor
  })

  return copy
}

export function clampPage(
  page: number,
  totalItems: number,
  pageSize: number
): number {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  return Math.max(1, Math.min(page, totalPages))
}

export function resolveRegistrationCode(params: {
  codeData?: { code: string | null }
  snapshotCode?: string | null
  isError?: boolean
}): string {
  if (params.isError) return '—'
  if (params.codeData !== undefined) {
    return params.codeData.code ?? '—'
  }
  return params.snapshotCode ?? '—'
}

export function summarizeSettledResults<T extends { id: string }>(
  targets: readonly T[],
  settled: readonly PromiseSettledResult<unknown>[],
  fallbackError: string
): { failedIds: string[]; firstError: string | null } {
  const failedIds: string[] = []
  let firstError: string | null = null

  settled.forEach((result, idx) => {
    if (result.status === 'rejected') {
      failedIds.push(targets[idx].id)
      if (!firstError) {
        firstError =
          result.reason instanceof Error ? result.reason.message : fallbackError
      }
    }
  })

  return { failedIds, firstError }
}
