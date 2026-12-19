import { downloadCsv } from '@sagana/shared/lib/csv-utils'
import { formatDate } from '@sagana/shared/lib/utils'
import {
  formatAuditActionLabel,
  formatAuditDateParts,
  formatAuditEntityLabel,
  formatAuditRoleLabel,
  getAuditActorName,
  getAuditTargetInfo,
  type AuditLog,
} from '@sagana/shared/types/audit-log'
import {
  getAdminDisplayName,
  getMachineAllocatedByName,
  getMachineDisplayName,
  getMachineRegisteredByName,
  isMachineAllocated,
  type AdminAccount,
  type BarangayOption,
  type SuperadminMachine,
  type SuperadminMachineBatch,
} from '@/types/admin'
import {
  exportTablePdf,
  formatPdfDateRange,
  formatPdfFilterLabel,
  type PdfTableColumn,
} from './pdf-utils'

export interface ExportAdminsOptions {
  admins: AdminAccount[]
  barangayLabel?: string
  status?: string
  dateRange?: string
  search?: string
}

const ADMIN_PDF_COLUMNS: PdfTableColumn[] = [
  { header: 'Admin ID', width: 32 },
  { header: 'Admin Name', width: 36 },
  { header: 'Status', width: 22 },
  { header: 'Email Address', width: 46 },
  { header: 'Barangay', width: 22 },
  { header: 'Date Created', width: 20 },
]

