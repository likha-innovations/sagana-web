import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Calendar, CheckCircle2, Cpu, Plus, Search, Unplug, X } from 'lucide-react'
import { toast } from 'sonner'
import { paginateList } from '@sagana/shared/lib/utils'
import {
  CustomDropdown,
  ExportDropdown,
  PageHeader,
  Pagination,
  StatsGrid,
  type DropdownOption,
  type StatCardItem,
} from '@sagana/ui'
import { superadminApi } from '@/api/superadmin.api'
import { RegisterMachineModal } from '@/components/create-modals'
import { MachineDetailModal } from '@/components/directory-detail-modals'
import {
  MachinesTable,
  type MachineSortField,
  type SortDirection,
} from '@/components/directory-tables'
import { superadminKeys, useBarangays, useMachines } from '@/hooks/use-superadmin'
import { SUPERADMIN_DATE_RANGE_OPTIONS } from '@/lib/date-range'
import {
  clampPage,
  computeMachineSummaryCounts,
  filterMachines,
  sortMachines,
} from '@/lib/directory-filters'
import { exportMachinesCsv, exportMachinesPdf } from '@/lib/export-reports'
import { sanitizeNoEmoji } from '@/lib/input-validation'

const MACHINE_STATUS_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Status' },
  { value: 'allocated', label: 'Allocated' },
  { value: 'unallocated', label: 'Unallocated' },
]

const PAGE_SIZE = 10

