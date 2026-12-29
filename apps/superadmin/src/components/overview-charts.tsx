import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  Building2,
  Cpu,
  History,
  ShieldCheck,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Skeleton } from '@sagana/ui'
import {
  formatAuditActionLabel,
  formatAuditDateParts,
  getAuditActionBadgeClasses,
  getAuditActorName,
  type AuditLog,
} from '@sagana/shared/types/audit-log'
import {
  formatExactKg,
  type BarangayDeploymentPoint,
  type DonutSegment,
  type EmissionsTrendPoint,
  type OverviewKpiSummary,
} from '@/lib/overview-metrics'

interface KpiItem {
  label: string
  value: string
  unit?: string
  subtitle: string
  icon: LucideIcon
}

export function OverviewKpiRow({
  summary,
  isLoading,
}: {
  summary: OverviewKpiSummary
  isLoading: boolean
}) {
  const items: KpiItem[] = [
    {
      label: 'Barangays',
      value: summary.totalBarangays.toLocaleString('en-US'),
      subtitle: `${summary.activeBarangays} active`,
      icon: Building2,
    },
    {
      label: 'Admin Accounts',
      value: summary.activeAdmins.toLocaleString('en-US'),
      subtitle:
        summary.pendingAdmins > 0
          ? `${summary.pendingAdmins} pending activation`
          : `${summary.totalAdmins} total accounts`,
      icon: ShieldCheck,
    },
    {
      label: 'Machines',
      value: summary.totalMachines.toLocaleString('en-US'),
      subtitle: `${summary.onlineMachines} online · ${summary.allocatedMachines} allocated`,
      icon: Cpu,
    },
    {
      label: 'Avoided Emissions',
      value: formatExactKg(summary.avoidedCo2eKg, 2),
      unit: 'kg CO₂e',
      subtitle: `${summary.totalBatches} batches · ${formatExactKg(summary.totalFeedstockKg, 1)} kg`,
      icon: Wind,
    },
  ]

  return (
    <section
      aria-label="Superadmin overview metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-5 w-full"
    >
      {isLoading
        ? items.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-[20px] bg-white p-5 shadow-card"
            >
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-24 rounded" />
                <Skeleton className="h-7 w-16 rounded" />
                <Skeleton className="h-3 w-28 rounded" />
              </div>
              <Skeleton className="h-11 w-11 rounded-xl" />
            </div>
          ))
        : items.map((item) => {
            const Icon = item.icon
            return (
              <article
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-[20px] bg-white p-5 shadow-card"
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="text-xs font-medium leading-[1.4] text-foreground">
                    {item.label}
                  </p>
                  <p className="flex flex-wrap items-baseline gap-1.5 text-foreground">
                    <span className="text-2xl sm:text-[29px] font-bold leading-none tabular-nums">
                      {item.value}
                    </span>
                    {item.unit ? (
                      <span className="text-xs font-semibold leading-none text-text-email">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] font-medium leading-[1.3] text-text-email">
                    {item.subtitle}
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                  <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </div>
              </article>
            )
          })}
    </section>
  )
}

type TrendMetric = 'co2e' | 'feedstock'

interface TrendTooltipPayloadItem {
  payload?: EmissionsTrendPoint
}

function EmissionsTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly TrendTooltipPayloadItem[]
}) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined
  if (!point) return null

  return (
    <div className="rounded-2xl border border-border bg-white px-3.5 py-2.5 shadow-lg text-xs">
      <p className="font-bold text-foreground mb-1.5">{point.label}</p>
      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Avoided CO₂e</span>
          <span className="font-semibold text-brand-700 tabular-nums">
            {formatExactKg(point.avoidedCo2eKg, 2)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Diverted Feedstock</span>
          <span className="font-semibold text-foreground tabular-nums">
            {formatExactKg(point.feedstockKg, 1)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Avoided CH₄</span>
          <span className="font-medium text-foreground tabular-nums">
            {formatExactKg(point.avoidedCh4Kg, 3)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-1 mt-1">
          <span className="text-text-email">Batches Started</span>
          <span className="font-semibold text-foreground tabular-nums">
            {point.batchCount}
          </span>
        </div>
      </div>
    </div>
  )
}

export function EmissionsTrendChart({
  data,
  totalAvoidedCo2eKg,
  totalFeedstockKg,
  isLoading,
}: {
  data: EmissionsTrendPoint[]
  totalAvoidedCo2eKg: number
  totalFeedstockKg: number
  isLoading: boolean
}) {
  const [metric, setMetric] = useState<TrendMetric>('co2e')

  const dataKey = metric === 'co2e' ? 'avoidedCo2eKg' : 'feedstockKg'
  const strokeColor = metric === 'co2e' ? '#718619' : '#518251'
  const gradientId = metric === 'co2e' ? 'saganaCo2eFill' : 'saganaFeedstockFill'

  return (
    <article className="flex flex-col gap-5 rounded-[20px] bg-white p-5 sm:p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-bold leading-none text-foreground">
            {metric === 'co2e' ? 'Avoided Emissions' : 'Diverted Feedstock'}
          </h2>
          <p className="text-xs font-medium leading-[1.4] text-text-email">
            {metric === 'co2e'
              ? `${formatExactKg(totalAvoidedCo2eKg, 2)} kg CO₂e avoided across pilot sites`
              : `${formatExactKg(totalFeedstockKg, 1)} kg processed across batches`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Select emissions trend metric"
          className="inline-flex items-center rounded-xl bg-[#F7F6F1] p-1"
        >
          <button
            type="button"
            onClick={() => setMetric('co2e')}
            aria-pressed={metric === 'co2e'}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              metric === 'co2e'
                ? 'bg-white text-brand-700 shadow-xs'
                : 'text-text-email hover:text-foreground'
            }`}
          >
            CO₂e
          </button>
          <button
            type="button"
            onClick={() => setMetric('feedstock')}
            aria-pressed={metric === 'feedstock'}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              metric === 'feedstock'
                ? 'bg-white text-brand-700 shadow-xs'
                : 'text-text-email hover:text-foreground'
            }`}
          >
            Feedstock
          </button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[220px] w-full rounded-2xl" />
      ) : data.length === 0 ? (
        <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#FAF9F5] px-4 text-center">
          <p className="text-sm font-semibold text-foreground">
            No compost activity in this period
          </p>
          <p className="mt-1 text-xs text-text-email">
            Emissions and feedstock metrics will appear once batches start running.
          </p>
        </div>
      ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0EFE9" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#7C7D74', fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#7C7D74', fontWeight: 500 }}
                width={44}
              />
              <Tooltip content={<EmissionsTooltip />} />
              <Area
                type="monotone"
                dataKey={dataKey}
                stroke={strokeColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 5, fill: strokeColor, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  )
}

interface BarangayTooltipPayloadItem {
  payload?: BarangayDeploymentPoint
}

function BarangayTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly BarangayTooltipPayloadItem[]
}) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined
  if (!point) return null

  return (
    <div className="rounded-2xl border border-border bg-white px-3.5 py-2.5 shadow-lg text-xs">
      <p className="font-bold text-foreground mb-1.5">{point.fullName}</p>
      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Allocated Machines</span>
          <span className="font-semibold text-foreground tabular-nums">
            {point.machines}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Assigned Users</span>
          <span className="font-semibold text-foreground tabular-nums">
            {point.users}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-email">Compost Batches</span>
          <span className="font-semibold text-brand-700 tabular-nums">
            {point.batches}
          </span>
        </div>
      </div>
    </div>
  )
}