function getTimestampSuffix(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function buildAdminExportRows(admins: AdminAccount[]): string[][] {
  return admins.map((admin) => [
    admin.id,
    getAdminDisplayName(admin),
    formatPdfFilterLabel(admin.status || 'active'),
    admin.email,
    admin.barangay?.name || 'Unassigned',
    formatDate(admin.createdAt),
  ])
}

export function exportAdminsPdf({
  admins,
  barangayLabel = 'All Barangays',
  status = 'all',
  dateRange = 'all',
  search = '',
}: ExportAdminsOptions): void {
  const activeCount = admins.filter((a) => a.status !== 'suspended').length
  const suspendedCount = admins.length - activeCount
  const searchLabel = search.trim() ? `"${search.trim()}"` : 'All Admins'

  exportTablePdf({
    title: 'Admin Accounts Report',
    headerTitle: 'Admin Accounts Directory Report',
    metadata: [
      { label: 'Barangay Filter', value: barangayLabel },
      { label: 'Date Range', value: formatPdfDateRange(dateRange) },
      { label: 'Status Filter', value: formatPdfFilterLabel(status, 'All Status') },
    ],
    summary: `Summary: ${admins.length} matching account${admins.length === 1 ? '' : 's'} (${activeCount} active/pending, ${suspendedCount} suspended) • Scope: ${searchLabel}`,
    columns: ADMIN_PDF_COLUMNS,
    rows: buildAdminExportRows(admins),
    emptyMessage: 'No admin accounts match the current filters',
  })
}

export function exportAdminsCsv({
  admins,
  barangayLabel = 'All Barangays',
  status = 'all',
  dateRange = 'all',
  search = '',
}: ExportAdminsOptions): void {
  const headers = [
    'Admin ID',
    'Admin Name',
    'Status',
    'Email Address',
    'Barangay',
    'Date Created',
    'Applied Status Filter',
    'Applied Barangay Filter',
    'Applied Date Range',
    'Applied Search',
  ]

  const rows = admins.map((admin) => [
    admin.id,
    getAdminDisplayName(admin),
    formatPdfFilterLabel(admin.status || 'active'),
    admin.email,
    admin.barangay?.name || 'Unassigned',
    formatDate(admin.createdAt),
    formatPdfFilterLabel(status, 'All Status'),
    barangayLabel,
    formatPdfDateRange(dateRange),
    search.trim() || 'None',
  ])

  downloadCsv(`admin-accounts-${getTimestampSuffix()}`, headers, rows)
}

export interface ExportBarangaysOptions {
  barangays: BarangayOption[]
  status?: string
  dateRange?: string
  search?: string
}

const BARANGAY_PDF_COLUMNS: PdfTableColumn[] = [
  { header: 'Barangay ID', width: 40 },
  { header: 'Barangay Name', width: 70 },
  { header: 'Status', width: 30 },
  { header: 'Date Created', width: 38 },
]

export function buildBarangayExportRows(barangays: BarangayOption[]): string[][] {
  return barangays.map((b) => [
    b.id,
    b.name,
    formatPdfFilterLabel(b.status ?? 'active'),
    b.createdAt ? formatDate(b.createdAt) : '—',
  ])
}

export function exportBarangaysPdf({
  barangays,
  status = 'all',
  dateRange = 'all',
  search = '',
}: ExportBarangaysOptions): void {
  const activeCount = barangays.filter((b) => (b.status ?? 'active') === 'active').length
  const inactiveCount = barangays.length - activeCount
  const searchLabel = search.trim() ? `"${search.trim()}"` : 'All Barangays'

  exportTablePdf({
    title: 'Barangays Report',
    headerTitle: 'Barangay Management Directory Report',
    metadata: [
      { label: 'Status Filter', value: formatPdfFilterLabel(status, 'All Status') },
      { label: 'Date Range', value: formatPdfDateRange(dateRange) },
      { label: 'Search Scope', value: searchLabel },
    ],
    summary: `Summary: ${barangays.length} matching barangay${barangays.length === 1 ? '' : 's'} (${activeCount} active, ${inactiveCount} inactive)`,
    columns: BARANGAY_PDF_COLUMNS,
    rows: buildBarangayExportRows(barangays),
    emptyMessage: 'No barangays match the current filters',
  })
}

export function exportBarangaysCsv({
  barangays,
  status = 'all',
  dateRange = 'all',
  search = '',
}: ExportBarangaysOptions): void {
  const headers = [
    'Barangay ID',
    'Barangay Name',
    'Status',
    'Date Created',
    'Applied Status Filter',
    'Applied Date Range',
    'Applied Search',
  ]

  const rows = barangays.map((b) => [
    b.id,
    b.name,
    formatPdfFilterLabel(b.status ?? 'active'),
    b.createdAt ? formatDate(b.createdAt) : '—',
    formatPdfFilterLabel(status, 'All Status'),
    formatPdfDateRange(dateRange),
    search.trim() || 'None',
  ])

  downloadCsv(`barangays-${getTimestampSuffix()}`, headers, rows)
}

export interface ExportMachinesOptions {
  machines: SuperadminMachine[]
  barangayLabel?: string
  status?: string
  dateRange?: string
  search?: string
  barangayNameById?: Map<string, string>
}

const MACHINE_PDF_COLUMNS: PdfTableColumn[] = [
  { header: 'Machine ID', width: 32 },
  { header: 'MAC Address', width: 38 },
  { header: 'Barangay ID', width: 26 },
  { header: 'Barangay Allocation', width: 36 },
  { header: 'Status', width: 24 },
  { header: 'Date Created', width: 22 },
]

function resolveExportBarangayLabel(
  machine: SuperadminMachine,
  barangayNameById?: Map<string, string>
): string {
  if (!isMachineAllocated(machine)) return 'Unallocated'
  const id = machine.barangayId?.trim() || ''
  return machine.barangay?.name || barangayNameById?.get(id) || id
}

export function buildMachineExportRows(
  machines: SuperadminMachine[],
  barangayNameById?: Map<string, string>
): string[][] {
  return machines.map((m) => [
    m.id,
    m.macAddress,
    m.barangayId?.trim() || '--',
    resolveExportBarangayLabel(m, barangayNameById),
    isMachineAllocated(m) ? 'Allocated' : 'Unallocated',
    formatDate(m.createdAt),
  ])
}

export function exportMachinesPdf({
  machines,
  barangayLabel = 'All Barangays',
  status = 'all',
  dateRange = 'all',
  search = '',
  barangayNameById,
}: ExportMachinesOptions): void {
  const allocatedCount = machines.filter((m) => isMachineAllocated(m)).length
  const unallocatedCount = machines.length - allocatedCount
  const searchLabel = search.trim() ? `"${search.trim()}"` : 'All Machines'

  exportTablePdf({
    title: 'Machines Report',
    headerTitle: 'Machine Management Directory Report',
    metadata: [
      { label: 'Barangay Filter', value: barangayLabel },
      { label: 'Date Range', value: formatPdfDateRange(dateRange) },
      { label: 'Status Filter', value: formatPdfFilterLabel(status, 'All Status') },
    ],
    summary: `Summary: ${machines.length} matching machine${machines.length === 1 ? '' : 's'} (${allocatedCount} allocated, ${unallocatedCount} unallocated) • Scope: ${searchLabel}`,
    columns: MACHINE_PDF_COLUMNS,
    rows: buildMachineExportRows(machines, barangayNameById),
    emptyMessage: 'No machines match the current filters',
  })
}

export function exportMachinesCsv({
  machines,
  barangayLabel = 'All Barangays',
  status = 'all',
  dateRange = 'all',
  search = '',
  barangayNameById,
}: ExportMachinesOptions): void {
  const headers = [
    'Machine ID',
    'Machine MAC Address',
    'Machine Name',
    'Barangay ID',
    'Barangay Allocation',
    'Status',
    'Date Created',
    'Applied Status Filter',
    'Applied Barangay Filter',
    'Applied Date Range',
    'Applied Search',
  ]

  const rows = machines.map((m) => [
    m.id,
    m.macAddress,
    getMachineDisplayName(m),
    m.barangayId?.trim() || '--',
    resolveExportBarangayLabel(m, barangayNameById),
    isMachineAllocated(m) ? 'Allocated' : 'Unallocated',
    formatDate(m.createdAt),
    formatPdfFilterLabel(status, 'All Status'),
    barangayLabel,
    formatPdfDateRange(dateRange),
    search.trim() || 'None',
  ])

  downloadCsv(`machines-${getTimestampSuffix()}`, headers, rows)
}

export interface ExportSingleMachineOptions {
  machine: SuperadminMachine
  batches: SuperadminMachineBatch[]
  barangayName?: string
}

const SINGLE_MACHINE_PDF_COLUMNS: PdfTableColumn[] = [
  { header: 'Batch ID', width: 50 },
  { header: 'Status', width: 42 },
  { header: 'Date Started', width: 43 },
  { header: 'Completed', width: 43 },
]

export function exportSingleMachinePdf({
  machine,
  batches,
  barangayName,
}: ExportSingleMachineOptions): void {
  const allocated = isMachineAllocated(machine)
  const allocationLabel = allocated
    ? `${barangayName || machine.barangay?.name || machine.barangayId} (${machine.barangayId})`
    : 'Not Allocated'

  const rows = batches.map((b) => [
    b.id,
    b.completionDate || b.status?.toLowerCase() === 'completed'
      ? 'Completed'
      : 'In progress',
    formatDate(b.startDate),
    b.completionDate ? formatDate(b.completionDate) : '--',
  ])

  exportTablePdf({
    title: `Machine ${machine.id} Report`,
    headerTitle: 'Machine Details & Compost Batches Report',
    metadata: [
      { label: 'Machine ID', value: `${machine.id} (${machine.macAddress})` },
      { label: 'Allocation', value: allocationLabel },
      { label: 'Registered / Allocated By', value: `${getMachineRegisteredByName(machine)} / ${getMachineAllocatedByName(machine)}` },
    ],
    summary: `Machine Name: ${getMachineDisplayName(machine)} • Status: ${allocated ? 'Allocated' : 'Not Allocated'} • Created: ${formatDate(machine.createdAt)} • Batches: ${batches.length}`,
    columns: SINGLE_MACHINE_PDF_COLUMNS,
    rows,
    emptyMessage: 'No compost batches recorded for this machine',
  })
}

export function exportSingleMachineCsv({
  machine,
  batches,
  barangayName,
}: ExportSingleMachineOptions): void {
  const allocated = isMachineAllocated(machine)
  const allocationName = allocated
    ? barangayName || machine.barangay?.name || machine.barangayId || '--'
    : 'Not Allocated'

  const headers = [
    'Machine ID',
    'Machine MAC Address',
    'Machine Name',
    'Status',
    'Barangay ID',
    'Barangay Allocation',
    'Registered By',
    'Allocated By',
    'Date Created',
    'Batch ID',
    'Batch Status',
    'Batch Start Date',
    'Batch Completion Date',
  ]

  const baseFields = [
    machine.id,
    machine.macAddress,
    getMachineDisplayName(machine),
    allocated ? 'Allocated' : 'Not Allocated',
    machine.barangayId?.trim() || '--',
    allocationName,
    getMachineRegisteredByName(machine),
    getMachineAllocatedByName(machine),
    formatDate(machine.createdAt),
  ]

  const rows =
    batches.length > 0
      ? batches.map((b) => [
          ...baseFields,
          b.id,
          b.completionDate || b.status?.toLowerCase() === 'completed'
            ? 'Completed'
            : 'In progress',
          formatDate(b.startDate),
          b.completionDate ? formatDate(b.completionDate) : '--',
        ])
      : [[...baseFields, '--', '--', '--', '--']]

  downloadCsv(`machine-${machine.id}-${getTimestampSuffix()}`, headers, rows)
}

export interface ExportAuditLogsOptions {
  logs: AuditLog[]
  barangayLabel?: string
  actorRole?: string
  entityType?: string
  action?: string
  dateRange?: string
  search?: string
}

const AUDIT_LOG_PDF_COLUMNS: PdfTableColumn[] = [
  { header: 'Timestamp', width: 32 },
  { header: 'Actor', width: 30 },
  { header: 'Barangay', width: 26 },
  { header: 'Action', width: 28 },
  { header: 'Entity', width: 24 },
  { header: 'Description', width: 38 },
]

export function buildAuditLogExportRows(logs: AuditLog[]): string[][] {
  return logs.map((log) => {
    const { date, time } = formatAuditDateParts(log.createdAt)
    const target = getAuditTargetInfo(log)
    return [
      `${date} ${time}`,
      `${getAuditActorName(log)} (${formatAuditRoleLabel(log.actorRole)})`,
      log.barangay?.name || (log.barangayId ? log.barangayId : 'Global'),
      formatAuditActionLabel(log.action),
      log.entityId ? `${target.typeLabel}: ${log.entityId}` : target.typeLabel,
      log.description,
    ]
  })
}

export function exportAuditLogsPdf({
  logs,
  barangayLabel = 'All Barangays',
  actorRole = 'all',
  entityType = 'all',
  action = 'all',
  dateRange = 'all',
  search = '',
}: ExportAuditLogsOptions): void {
  const scopeLabel = [
    actorRole !== 'all' ? formatAuditRoleLabel(actorRole) : null,
    entityType !== 'all' ? formatAuditEntityLabel(entityType) : null,
    action !== 'all' ? formatAuditActionLabel(action) : null,
    search.trim() ? `"${search.trim()}"` : null,
  ]
    .filter(Boolean)
    .join(' • ')

  exportTablePdf({
    title: 'Audit Logs Report',
    headerTitle: 'Superadmin Audit Logs Report',
    metadata: [
      { label: 'Barangay Scope', value: barangayLabel },
      { label: 'Date Range', value: formatPdfDateRange(dateRange) },
      { label: 'Role Filter', value: actorRole === 'all' ? 'All Roles' : formatAuditRoleLabel(actorRole) },
    ],
    summary: `Summary: ${logs.length} matching audit log${logs.length === 1 ? '' : 's'}${scopeLabel ? ` • Filters: ${scopeLabel}` : ''}`,
    columns: AUDIT_LOG_PDF_COLUMNS,
    rows: buildAuditLogExportRows(logs),
    emptyMessage: 'No audit logs match the current filters',
  })
}

export function exportAuditLogsCsv({
  logs,
  barangayLabel = 'All Barangays',
  actorRole = 'all',
  entityType = 'all',
  action = 'all',
  dateRange = 'all',
  search = '',
}: ExportAuditLogsOptions): void {
  const headers = [
    'Log ID',
    'Timestamp',
    'Actor',
    'Actor Role',
    'Actor ID',
    'Barangay',
    'Action',
    'Entity Type',
    'Entity ID',
    'Description',
    'Details',
    'Applied Barangay Filter',
    'Applied Role Filter',
    'Applied Entity Filter',
    'Applied Action Filter',
    'Applied Date Range',
    'Applied Search',
  ]

  const rows = logs.map((log) => {
    const { date, time } = formatAuditDateParts(log.createdAt)
    return [
      log.id,
      `${date} ${time}`,
      getAuditActorName(log),
      formatAuditRoleLabel(log.actorRole),
      log.actorId ?? '--',
      log.barangay?.name || (log.barangayId ? log.barangayId : 'Global'),
      formatAuditActionLabel(log.action),
      formatAuditEntityLabel(log.entityType),
      log.entityId ?? '--',
      log.description,
      log.details ? JSON.stringify(log.details) : '--',
      barangayLabel,
      actorRole === 'all' ? 'All Roles' : formatAuditRoleLabel(actorRole),
      entityType === 'all' ? 'All Entities' : formatAuditEntityLabel(entityType),
      action === 'all' ? 'All Actions' : formatAuditActionLabel(action),
      formatPdfDateRange(dateRange),
      search.trim() || 'None',
    ]
  })

  downloadCsv(`superadmin-audit-logs-${getTimestampSuffix()}`, headers, rows)
}
