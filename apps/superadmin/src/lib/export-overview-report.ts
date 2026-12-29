import { downloadCsv } from '@sagana/shared/lib/csv-utils'
import { formatSuperadminDateRangeLabel } from './date-range'
import {
  formatExactKg,
  type BarangayDeploymentPoint,
  type DonutSegment,
  type EmissionsTrendPoint,
  type OverviewKpiSummary,
} from './overview-metrics'
import {
  addReportFooters,
  addReportHeader,
  autoTable,
  createBasePdfDoc,
  getLastAutoTableFinalY,
  openPdfInNewTab,
  PDF_MARGIN,
  SAGANA_BRAND,
} from './pdf-utils'

export interface ExportOverviewReportOptions {
  kpis: OverviewKpiSummary
  barangayDeployment: BarangayDeploymentPoint[]
  emissionsTrend: EmissionsTrendPoint[]
  machineSegments: DonutSegment[]
  adminSegments: DonutSegment[]
  dateRange?: string
}

function getTimestampSuffix(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function buildOverviewKpiRows(kpis: OverviewKpiSummary): string[][] {
  return [
    [
      'Barangays',
      String(kpis.totalBarangays),
      `${kpis.activeBarangays} active barangays`,
    ],
    [
      'Admin Accounts',
      String(kpis.activeAdmins),
      `${kpis.pendingAdmins} pending activation, ${kpis.suspendedAdmins} suspended`,
    ],
    [
      'Deployed Machines',
      String(kpis.totalMachines),
      `${kpis.onlineMachines} online, ${kpis.offlineMachines} offline, ${kpis.allocatedMachines} allocated`,
    ],
    [
      'Compost Batches',
      String(kpis.totalBatches),
      `${kpis.activeBatches} active, ${kpis.completedBatches} completed`,
    ],
    [
      'Avoided Emissions (CO2e)',
      `${formatExactKg(kpis.avoidedCo2eKg, 2)} kg`,
      `${formatExactKg(kpis.avoidedCh4Kg, 3)} kg CH4 avoided · ${formatExactKg(kpis.totalFeedstockKg, 1)} kg feedstock diverted`,
    ],
  ]
}

export function buildOverviewShareRows(
  segments: ReadonlyArray<DonutSegment>,
  totalLabel: string
): { rows: string[][]; total: number } {
  const total = segments.reduce((sum, item) => sum + item.value, 0)
  const rows = segments.map((item) => {
    const share = total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0.0%'
    return [item.name, String(item.value), share]
  })
  rows.push([totalLabel, String(total), total > 0 ? '100.0%' : '0.0%'])
  return { rows, total }
}

export function buildOverviewCsvRows({
  kpis,
  barangayDeployment,
  emissionsTrend,
  machineSegments,
  adminSegments,
  dateRange = 'all',
}: ExportOverviewReportOptions): { headers: string[]; rows: string[][] } {
  const periodLabel = formatSuperadminDateRangeLabel(dateRange)
  const headers = [
    'Section',
    'Reporting Period',
    'Item / Entity',
    'Primary Value',
    'Secondary Metric',
    'Details',
  ]

  const kpiRows = buildOverviewKpiRows(kpis).map(([metric, value, details]) => [
    'Executive KPI',
    periodLabel,
    metric,
    value,
    '',
    details,
  ])

  const barangayRows = barangayDeployment.map((b) => [
    'Barangay Deployment',
    periodLabel,
    b.fullName,
    `${b.machines} machines`,
    `${b.users} users`,
    `${b.batches} batches (${b.status})`,
  ])

  const machineRows = machineSegments.map((s) => [
    'Machine Fleet Health',
    periodLabel,
    s.name,
    String(s.value),
    '',
    `${kpis.allocatedMachines} of ${kpis.totalMachines} machines allocated`,
  ])

  const adminRows = adminSegments.map((s) => [
    'Admin Account Status',
    periodLabel,
    s.name,
    String(s.value),
    '',
    `${kpis.totalAdmins} non-archived admin accounts`,
  ])

  const trendRows = emissionsTrend.map((t) => [
    'Emissions & Feedstock Trend',
    periodLabel,
    t.label,
    `${formatExactKg(t.avoidedCo2eKg, 2)} kg CO2e`,
    `${formatExactKg(t.feedstockKg, 1)} kg feedstock`,
    `${t.batchCount} batches · ${formatExactKg(t.avoidedCh4Kg, 3)} kg CH4 avoided`,
  ])

  return {
    headers,
    rows: [...kpiRows, ...barangayRows, ...machineRows, ...adminRows, ...trendRows],
  }
}

export function exportOverviewPdfReport({
  kpis,
  barangayDeployment,
  emissionsTrend,
  machineSegments,
  adminSegments,
  dateRange = 'all',
}: ExportOverviewReportOptions): void {
  const periodLabel = formatSuperadminDateRangeLabel(dateRange)
  const kpiRows = buildOverviewKpiRows(kpis)
  const { rows: machineRows } = buildOverviewShareRows(
    machineSegments,
    'Total Fleet Machines'
  )
  const { rows: adminRows } = buildOverviewShareRows(
    adminSegments,
    'Total Admin Accounts'
  )

  const hasAnyData =
    kpis.totalBarangays > 0 ||
    kpis.totalAdmins > 0 ||
    kpis.totalMachines > 0 ||
    kpis.totalBatches > 0

  const doc = createBasePdfDoc('Superadmin Executive Overview Report')

  let currentY = addReportHeader(doc, {
    title: 'Superadmin Overview Report',
    subtitle: 'SOLID WASTE MANAGEMENT & COMPOST MONITORING SYSTEM',
    metadata: [
      { label: 'Reporting Period', value: periodLabel },
      { label: 'Scope', value: 'All Barangays' },
      { label: 'Report Status', value: hasAnyData ? 'Live Snapshot' : 'No Data Found' },
    ],
  })

  const commonTableStyles = {
    headStyles: {
      fillColor: SAGANA_BRAND.primary,
      textColor: SAGANA_BRAND.white,
      fontStyle: 'bold' as const,
      fontSize: 8,
      cellPadding: 2.8,
    },
    bodyStyles: {
      textColor: SAGANA_BRAND.textDark,
      fontSize: 8,
      cellPadding: 2.4,
    },
    alternateRowStyles: {
      fillColor: SAGANA_BRAND.altRow,
    },
    tableLineColor: SAGANA_BRAND.border,
    tableLineWidth: 0.1,
    margin: { left: PDF_MARGIN, right: PDF_MARGIN, top: 16, bottom: 18 },
  }

  const ensureSpace = (neededHeight: number) => {
    const pageHeight = doc.internal.pageSize.getHeight()
    if (currentY + neededHeight > pageHeight - 20) {
      doc.addPage()
      currentY = 20
    }
  }

  const drawSectionHeading = (title: string) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...SAGANA_BRAND.primaryDark)
    doc.text(title, PDF_MARGIN, currentY)
    currentY += 2.5
  }

  drawSectionHeading('1. KEY PERFORMANCE INDICATORS (KPIs)')
  autoTable(doc, {
    ...commonTableStyles,
    startY: currentY,
    head: [['Metric', 'Current Value', 'Breakdown & Context']],
    body: kpiRows,
    theme: 'striped',
  })
  currentY = getLastAutoTableFinalY(doc) + 8

  ensureSpace(48)
  drawSectionHeading('2. BARANGAY DEPLOYMENT OVERVIEW')
  const barangayTableRows =
    barangayDeployment.length === 0
      ? [['No barangay deployments recorded for this period', '', '', '', '']]
      : barangayDeployment.map((b) => [
          b.fullName,
          b.status.charAt(0).toUpperCase() + b.status.slice(1),
          String(b.machines),
          String(b.users),
          String(b.batches),
        ])
  autoTable(doc, {
    ...commonTableStyles,
    startY: currentY,
    head: [['Barangay', 'Status', 'Machines', 'Users', 'Batches']],
    body: barangayTableRows,
    theme: 'striped',
    showHead: 'everyPage',
  })
  currentY = getLastAutoTableFinalY(doc) + 8

  ensureSpace(45)
  drawSectionHeading('3. MACHINE FLEET HEALTH')
  autoTable(doc, {
    ...commonTableStyles,
    startY: currentY,
    head: [['Machine Status', 'Unit Count', 'Share of Fleet']],
    body: machineRows,
    theme: 'striped',
    didParseCell: (cellData) => {
      if (cellData.row.index === machineRows.length - 1) {
        cellData.cell.styles.fontStyle = 'bold'
        cellData.cell.styles.fillColor = [241, 245, 249]
      }
    },
  })
  currentY = getLastAutoTableFinalY(doc) + 8

  ensureSpace(48)
  drawSectionHeading('4. ADMIN ACCOUNT STATUS')
  autoTable(doc, {
    ...commonTableStyles,
    startY: currentY,
    head: [['Account Status', 'Account Count', 'Share of Total']],
    body: adminRows,
    theme: 'striped',
    didParseCell: (cellData) => {
      if (cellData.row.index === adminRows.length - 1) {
        cellData.cell.styles.fontStyle = 'bold'
        cellData.cell.styles.fillColor = [241, 245, 249]
      }
    },
  })
  currentY = getLastAutoTableFinalY(doc) + 8

  ensureSpace(48)
  drawSectionHeading('5. AVOIDED EMISSIONS & FEEDSTOCK TREND')
  const trendTableRows =
    emissionsTrend.length === 0
      ? [['No batch emissions recorded for this period', '', '', '', '']]
      : emissionsTrend.map((point) => [
          point.label,
          String(point.batchCount),
          `${formatExactKg(point.feedstockKg, 1)} kg`,
          `${formatExactKg(point.avoidedCh4Kg, 3)} kg`,
          `${formatExactKg(point.avoidedCo2eKg, 2)} kg`,
        ])
  autoTable(doc, {
    ...commonTableStyles,
    startY: currentY,
    head: [['Period', 'Batches Started', 'Feedstock (kg)', 'Avoided CH4', 'Avoided CO2e']],
    body: trendTableRows,
    theme: 'striped',
    showHead: 'everyPage',
  })

  addReportFooters(doc, 'Superadmin Overview Report')
  openPdfInNewTab(doc, 'SAGANA - Superadmin Overview Report')
}

export function exportOverviewCsvReport(options: ExportOverviewReportOptions): void {
  const { headers, rows } = buildOverviewCsvRows(options)
  downloadCsv(`superadmin-overview-report-${getTimestampSuffix()}`, headers, rows)
}
