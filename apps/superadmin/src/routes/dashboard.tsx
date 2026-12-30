import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import { DATE_RANGE_OPTIONS } from '@sagana/shared/lib/date-range'
import { paginateList } from '@sagana/shared/lib/utils'
import { CustomDropdown, ExportDropdown, Pagination } from '@sagana/ui'
import {
  AdminDetailModal,
  BarangayDetailModal,
} from '@/components/directory-detail-modals'
import {
  AdminsTable,
  BarangaysTable,
  type AdminSortField,
  type BarangaySortField,
  type SortDirection,
} from '@/components/directory-tables'
import {
  BarangayDeploymentChart,
  EmissionsTrendChart,
  OverviewDonutCard,
  OverviewKpiRow,
  RecentActivityList,
} from '@/components/overview-charts'
import {
  useAdmins,
  useBarangays,
  useBatches,
  useMachines,
  useMethaneSummary,
  useSuperadminAuditLogs,
} from '@/hooks/use-superadmin'
import { clampPage, sortAdmins, sortBarangays } from '@/lib/directory-filters'
import {
  exportOverviewCsvReport,
  exportOverviewPdfReport,
} from '@/lib/export-overview-report'
import {
  buildAdminStatusSegments,
  buildBarangayDeploymentSeries,
  buildEmissionsTrendSeries,
  buildMachineFleetSegments,
  computeOverviewKpis,
} from '@/lib/overview-metrics'

type OverviewPreviewTab = 'admins' | 'barangays' | 'activity'

const PAGE_SIZE = 5