export function BarangayDeploymentChart({
  data,
  isLoading,
}: {
  data: BarangayDeploymentPoint[]
  isLoading: boolean
}) {
  const topData = data.slice(0, 6)

  return (
    <article className="flex flex-col gap-5 rounded-[20px] bg-white p-5 sm:p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-bold leading-none text-foreground">
            Barangay Activity
          </h2>
          <p className="text-xs font-medium leading-[1.4] text-text-email">
            Machines and compost batches across top barangays
          </p>
        </div>

        <Link
          to="/superadmin/barangays"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <Skeleton className="h-[220px] w-full rounded-2xl" />
      ) : topData.length === 0 ? (
        <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#FAF9F5] px-4 text-center">
          <p className="text-sm font-semibold text-foreground">
            No barangay deployments yet
          </p>
          <p className="mt-1 text-xs text-text-email">
            Create a barangay and allocate machines to visualize distribution.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="h-[188px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topData}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0EFE9" />
                <XAxis
                  dataKey="shortName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#7C7D74', fontWeight: 500 }}
                  dy={6}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#7C7D74', fontWeight: 500 }}
                  width={36}
                />
                <Tooltip cursor={{ fill: '#F7F6F1' }} content={<BarangayTooltip />} />
                <Bar
                  dataKey="machines"
                  name="Machines"
                  fill="#718619"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="batches"
                  name="Batches"
                  fill="#518251"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-[#718619]" />
              Machines
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-[#518251]" />
              Batches
            </span>
          </div>
        </div>
      )}
    </article>
  )
}

export function OverviewDonutCard({
  title,
  subtitle,
  centerValue,
  centerLabel,
  unitLabel,
  segments,
  href,
  linkLabel = 'Manage',
  isLoading,
}: {
  title: string
  subtitle: string
  centerValue: number
  centerLabel: string
  unitLabel: string
  segments: DonutSegment[]
  href: string
  linkLabel?: string
  isLoading: boolean
}) {
  const [hasAnimated, setHasAnimated] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setHasAnimated(true), 2000)
    return () => clearTimeout(timer)
  }, [])

  const hasData = segments.some((s) => s.value > 0)

  return (
    <article className="flex h-full flex-col gap-4 rounded-[20px] bg-white p-5 sm:p-6 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-bold leading-none text-foreground">{title}</h2>
          <p className="text-xs font-medium leading-[1.4] text-text-email">{subtitle}</p>
        </div>
        <Link
          to={href}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span>{linkLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-4">
          <Skeleton className="h-[172px] w-[172px] rounded-full" />
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 items-center justify-center py-1">
            <div className="relative h-[176px] w-[176px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                  <Pie
                    data={[{ value: 1 }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={84}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    <Cell fill="#F3F3F1" />
                  </Pie>
                  {hasData ? (
                    <Pie
                      data={segments}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={84}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={0}
                      stroke="none"
                      isAnimationActive={!hasAnimated}
                      animationBegin={100}
                      animationDuration={900}
                      animationEasing="ease-in-out"
                    >
                      {segments.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                  ) : null}
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[28px] font-bold leading-none text-foreground tabular-nums">
                  {centerValue}
                </span>
                <span className="mt-1 text-xs font-medium leading-none text-text-email">
                  {centerLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3 pt-1">
            {segments.map((segment) => (
              <div key={segment.name} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="text-xs font-medium leading-[1.3] text-foreground">
                    {segment.name}
                  </span>
                </div>
                <span className="text-[14px] font-bold leading-none text-foreground tabular-nums">
                  {segment.value} {unitLabel}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </article>
  )
}

export function RecentActivityList({
  logs,
  isLoading,
  isError,
}: {
  logs: AuditLog[]
  isLoading: boolean
  isError: boolean
}) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2.5 py-1">
        {[1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3"
          >
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-52 rounded" />
              <Skeleton className="h-3 w-32 rounded" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#FAF9F5] p-8 text-center">
        <History className="h-6 w-6 text-text-email mb-1.5" aria-hidden="true" />
        <p className="text-xs font-medium text-text-email">
          Unable to load recent activity right now.
        </p>
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#FAF9F5] p-8 text-center">
        <History className="h-6 w-6 text-text-email mb-1.5" aria-hidden="true" />
        <p className="text-xs font-medium text-text-email">
          No audit events recorded yet.
        </p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col divide-y divide-border/70">
      {logs.slice(0, 5).map((log) => {
        const { date, time } = formatAuditDateParts(log.createdAt)
        return (
          <li
            key={log.id}
            className="flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-1"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {log.description || formatAuditActionLabel(log.action)}
              </p>
              <p className="truncate text-[11px] text-text-email">
                {getAuditActorName(log)} · {date}, {time}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${getAuditActionBadgeClasses(
                log.action
              )}`}
            >
              {formatAuditActionLabel(log.action)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
