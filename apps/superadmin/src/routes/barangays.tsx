import { useMemo, useState, type ClipboardEvent } from 'react'
import { Building2, Calendar, CheckCircle2, Plus, Search, X, XCircle } from 'lucide-react'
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
import { CreateBarangayModal } from '@/components/create-modals'
import { BarangayDetailModal } from '@/components/directory-detail-modals'
import {
  BarangaysTable,
  type BarangaySortField,
  type SortDirection,
} from '@/components/directory-tables'
import { useAdmins, useBarangays } from '@/hooks/use-superadmin'
import { SUPERADMIN_DATE_RANGE_OPTIONS } from '@/lib/date-range'
import {
  computeBarangaySummaryCounts,
  filterBarangays,
  sortBarangays,
} from '@/lib/directory-filters'
import { exportBarangaysCsv, exportBarangaysPdf } from '@/lib/export-reports'
import { sanitizeNoEmoji } from '@/lib/input-validation'
import type { BarangayOption } from '@/types/admin'

const BARANGAY_STATUS_OPTIONS: DropdownOption[] = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const PAGE_SIZE = 10

export function BarangaysPage() {
  const {
    data: barangays = [],
    isLoading,
    isError,
    refetch,
  } = useBarangays()
  const { data: admins = [] } = useAdmins()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<BarangaySortField>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  const [selectedBarangay, setSelectedBarangay] =
    useState<BarangayOption | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [exportError, setExportError] = useState<{
    format: 'pdf' | 'csv'
    message: string
  } | null>(null)

  const criteria = useMemo(
    () => ({ search, status: statusFilter, dateRange }),
    [search, statusFilter, dateRange]
  )

  const summaryCounts = useMemo(
    () => computeBarangaySummaryCounts(barangays, criteria),
    [barangays, criteria]
  )

  const filteredBarangays = useMemo(() => {
    const filtered = filterBarangays(barangays, criteria)
    return sortBarangays(filtered, sortField, sortDirection)
  }, [barangays, criteria, sortField, sortDirection])

  const paginated = useMemo(
    () => paginateList(filteredBarangays, page, PAGE_SIZE),
    [filteredBarangays, page]
  )

  const hasActiveFilters =
    Boolean(search.trim()) || statusFilter !== 'all' || dateRange !== 'all'

  const summaryCards: StatCardItem[] = [
    { label: 'Total Barangays', value: summaryCounts.total, icon: Building2 },
    { label: 'Active', value: summaryCounts.active, icon: CheckCircle2 },
    { label: 'Inactive', value: summaryCounts.inactive, icon: XCircle },
  ]

  const handleClearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setDateRange('all')
    setPage(1)
  }

  const handleSortChange = (field: BarangaySortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection(field === 'createdAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const runExport = (format: 'pdf' | 'csv') => {
    setExportError(null)
    if (filteredBarangays.length === 0) {
      toast.info('No barangays match the current filters to export.')
      return
    }
    try {
      if (format === 'pdf') {
        exportBarangaysPdf({
          barangays: filteredBarangays,
          status: statusFilter,
          dateRange,
          search,
        })
        toast.success('Barangays PDF opened in new tab')
      } else {
        exportBarangaysCsv({
          barangays: filteredBarangays,
          status: statusFilter,
          dateRange,
          search,
        })
        toast.success('Barangays exported as Spreadsheet (CSV)')
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to export barangay records.'
      setExportError({ format, message: msg })
      toast.error(msg)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      <PageHeader
        title="Barangays"
        action={
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="flex h-10 sm:h-11 shrink-0 items-center gap-2 rounded-[14px] bg-primary px-4 sm:px-5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#627515] active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create Barangay</span>
          </button>
        }
      />

      <StatsGrid
        cards={summaryCards}
        ariaLabel="Barangay summary"
        isLoading={isLoading}
      />

      <section
        aria-label="Barangays Directory"
        className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 sm:px-5 pt-4.5 pb-2.5 shadow-card w-full overflow-hidden"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between w-full">
          <div className="relative flex-1 lg:max-w-125">
            <label htmlFor="barangays-directory-search" className="sr-only">
              Search by Barangay ID or Barangay Name
            </label>
            <input
              id="barangays-directory-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(sanitizeNoEmoji(e.target.value))
                setPage(1)
              }}
              onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                e.preventDefault()
                setSearch(sanitizeNoEmoji(e.clipboardData.getData('text')))
                setPage(1)
              }}
              placeholder="Search Barangay ID or Barangay Name..."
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
              id="barangays-status-select"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val)
                setPage(1)
              }}
              options={BARANGAY_STATUS_OPTIONS}
              ariaLabel="Filter by barangay status"
              className="flex-1 min-w-28 sm:w-36 sm:flex-none"
            />

            <CustomDropdown
              id="barangays-date-select"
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
          <BarangaysTable
            barangays={paginated.data}
            isLoading={isLoading}
            isError={isError}
            hasActiveFilters={hasActiveFilters}
            sortField={sortField}
            sortDirection={sortDirection}
            onSortChange={handleSortChange}
            onRetry={() => void refetch()}
            onClearFilters={handleClearFilters}
            onRowClick={setSelectedBarangay}
          />
        </div>

        <Pagination
          currentPage={paginated.page}
          totalPages={paginated.totalPages}
          totalItems={paginated.total}
          currentCount={paginated.data.length}
          pageSize={PAGE_SIZE}
          ariaLabel="Barangays table pagination"
          onPageChange={setPage}
        />
      </section>

      <BarangayDetailModal
        isOpen={Boolean(selectedBarangay)}
        barangay={selectedBarangay}
        admins={admins}
        onClose={() => setSelectedBarangay(null)}
      />

      <CreateBarangayModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </div>
  )
}