export function DashboardPage() {
  const [dateRange, setDateRange] = useState('all')
  const [activeTab, setActiveTab] = useState<OverviewPreviewTab>('admins')
  const [adminPage, setAdminPage] = useState(1)
  const [barangayPage, setBarangayPage] = useState(1)
  const [adminSort, setAdminSort] = useState<{
    field: AdminSortField
    dir: SortDirection
  }>({ field: 'createdAt', dir: 'desc' })
  const [barangaySort, setBarangaySort] = useState<{
    field: BarangaySortField
    dir: SortDirection
  }>({ field: 'name', dir: 'asc' })

  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null)
  const [selectedBarangayId, setSelectedBarangayId] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)

  const {
    data: admins = [],
    isLoading: isAdminsLoading,
    isError: isAdminsError,
    refetch: refetchAdmins,
  } = useAdmins()
  const {
    data: barangays = [],
    isLoading: isBarangaysLoading,
    isError: isBarangaysError,
    refetch: refetchBarangays,
  } = useBarangays()
  const { data: machines = [], isLoading: isMachinesLoading } = useMachines()
  const { data: batches = [], isLoading: isBatchesLoading } = useBatches()
  const { data: methaneData, isLoading: isMethaneLoading } = useMethaneSummary(dateRange)
  const {
    data: auditLogsRes,
    isLoading: isAuditLoading,
    isError: isAuditError,
  } = useSuperadminAuditLogs({ page: 1, pageSize: 5 })

  const selectedAdmin = useMemo(
    () => (selectedAdminId ? admins.find((a) => a.id === selectedAdminId) ?? null : null),
    [admins, selectedAdminId]
  )
  const selectedBarangay = useMemo(
    () =>
      selectedBarangayId
        ? barangays.find((b) => b.id === selectedBarangayId) ?? null
        : null,
    [barangays, selectedBarangayId]
  )

  const activeAdmins = useMemo(
    () => admins.filter((a) => a.status !== 'suspended'),
    [admins]
  )

  const overviewKpis = useMemo(
    () =>
      computeOverviewKpis({
        barangays,
        admins,
        machines,
        batches,
        methaneData,
        dateRange,
      }),
    [barangays, admins, machines, batches, methaneData, dateRange]
  )

  const trendSeries = useMemo(
    () =>
      buildEmissionsTrendSeries({
        methaneBatches: methaneData?.batches,
        batches,
        dateRange,
      }),
    [methaneData?.batches, batches, dateRange]
  )

  const barangayDeploymentSeries = useMemo(
    () =>
      buildBarangayDeploymentSeries({
        barangays,
        machines,
        batches,
        methaneBatches: methaneData?.batches,
        dateRange,
        limit: 6,
      }),
    [barangays, machines, batches, methaneData?.batches, dateRange]
  )

  const allBarangayDeploymentSeries = useMemo(
    () =>
      buildBarangayDeploymentSeries({
        barangays,
        machines,
        batches,
        methaneBatches: methaneData?.batches,
        dateRange,
        limit: Math.max(barangays.length, 100),
      }),
    [barangays, machines, batches, methaneData?.batches, dateRange]
  )

  const machineFleetSegments = useMemo(
    () => buildMachineFleetSegments(machines, dateRange),
    [machines, dateRange]
  )

  const adminStatusSegments = useMemo(
    () => buildAdminStatusSegments(admins, dateRange),
    [admins, dateRange]
  )

  const sortedAdmins = useMemo(
    () => sortAdmins(activeAdmins, adminSort.field, adminSort.dir),
    [activeAdmins, adminSort]
  )
  const effectiveAdminPage = clampPage(adminPage, sortedAdmins.length, PAGE_SIZE)
  const paginatedAdmins = useMemo(
    () => paginateList(sortedAdmins, effectiveAdminPage, PAGE_SIZE),
    [sortedAdmins, effectiveAdminPage]
  )

  const sortedBarangays = useMemo(
    () => sortBarangays(barangays, barangaySort.field, barangaySort.dir),
    [barangays, barangaySort]
  )
  const effectiveBarangayPage = clampPage(
    barangayPage,
    sortedBarangays.length,
    PAGE_SIZE
  )
  const paginatedBarangays = useMemo(
    () => paginateList(sortedBarangays, effectiveBarangayPage, PAGE_SIZE),
    [sortedBarangays, effectiveBarangayPage]
  )

  const isOverviewLoading =
    isAdminsLoading ||
    isBarangaysLoading ||
    isMachinesLoading ||
    isBatchesLoading ||
    isMethaneLoading

  const handleExportPdf = async () => {
    setIsExporting(true)
    try {
      exportOverviewPdfReport({
        kpis: overviewKpis,
        barangayDeployment: allBarangayDeploymentSeries,
        emissionsTrend: trendSeries,
        machineSegments: machineFleetSegments,
        adminSegments: adminStatusSegments,
        dateRange,
      })
      toast.success('Overview report opened in new tab')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to export overview report'
      )
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportSheets = async () => {
    setIsExporting(true)
    try {
      exportOverviewCsvReport({
        kpis: overviewKpis,
        barangayDeployment: allBarangayDeploymentSeries,
        emissionsTrend: trendSeries,
        machineSegments: machineFleetSegments,
        adminSegments: adminStatusSegments,
        dateRange,
      })
      toast.success('Overview report exported as Spreadsheet (CSV)')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to export overview report'
      )
    } finally {
      setIsExporting(false)
    }
  }

  const viewAllHref =
    activeTab === 'admins'
      ? '/superadmin/admins'
      : activeTab === 'barangays'
        ? '/superadmin/barangays'
        : '/superadmin/audit-logs'

  const viewAllLabel =
    activeTab === 'admins'
      ? 'View all admins'
      : activeTab === 'barangays'
        ? 'View all barangays'
        : 'View all logs'

  return (
    <div className="flex flex-col gap-6 w-full">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center justify-between text-2xl sm:text-[29px] font-semibold leading-[140%] text-foreground">
          <span>Superadmin Overview</span>
          <span className="sm:hidden">
            <ExportDropdown
              variant="dashboard"
              isExporting={isExporting}
              onExportPdf={handleExportPdf}
              onExportSheets={handleExportSheets}
            />
          </span>
        </h1>

        <div className="flex items-center gap-3">
          <CustomDropdown
            id="overview-date-select"
            value={dateRange}
            onChange={setDateRange}
            options={DATE_RANGE_OPTIONS}
            leftIcon={<CalendarDays className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />}
            ariaLabel="Filter overview by date range"
            enableCustomDateRange
            align="right"
            className="flex-1 sm:flex-none sm:w-auto sm:min-w-36"
            triggerClassName="h-9.25 rounded-[14px] bg-page px-4 text-xs font-bold leading-[1.4] hover:bg-[#FAF9F5]"
          />

          <div className="hidden sm:block">
            <ExportDropdown
              variant="dashboard"
              isExporting={isExporting}
              onExportPdf={handleExportPdf}
              onExportSheets={handleExportSheets}
            />
          </div>
        </div>
      </header>

      <OverviewKpiRow summary={overviewKpis} isLoading={isOverviewLoading} />

      <section
        aria-label="Emissions and barangay activity charts"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5 w-full"
      >
        <EmissionsTrendChart
          data={trendSeries}
          totalAvoidedCo2eKg={overviewKpis.avoidedCo2eKg}
          totalFeedstockKg={overviewKpis.totalFeedstockKg}
          isLoading={isBatchesLoading || isMethaneLoading}
        />
        <BarangayDeploymentChart
          data={barangayDeploymentSeries}
          isLoading={isBarangaysLoading || isMachinesLoading}
        />
      </section>

      <section
        aria-label="Machine fleet and admin account distributions"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5 w-full"
      >
        <OverviewDonutCard
          title="Machine Fleet Health"
          subtitle={`${overviewKpis.allocatedMachines} of ${overviewKpis.totalMachines} allocated to barangays`}
          centerValue={overviewKpis.totalMachines}
          centerLabel="machines"
          unitLabel="units"
          segments={machineFleetSegments}
          href="/superadmin/machines"
          linkLabel="View fleet"
          isLoading={isMachinesLoading}
        />
        <OverviewDonutCard
          title="Admin Account Status"
          subtitle={`${overviewKpis.totalAdmins} non-archived admin accounts`}
          centerValue={overviewKpis.totalAdmins}
          centerLabel="admins"
          unitLabel="admins"
          segments={adminStatusSegments}
          href="/superadmin/admins"
          linkLabel="Manage"
          isLoading={isAdminsLoading}
        />
      </section>

      <section
        aria-label="Directory and activity preview"
        className="flex flex-col gap-4 rounded-[20px] bg-white p-5 sm:p-6 shadow-card w-full overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Overview preview sections"
            className="inline-flex flex-wrap items-center rounded-xl bg-[#F7F6F1] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admins'}
              onClick={() => setActiveTab('admins')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'admins'
                  ? 'bg-white text-brand-700 shadow-xs'
                  : 'text-text-email hover:text-foreground'
              }`}
            >
              Admin Accounts ({activeAdmins.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'barangays'}
              onClick={() => setActiveTab('barangays')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'barangays'
                  ? 'bg-white text-brand-700 shadow-xs'
                  : 'text-text-email hover:text-foreground'
              }`}
            >
              Barangays ({barangays.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'activity'}
              onClick={() => setActiveTab('activity')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'activity'
                  ? 'bg-white text-brand-700 shadow-xs'
                  : 'text-text-email hover:text-foreground'
              }`}
            >
              Recent Activity
            </button>
          </div>

          <Link
            to={viewAllHref}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>{viewAllLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {activeTab === 'admins' ? (
          <>
            <AdminsTable
              admins={paginatedAdmins.data}
              isLoading={isAdminsLoading}
              isError={isAdminsError}
              hasActiveFilters={false}
              sortField={adminSort.field}
              sortDirection={adminSort.dir}
              onSortChange={(field) => {
                setAdminSort((prev) => ({
                  field,
                  dir:
                    prev.field === field
                      ? prev.dir === 'asc'
                        ? 'desc'
                        : 'asc'
                      : field === 'createdAt'
                        ? 'desc'
                        : 'asc',
                }))
                setAdminPage(1)
              }}
              onRetry={() => void refetchAdmins()}
              onClearFilters={() => {}}
              onRowClick={(admin) => setSelectedAdminId(admin.id)}
            />
            <Pagination
              currentPage={paginatedAdmins.page}
              totalPages={paginatedAdmins.totalPages}
              totalItems={paginatedAdmins.total}
              currentCount={paginatedAdmins.data.length}
              pageSize={PAGE_SIZE}
              ariaLabel="Overview admins pagination"
              onPageChange={setAdminPage}
            />
          </>
        ) : activeTab === 'barangays' ? (
          <>
            <BarangaysTable
              barangays={paginatedBarangays.data}
              isLoading={isBarangaysLoading}
              isError={isBarangaysError}
              hasActiveFilters={false}
              sortField={barangaySort.field}
              sortDirection={barangaySort.dir}
              onSortChange={(field) => {
                setBarangaySort((prev) => ({
                  field,
                  dir:
                    prev.field === field
                      ? prev.dir === 'asc'
                        ? 'desc'
                        : 'asc'
                      : field === 'createdAt'
                        ? 'desc'
                        : 'asc',
                }))
                setBarangayPage(1)
              }}
              onRetry={() => void refetchBarangays()}
              onClearFilters={() => {}}
              onRowClick={(barangay) => setSelectedBarangayId(barangay.id)}
            />
            <Pagination
              currentPage={paginatedBarangays.page}
              totalPages={paginatedBarangays.totalPages}
              totalItems={paginatedBarangays.total}
              currentCount={paginatedBarangays.data.length}
              pageSize={PAGE_SIZE}
              ariaLabel="Overview barangays pagination"
              onPageChange={setBarangayPage}
            />
          </>
        ) : (
          <RecentActivityList
            logs={auditLogsRes?.data ?? []}
            isLoading={isAuditLoading}
            isError={isAuditError}
          />
        )}
      </section>

      <AdminDetailModal
        isOpen={Boolean(selectedAdmin)}
        admin={selectedAdmin}
        barangayName={
          selectedAdmin?.barangay?.name ||
          barangays.find((b) => b.id === selectedAdmin?.barangayId)?.name
        }
        onClose={() => setSelectedAdminId(null)}
      />

      <BarangayDetailModal
        isOpen={Boolean(selectedBarangay)}
        barangay={selectedBarangay}
        admins={admins}
        onClose={() => setSelectedBarangayId(null)}
      />
    </div>
  )
}
