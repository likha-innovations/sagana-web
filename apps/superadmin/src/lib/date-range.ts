import { formatDisplayRange } from '@sagana/shared/lib/date-range'

export const SUPERADMIN_DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All Time' },
  { value: '7d', label: 'Last 7 Days' },
  { value: 'this-month', label: 'This Month' },
  { value: 'this-year', label: 'This Year' },
]

export function resolveSuperadminDateRange(
  dateRange: string
): { start: Date; end: Date } | null {
  if (!dateRange || dateRange === 'all') return null

  const now = new Date()
  now.setHours(23, 59, 59, 999)

  if (dateRange === '7d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 7)
    start.setHours(0, 0, 0, 0)
    return { start, end: now }
  }

  if (dateRange === '30d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 30)
    start.setHours(0, 0, 0, 0)
    return { start, end: now }
  }

  if (dateRange === 'this-month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    start.setHours(0, 0, 0, 0)
    return { start, end: now }
  }

  if (dateRange === 'this-year') {
    const start = new Date(now.getFullYear(), 0, 1)
    start.setHours(0, 0, 0, 0)
    return { start, end: now }
  }

  if (dateRange.startsWith('custom:')) {
    const parts = dateRange.slice(7).split('_')
    if (parts.length === 2) {
      const start = new Date(`${parts[0]}T00:00:00`)
      const end = new Date(`${parts[1]}T23:59:59.999`)
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        return { start, end }
      }
    }
  }

  return null
}

export function isDateInSuperadminRange(
  dateStr: string | undefined | null,
  dateRange: string
): boolean {
  const range = resolveSuperadminDateRange(dateRange)
  if (!range) return true
  if (!dateStr) return false

  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return false

  return d.getTime() >= range.start.getTime() && d.getTime() <= range.end.getTime()
}

export function formatSuperadminDateRangeLabel(value?: string): string {
  if (!value || value === 'all') return 'All Time'
  if (value === '7d') return 'Last 7 Days'
  if (value === '30d') return 'Last 30 Days'
  if (value === 'this-month') return 'This Month'
  if (value === 'this-year') return 'This Year'
  if (value.startsWith('custom:')) {
    const [startStr, endStr] = value.slice(7).split('_')
    if (startStr && endStr) {
      const start = new Date(`${startStr}T00:00:00`)
      const end = new Date(`${endStr}T00:00:00`)
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        return formatDisplayRange(start, end)
      }
    }
  }
  return value
}
