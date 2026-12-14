import { downloadCsv } from '@sagana/shared/lib/csv-utils'
import { formatDate } from '@sagana/shared/lib/utils'
import { getAdminDisplayName, type AdminAccount, type BarangayOption } from '@/types/admin'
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