export function MachinesPage() {
  const queryClient = useQueryClient()
  const {
    data: machines = [],
    isLoading: isMachinesLoading,
    isError: isMachinesError,
    refetch: refetchMachines,
  } = useMachines()
  const { data: barangays = [], isLoading: isBarangaysLoading } = useBarangays()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [barangayFilter, setBarangayFilter] = useState('all')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<MachineSortField>('createdAt')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null)
  const [isRegisterOpen, setIsRegisterOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<{
    format: 'pdf' | 'csv'
    message: string
  } | null>(null)

  const selectedMachine = useMemo(
    () =>
      selectedMachineId
        ? machines.find((m) => m.id === selectedMachineId) ?? null
        : null,
    [machines, selectedMachineId]
  )

  const barangayNameById = useMemo(
    () => new Map(barangays.map((b) => [b.id, b.name] as const)),
    [barangays]
  )

  const barangayFilterOptions = useMemo<DropdownOption[]>(() => {
    const items = new Map<string, string>()
    for (const b of barangays) {
      items.set(b.id, b.name)
    }
    for (const m of machines) {
      if (m.barangayId && !items.has(m.barangayId)) {
        items.set(m.barangayId, m.barangay?.name || m.barangayId)
      }
    }
    const sorted = Array.from(items.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    return [{ value: 'all', label: 'All Barangays' }, ...sorted]
  }, [barangays, machines])

  const criteria = useMemo(
    () => ({
      search,
      status: statusFilter,
      barangayId: barangayFilter,
      dateRange,
    }),
    [search, statusFilter, barangayFilter, dateRange]
  )

  const summaryCounts = useMemo(
    () => computeMachineSummaryCounts(machines, criteria, barangayNameById),
    [machines, criteria, barangayNameById]
  )

  const filteredMachines = useMemo(() => {
    const filtered = filterMachines(machines, criteria, barangayNameById)
    return sortMachines(filtered, sortField, sortDirection, barangayNameById)
  }, [machines, criteria, sortField, sortDirection, barangayNameById])

  const effectivePage = clampPage(page, filteredMachines.length, PAGE_SIZE)

  const paginated = useMemo(
    () => paginateList(filteredMachines, effectivePage, PAGE_SIZE),
    [filteredMachines, effectivePage]
  )

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    barangayFilter !== 'all' ||
    dateRange !== 'all'

  const summaryCards: StatCardItem[] = [
    { label: 'Total Machines', value: summaryCounts.total, icon: Cpu },
    { label: 'Allocated', value: summaryCounts.allocated, icon: CheckCircle2 },
    { label: 'Unallocated', value: summaryCounts.unallocated, icon: Unplug },
  ]

  const activeBarangays = useMemo(
    () => barangays.filter((b) => (b.status ?? 'active') === 'active'),
    [barangays]
  )

  const handleClearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setBarangayFilter('all')
    setDateRange('all')
    setPage(1)
  }

  const handleSortChange = (field: MachineSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection(field === 'createdAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const runExport = async (format: 'pdf' | 'csv') => {
    setExportError(null)
    setIsExporting(true)
    try {
      const [freshMachines, freshBarangays] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: superadminKeys.machines,
          queryFn: superadminApi.listMachines,
          staleTime: 0,
        }),
        queryClient.fetchQuery({
          queryKey: superadminKeys.barangays,
          queryFn: superadminApi.listBarangays,
          staleTime: 0,
        }),
      ])

      const freshBarangayMap = new Map(
        freshBarangays.map((b) => [b.id, b.name] as const)
      )
      const freshFiltered = sortMachines(
        filterMachines(freshMachines, criteria, freshBarangayMap),
        sortField,
        sortDirection,
        freshBarangayMap
      )
      if (freshFiltered.length === 0) {
        toast.info('No machines match the current filters to export.')
        return
      }

      const barangayLabel =
        barangayFilter === 'all'
          ? 'All Barangays'
          : freshBarangayMap.get(barangayFilter) || barangayFilter

      if (format === 'pdf') {
        exportMachinesPdf({
          machines: freshFiltered,
          barangayLabel,
          status: statusFilter,
          dateRange,
          search,
          barangayNameById: freshBarangayMap,
        })
        toast.success('Machines exported as PDF')
      } else {
        exportMachinesCsv({
          machines: freshFiltered,
          barangayLabel,
          status: statusFilter,
          dateRange,
          search,
          barangayNameById: freshBarangayMap,
        })
        toast.success('Machines exported as Spreadsheet (CSV)')
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to export machine records.'
      setExportError({ format, message: msg })
      toast.error(msg)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      <PageHeader
        title="Machines"
        action={
          <button
            type="button"
            onClick={() => setIsRegisterOpen(true)}
            className="flex h-10 sm:h-11 shrink-0 items-center gap-2 rounded-[14px] bg-primary px-4 sm:px-5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#627515] active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Register and Allocate Machine</span>
          </button>
        }
      />

      <StatsGrid
        cards={summaryCards}
        ariaLabel="Machines summary"
        isLoading={isMachinesLoading}
      />

      <section
        aria-label="Machines Directory"
        className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden"
      >
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between w-full">
          <div className="relative flex-1 2xl:max-w-105">
            <label htmlFor="machines-directory-search" className="sr-only">
              Search by Machine ID, MAC Address, Barangay ID, or Barangay Name
            </label>
            <input
              id="machines-directory-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(sanitizeNoEmoji(e.target.value))
                setPage(1)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setPage(1)
                  void refetchMachines()
                }
              }}
              placeholder="Search Machine ID, MAC, or Barangay..."
              className="h-11 sm:h-13 w-full rounded-[14px] border border-border bg-white px-4 pr-11 text-xs leading-[140%] text-foreground placeholder:text-text-secondary outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/30"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-text-email hover:bg-black/5 hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Search
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-text-email"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <CustomDropdown
              id="machines-status-select"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val)
                setPage(1)
              }}
              options={MACHINE_STATUS_OPTIONS}
              ariaLabel="Filter by allocation status"
              className="flex-1 min-w-28 sm:w-36 sm:flex-none"
            />

            <CustomDropdown
              id="machines-barangay-select"
              value={barangayFilter}
              onChange={(val) => {
                setBarangayFilter(val)
                setPage(1)
              }}
              options={barangayFilterOptions}
              ariaLabel="Filter by barangay"
              className="flex-1 min-w-34 sm:w-42 sm:flex-none"
            />

            <CustomDropdown
              id="machines-date-select"
              value={dateRange}
              onChange={(val) => {
                setDateRange(val)
                setPage(1)
              }}
              options={SUPERADMIN_DATE_RANGE_OPTIONS}
              rightIcon={<Calendar className="h-4 w-4 text-text-email" />}
              ariaLabel="Filter by date created"
              enableCustomDateRange
              align="right"
              className="flex-1 min-w-32 sm:w-40 sm:flex-none"
            />

            <ExportDropdown
              isExporting={isExporting}
              onExportPdf={() => runExport('pdf')}
              onExportSheets={() => runExport('csv')}
            />
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F8C1C4] bg-[#FFEAEB] px-4 py-2.5 text-xs text-[#D92D20]"
          >
            <span>Export failed: {exportError.message}</span>
            <button
              type="button"
              onClick={() => runExport(exportError.format)}
              className="rounded-lg bg-white px-3 py-1 font-semibold text-[#D92D20] border border-[#F8C1C4] hover:bg-white/80 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mt-2">
          <MachinesTable
            machines={paginated.data}
            barangayNameById={barangayNameById}
            isLoading={isMachinesLoading}
            isError={isMachinesError}
            hasActiveFilters={hasActiveFilters}
            sortField={sortField}
            sortDirection={sortDirection}
            onSortChange={handleSortChange}
            onRetry={() => void refetchMachines()}
            onClearFilters={handleClearFilters}
            onRowClick={(machine) => setSelectedMachineId(machine.id)}
          />
        </div>

        <Pagination
          currentPage={paginated.page}
          totalPages={paginated.totalPages}
          totalItems={paginated.total}
          currentCount={paginated.data.length}
          pageSize={PAGE_SIZE}
          ariaLabel="Machines table pagination"
          onPageChange={setPage}
        />
      </section>

      <RegisterMachineModal
        isOpen={isRegisterOpen}
        barangays={activeBarangays}
        isLoadingBarangays={isBarangaysLoading}
        onClose={() => setIsRegisterOpen(false)}
      />

      <MachineDetailModal
        isOpen={Boolean(selectedMachine)}
        machine={selectedMachine}
        barangayName={
          selectedMachine?.barangayId
            ? selectedMachine.barangay?.name ||
              barangayNameById.get(selectedMachine.barangayId) ||
              selectedMachine.barangayId
            : undefined
        }
        onClose={() => setSelectedMachineId(null)}
      />
    </div>
  )
}
