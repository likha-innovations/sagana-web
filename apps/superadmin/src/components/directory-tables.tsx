import { ArrowDown, ArrowUp, ArrowUpDown, Ban } from 'lucide-react'
import { formatDate, getInitials } from '@sagana/shared/lib/utils'
import { Skeleton } from '@sagana/ui'
import {
  getAdminDisplayName,
  isMachineAllocated,
  type AdminAccount,
  type BarangayOption,
  type SuperadminMachine,
} from '@/types/admin'

export type AdminSortField =
  | 'id'
  | 'name'
  | 'status'
  | 'email'
  | 'createdAt'

export type BarangaySortField = 'id' | 'name' | 'status' | 'createdAt'

export type MachineSortField =
  | 'id'
  | 'macAddress'
  | 'barangay'
  | 'status'
  | 'createdAt'

export type SortDirection = 'asc' | 'desc'

function formatCompactId(id: string): string {
  const trimmed = id.trim()
  if (trimmed.length <= 16) return trimmed
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}`
}

function SortHeaderButton({
  label,
  active,
  direction,
  onClick,
}: {
  label: string
  active: boolean
  direction: SortDirection
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
    >
      <span>{label}</span>
      {active ? (
        direction === 'asc' ? (
          <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
      )}
    </button>
  )
}

interface AdminsTableProps {
  admins: AdminAccount[]
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  sortField: AdminSortField
  sortDirection: SortDirection
  onSortChange: (field: AdminSortField) => void
  onRetry: () => void
  onClearFilters: () => void
  onRowClick: (admin: AdminAccount) => void
  onSuspendClick?: (admin: AdminAccount) => void
}

function getAdminStatusBadge(status: string): { label: string; classes: string } {
  if (status === 'suspended') {
    return { label: 'Suspended', classes: 'bg-[#FFEAEB] text-[#D92D20]' }
  }
  if (status === 'pending') {
    return { label: 'Pending', classes: 'bg-[#FEF3C7] text-[#B45309]' }
  }
  return { label: 'Active', classes: 'bg-[#E4F4D6] text-[#3D7826]' }
}

export function AdminsTable({
  admins,
  isLoading,
  isError,
  hasActiveFilters,
  sortField,
  sortDirection,
  onSortChange,
  onRetry,
  onClearFilters,
  onRowClick,
  onSuspendClick,
}: AdminsTableProps) {
  if (isLoading) {
    return (
      <>
        <div className="flex flex-col gap-3 sm:hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-white p-4">
              <Skeleton className="h-4 w-36 rounded mb-2" />
              <Skeleton className="h-3 w-44 rounded mb-2" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-205 table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[13px] font-semibold text-foreground">
                <th scope="col" className="w-[14%] pb-3 pr-3 font-semibold whitespace-nowrap">Admin ID</th>
                <th scope="col" className="w-[27%] pb-3 pr-3 font-semibold whitespace-nowrap">Admin Name</th>
                <th scope="col" className="w-[12%] pb-3 pr-3 font-semibold whitespace-nowrap">Status</th>
                <th scope="col" className="w-[24%] pb-3 pr-3 font-semibold whitespace-nowrap">Email Address</th>
                <th scope="col" className="w-[13%] pb-3 pr-3 font-semibold whitespace-nowrap">Date Created</th>
                <th scope="col" className="w-[10%] pb-3 text-right pr-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="h-14" role="status" aria-label="Loading row">
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-24 rounded" /></td>
                  <td className="py-2.5 pr-3"><div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-4 w-28 rounded" /></div></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-6 w-16 rounded-full" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-36 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-20 rounded" /></td>
                  <td className="py-2.5 text-right pr-2"><Skeleton className="ml-auto h-4 w-12 rounded" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-2">Failed to load admin accounts.</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#627515] cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  if (admins.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-3">
          {hasActiveFilters ? 'No matching admin accounts found' : 'No admin accounts found'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-[#F2F1EB] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:hidden">
        {admins.map((admin) => {
          const name = getAdminDisplayName(admin)
          const initials = getInitials(name, 'AD')
          const badge = getAdminStatusBadge(admin.status)

          return (
            <div
              key={admin.id}
              role="button"
              tabIndex={0}
              onClick={() => onRowClick(admin)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onRowClick(admin)
                }
              }}
              className="rounded-2xl border border-border bg-white p-4 active:bg-[#F2F1EB] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-medium text-brand-700">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-foreground truncate">{name}</p>
                  <p title={admin.id} className="text-[11px] font-medium text-text-email truncate">
                    {formatCompactId(admin.id)}
                  </p>
                </div>
                <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${badge.classes}`}>
                  {badge.label}
                </span>
              </div>
              <p className="text-xs text-text-email truncate mb-2">{admin.email}</p>
              <div className="flex items-center justify-between text-xs text-text-email">
                <span>Created {formatDate(admin.createdAt)}</span>
                {onSuspendClick &&
                  admin.status !== 'suspended' &&
                  admin.status !== 'pending' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSuspendClick(admin)
                      }}
                      className="font-semibold text-destructive hover:opacity-80 cursor-pointer"
                    >
                      Suspend
                    </button>
                  )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-205 table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-[13px] font-semibold text-foreground">
              <th scope="col" className="w-[14%] pb-3 pr-3">
                <SortHeaderButton
                  label="Admin ID"
                  active={sortField === 'id'}
                  direction={sortDirection}
                  onClick={() => onSortChange('id')}
                />
              </th>
              <th scope="col" className="w-[27%] pb-3 pr-3">
                <SortHeaderButton
                  label="Admin Name"
                  active={sortField === 'name'}
                  direction={sortDirection}
                  onClick={() => onSortChange('name')}
                />
              </th>
              <th scope="col" className="w-[12%] pb-3 pr-3">
                <SortHeaderButton
                  label="Status"
                  active={sortField === 'status'}
                  direction={sortDirection}
                  onClick={() => onSortChange('status')}
                />
              </th>
              <th scope="col" className="w-[24%] pb-3 pr-3">
                <SortHeaderButton
                  label="Email Address"
                  active={sortField === 'email'}
                  direction={sortDirection}
                  onClick={() => onSortChange('email')}
                />
              </th>
              <th scope="col" className="w-[13%] pb-3 pr-3">
                <SortHeaderButton
                  label="Date Created"
                  active={sortField === 'createdAt'}
                  direction={sortDirection}
                  onClick={() => onSortChange('createdAt')}
                />
              </th>
              <th scope="col" className="w-[10%] pb-3 text-right pr-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {admins.map((admin) => {
              const name = getAdminDisplayName(admin)
              const initials = getInitials(name, 'AD')
              const badge = getAdminStatusBadge(admin.status)

              return (
                <tr
                  key={admin.id}
                  onClick={() => onRowClick(admin)}
                  className="h-14 transition-colors hover:bg-[#F2F1EB]/70 cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <span
                      title={admin.id}
                      className="block truncate text-xs font-medium text-text-email"
                    >
                      {formatCompactId(admin.id)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-medium leading-none text-brand-700">
                        {initials}
                      </div>
                      <span className="truncate text-[13px] font-medium leading-[140%] text-foreground">
                        {name}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span title={admin.email} className="block truncate text-[13px] font-normal leading-[140%] text-text-email">
                      {admin.email}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-[13px] font-normal text-foreground whitespace-nowrap">
                    {formatDate(admin.createdAt)}
                  </td>
                  <td className="py-2.5 text-right pr-2" onClick={(e) => e.stopPropagation()}>
                    {onSuspendClick &&
                      admin.status !== 'suspended' &&
                      admin.status !== 'pending' && (
                        <button
                          type="button"
                          onClick={() => onSuspendClick(admin)}
                          aria-label={`Suspend ${name}`}
                          className="inline-flex items-center gap-1 text-[13px] font-semibold leading-none text-destructive hover:opacity-80 transition-opacity cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Suspend</span>
                        </button>
                      )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

interface BarangaysTableProps {
  barangays: BarangayOption[]
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  sortField: BarangaySortField
  sortDirection: SortDirection
  onSortChange: (field: BarangaySortField) => void
  onRetry: () => void
  onClearFilters: () => void
  onRowClick: (barangay: BarangayOption) => void
}

export function BarangaysTable({
  barangays,
  isLoading,
  isError,
  hasActiveFilters,
  sortField,
  sortDirection,
  onSortChange,
  onRetry,
  onClearFilters,
  onRowClick,
}: BarangaysTableProps) {
  if (isLoading) {
    return (
      <>
        <div className="flex flex-col gap-3 sm:hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-white p-4">
              <Skeleton className="h-4 w-36 rounded mb-2" />
              <Skeleton className="h-3 w-24 rounded mb-2" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-165 table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[13px] font-semibold text-foreground">
                <th scope="col" className="w-[18%] pb-3 pr-3 font-semibold whitespace-nowrap">Barangay ID</th>
                <th scope="col" className="w-[42%] pb-3 pr-3 font-semibold whitespace-nowrap">Barangay Name</th>
                <th scope="col" className="w-[20%] pb-3 pr-3 font-semibold whitespace-nowrap">Status</th>
                <th scope="col" className="w-[20%] pb-3 font-semibold whitespace-nowrap">Date Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="h-14" role="status" aria-label="Loading row">
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-20 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-36 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-6 w-16 rounded-full" /></td>
                  <td className="py-2.5"><Skeleton className="h-4 w-24 rounded" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-2">Failed to load barangays.</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#627515] cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  if (barangays.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-3">
          {hasActiveFilters ? 'No matching barangays found' : 'No barangays found'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-[#F2F1EB] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:hidden">
        {barangays.map((barangay) => {
          const isActive = (barangay.status ?? 'active') === 'active'
          return (
            <button
              type="button"
              key={barangay.id}
              onClick={() => onRowClick(barangay)}
              className="w-full text-left rounded-2xl border border-border bg-white p-4 active:bg-[#F2F1EB] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">{barangay.name}</p>
                  <p title={barangay.id} className="text-[11px] font-medium text-text-email truncate">
                    {formatCompactId(barangay.id)}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                    isActive
                      ? 'bg-[#E4F4D6] text-[#3D7826]'
                      : 'bg-[#FFEAEB] text-[#D92D20]'
                  }`}
                >
                  {isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs text-text-email">
                Created {barangay.createdAt ? formatDate(barangay.createdAt) : '—'}
              </p>
            </button>
          )
        })}
      </div>

      <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-165 table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-[13px] font-semibold text-foreground">
              <th scope="col" className="w-[18%] pb-3 pr-3">
                <SortHeaderButton
                  label="Barangay ID"
                  active={sortField === 'id'}
                  direction={sortDirection}
                  onClick={() => onSortChange('id')}
                />
              </th>
              <th scope="col" className="w-[42%] pb-3 pr-3">
                <SortHeaderButton
                  label="Barangay Name"
                  active={sortField === 'name'}
                  direction={sortDirection}
                  onClick={() => onSortChange('name')}
                />
              </th>
              <th scope="col" className="w-[20%] pb-3 pr-3">
                <SortHeaderButton
                  label="Status"
                  active={sortField === 'status'}
                  direction={sortDirection}
                  onClick={() => onSortChange('status')}
                />
              </th>
              <th scope="col" className="w-[20%] pb-3">
                <SortHeaderButton
                  label="Date Created"
                  active={sortField === 'createdAt'}
                  direction={sortDirection}
                  onClick={() => onSortChange('createdAt')}
                />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {barangays.map((barangay) => {
              const isActive = (barangay.status ?? 'active') === 'active'
              return (
                <tr
                  key={barangay.id}
                  onClick={() => onRowClick(barangay)}
                  className="h-14 transition-colors hover:bg-[#F2F1EB]/70 cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <span
                      title={barangay.id}
                      className="block truncate text-xs font-medium text-text-email"
                    >
                      {formatCompactId(barangay.id)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="block truncate text-[13px] font-medium leading-[140%] text-foreground">
                      {barangay.name}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                        isActive
                          ? 'bg-[#E4F4D6] text-[#3D7826]'
                          : 'bg-[#FFEAEB] text-[#D92D20]'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-2.5 text-[13px] font-normal text-foreground whitespace-nowrap">
                    {barangay.createdAt ? formatDate(barangay.createdAt) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

interface MachinesTableProps {
  machines: SuperadminMachine[]
  barangayNameById?: Map<string, string>
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  sortField: MachineSortField
  sortDirection: SortDirection
  onSortChange: (field: MachineSortField) => void
  onRetry: () => void
  onClearFilters: () => void
  onRowClick: (machine: SuperadminMachine) => void
}

function resolveTableBarangayName(
  machine: SuperadminMachine,
  barangayNameById?: Map<string, string>
): string {
  if (!isMachineAllocated(machine)) return 'Unallocated'
  const id = machine.barangayId?.trim() || ''
  return machine.barangay?.name || barangayNameById?.get(id) || id
}

export function MachinesTable({
  machines,
  barangayNameById,
  isLoading,
  isError,
  hasActiveFilters,
  sortField,
  sortDirection,
  onSortChange,
  onRetry,
  onClearFilters,
  onRowClick,
}: MachinesTableProps) {
  if (isLoading) {
    return (
      <>
        <div className="flex flex-col gap-3 sm:hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-white p-4">
              <Skeleton className="h-4 w-36 rounded mb-2" />
              <Skeleton className="h-3 w-32 rounded mb-2" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
          <table className="w-full min-w-200 table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[13px] font-semibold text-foreground">
                <th scope="col" className="w-[16%] pb-3 pr-3 font-semibold whitespace-nowrap">Machine ID</th>
                <th scope="col" className="w-[22%] pb-3 pr-3 font-semibold whitespace-nowrap">Machine MAC Address</th>
                <th scope="col" className="w-[28%] pb-3 pr-3 font-semibold whitespace-nowrap">Barangay Allocation</th>
                <th scope="col" className="w-[16%] pb-3 pr-3 font-semibold whitespace-nowrap">Status</th>
                <th scope="col" className="w-[18%] pb-3 font-semibold whitespace-nowrap">Date Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="h-14" role="status" aria-label="Loading row">
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-24 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-32 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-4 w-36 rounded" /></td>
                  <td className="py-2.5 pr-3"><Skeleton className="h-6 w-20 rounded-full" /></td>
                  <td className="py-2.5"><Skeleton className="h-4 w-24 rounded" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-2">Failed to load machines.</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#627515] cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  if (machines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
        <p className="text-sm text-text-email mb-3">
          {hasActiveFilters ? 'No matching machines found' : 'No machines found'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-[#F2F1EB] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:hidden">
        {machines.map((machine) => {
          const allocated = isMachineAllocated(machine)
          const barangayName = resolveTableBarangayName(machine, barangayNameById)

          return (
            <button
              type="button"
              key={machine.id}
              onClick={() => onRowClick(machine)}
              className="w-full text-left rounded-2xl border border-border bg-white p-4 active:bg-[#F2F1EB] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">
                    {barangayName}
                  </p>
                  <p title={machine.id} className="text-[11px] font-medium text-text-email truncate">
                    {formatCompactId(machine.id)} · {machine.macAddress}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                    allocated
                      ? 'bg-[#E4F4D6] text-[#3D7826]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  {allocated ? 'Allocated' : 'Unallocated'}
                </span>
              </div>
              <p className="text-xs text-text-email">
                Created {formatDate(machine.createdAt)}
              </p>
            </button>
          )
        })}
      </div>

      <div className="hidden sm:block w-full overflow-x-auto [&::-webkit-scrollbar]:hidden scrollbar-none">
        <table className="w-full min-w-200 table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-[13px] font-semibold text-foreground">
              <th scope="col" className="w-[16%] pb-3 pr-3">
                <SortHeaderButton
                  label="Machine ID"
                  active={sortField === 'id'}
                  direction={sortDirection}
                  onClick={() => onSortChange('id')}
                />
              </th>
              <th scope="col" className="w-[22%] pb-3 pr-3">
                <SortHeaderButton
                  label="Machine MAC Address"
                  active={sortField === 'macAddress'}
                  direction={sortDirection}
                  onClick={() => onSortChange('macAddress')}
                />
              </th>
              <th scope="col" className="w-[28%] pb-3 pr-3">
                <SortHeaderButton
                  label="Barangay Allocation"
                  active={sortField === 'barangay'}
                  direction={sortDirection}
                  onClick={() => onSortChange('barangay')}
                />
              </th>
              <th scope="col" className="w-[16%] pb-3 pr-3">
                <SortHeaderButton
                  label="Status"
                  active={sortField === 'status'}
                  direction={sortDirection}
                  onClick={() => onSortChange('status')}
                />
              </th>
              <th scope="col" className="w-[18%] pb-3">
                <SortHeaderButton
                  label="Date Created"
                  active={sortField === 'createdAt'}
                  direction={sortDirection}
                  onClick={() => onSortChange('createdAt')}
                />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {machines.map((machine) => {
              const allocated = isMachineAllocated(machine)
              const barangayName = resolveTableBarangayName(machine, barangayNameById)

              return (
                <tr
                  key={machine.id}
                  onClick={() => onRowClick(machine)}
                  className="h-14 transition-colors hover:bg-[#F2F1EB]/70 cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <span
                      title={machine.id}
                      className="block truncate text-xs font-medium text-text-email"
                    >
                      {formatCompactId(machine.id)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="block truncate text-[13px] font-normal text-foreground">
                      {machine.macAddress}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`block truncate text-[13px] leading-[140%] ${
                        allocated ? 'font-medium text-foreground' : 'font-normal text-text-email'
                      }`}
                    >
                      {barangayName}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                        allocated
                          ? 'bg-[#E4F4D6] text-[#3D7826]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      {allocated ? 'Allocated' : 'Unallocated'}
                    </span>
                  </td>
                  <td className="py-2.5 text-[13px] font-normal text-foreground whitespace-nowrap">
                    {formatDate(machine.createdAt)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
