'use client'

import Link from 'next/link'
import { ArrowRight, ArrowUpRight, ClipboardList, Inbox, Layers, MapPin, MapPinOff, Siren, UserX, type LucideIcon } from 'lucide-react'
import { EmptyState, ErrorState, PageHeader, PriorityBadge, StatusBadge } from '@/components/common'
import { ListSkeleton, QueryState, StaleBanner } from '@/components/states'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useI18n, useNow } from '@/i18n'
import { paths } from '@/lib/access'
import { STATUS_DOT } from '@/lib/format'
import { useReferrals, useReferralStats } from '@/lib/queries'
import { PRIORITIES, REFERRAL_STATUSES, type Priority, type ReferralStatus, type ReferralType } from '@/types/referrals'
import { isClosed } from '@/lib/workflow'
import { cn } from '@/lib/utils'

/** Solid priority colours for bars and row accents (the badge styles are tints). */
const PRIORITY_BAR: Record<Priority, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-blue-500',
  LOW: 'bg-zinc-400',
}

/**
 * Counts come from GET /referrals/stats when the backend has it; otherwise
 * useReferralStats falls back to per-status list counts (partial: no priority/type split).
 * Both respect the officer's village scope.
 */
export function DashboardPage() {
  const { me } = useAuth()
  const { t, label, area, date, dateTime, ago } = useI18n()
  const now = useNow()
  // Today in Phnom Penh (UTC+7, no daylight saving) as a LocalDate, which is what date() formats.
  const today = new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
  const stats = useReferralStats()
  const latest = useReferrals({ size: 8 })
  const s = stats.data
  // Stats failed with nothing cached: tiles show "—" instead of loading forever.
  const statsFailed = stats.isError && !s
  const isOfficer = me?.user.role === 'OFFICER'

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={<time dateTime={today}>{date(today)}</time>}
        title={t.dashboard.hello(me?.user.fullName ?? '')}
        tabTitle={t.nav.dashboard}
        description={isOfficer ? t.dashboard.officerScope(me?.villages.length ?? 0) : t.dashboard.allScope}
        actions={
          <Link
            href={paths.referrals()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-foreground transition-colors outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t.nav.referrals}
            <ArrowRight className="size-4" />
          </Link>
        }
      />

      {isOfficer && me?.villages.length === 0 && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
        >
          <MapPinOff className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{t.dashboard.noVillages}</p>
        </div>
      )}

      {statsFailed ? (
        <ErrorState className="mb-6" error={stats.error} onRetry={() => void stats.refetch()} retrying={stats.isFetching} />
      ) : (
        stats.isError &&
        s && (
          <StaleBanner error={stats.error} updatedAt={stats.dataUpdatedAt} onRetry={() => void stats.refetch()} retrying={stats.isFetching} />
        )
      )}

      {/* Headline numbers */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard icon={Inbox} label={t.dashboard.open} value={s?.open} unavailable={statsFailed} to={paths.referrals()} hero />
        <KpiCard icon={Layers} label={t.dashboard.total} value={s?.total} unavailable={statsFailed} to={paths.referrals()} />
        <KpiCard
          icon={UserX}
          label={t.dashboard.openUnassigned}
          value={s && !s.partial ? s.unassigned : undefined}
          unavailable={s?.partial || statsFailed}
          tone={!!s && !s.partial && s.unassigned > 0 ? 'warn' : undefined}
        />
        <KpiCard
          icon={Siren}
          label={t.dashboard.openUrgent}
          value={s && !s.partial ? s.byPriority.URGENT : undefined}
          unavailable={s?.partial || statsFailed}
          tone={!!s && !s.partial && s.byPriority.URGENT > 0 ? 'danger' : undefined}
        />
      </div>

      {/* Status pipeline: one stacked bar plus a clickable legend. */}
      <Card className="mb-6">
        <CardHeader className="border-b">
          <CardTitle>{t.dashboard.byStatus}</CardTitle>
        </CardHeader>
        <CardContent>
          {statsFailed ? (
            <p className="py-6 text-center text-sm text-muted-foreground">—</p>
          ) : (
            <StatusPipeline byStatus={s?.byStatus} total={s?.total ?? 0} />
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle>{t.dashboard.latest}</CardTitle>
            <CardAction>
              <Link
                href={paths.referrals()}
                className="touch-target inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {t.dashboard.viewAll}
                <ArrowUpRight className="size-3.5" />
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent className="@container px-0">
            <QueryState
              query={latest}
              loading={<ListSkeleton rows={5} className="px-4 py-1" />}
              isEmpty={(d) => d.items.length === 0}
              empty={
                <div className="px-4">
                  <EmptyState icon={ClipboardList} className="border-none bg-transparent py-8">
                    {isOfficer ? t.dashboard.noReferralsOfficer : t.dashboard.noReferrals}
                  </EmptyState>
                </div>
              }
            >
              {(data) => (
                <ul className="divide-y">
                  {data.items.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={paths.referral(r.id)}
                        className="group relative flex flex-col gap-2 py-3 pr-4 pl-5 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4"
                      >
                        {/* Priority accent on the left edge. */}
                        <span aria-hidden className={cn('absolute inset-y-2 left-0 w-1 rounded-r-full', PRIORITY_BAR[r.priority])} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-sm font-medium group-hover:underline">{label(t.referralType, r.type)}</span>
                            <span className="font-mono text-xs text-muted-foreground">{r.referralNumber}</span>
                          </div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="size-3 shrink-0" aria-hidden />
                            <span className="min-w-0 truncate">
                              {area(r.location.commune)}, {area(r.location.district)}, {area(r.location.province)}
                            </span>
                            <span aria-hidden>·</span>
                            <time dateTime={r.createdAt} title={dateTime(r.createdAt)} className="shrink-0">
                              {ago(r.createdAt, now)}
                            </time>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <PriorityBadge priority={r.priority} />
                          <StatusBadge status={r.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>{t.dashboard.breakdown}</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.isPending && !statsFailed ? (
              <ListSkeleton rows={6} />
            ) : !s || s.partial ? (
              <p className="text-sm text-muted-foreground">{statsFailed ? '—' : t.dashboard.needsStats()}</p>
            ) : s.open === 0 ? (
              <EmptyState icon={Inbox} className="border-none bg-transparent py-8">
                {t.dashboard.noOpen}
              </EmptyState>
            ) : (
              <div className="space-y-6">
                <Breakdown
                  title={t.dashboard.byPriority}
                  rows={PRIORITIES.map((p) => ({ label: t.priority[p], value: s.byPriority[p], bar: PRIORITY_BAR[p] }))}
                  total={s.open}
                />
                <Breakdown
                  title={t.dashboard.byType}
                  rows={(Object.entries(s.byType) as [ReferralType, number][])
                    .sort((a, b) => b[1] - a[1])
                    .map(([type, value]) => ({ label: label(t.referralType, type), value, bar: 'bg-brand' }))}
                  total={s.open}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function KpiCard({
  icon: Icon,
  label,
  value,
  to,
  unavailable,
  hero,
  tone,
}: {
  icon: LucideIcon
  label: string
  value: number | undefined
  /** Omit when the referral list has no filter that shows exactly these referrals. */
  to?: string
  unavailable?: boolean
  /** The headline number: filled with the brand colour. */
  hero?: boolean
  tone?: 'warn' | 'danger'
}) {
  const { t } = useI18n()
  const className = cn(
    'group relative flex flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
    to && 'hover:border-foreground/20',
    hero && 'border-transparent bg-(image:--brand-deep) text-white shadow-sm hover:border-transparent hover:brightness-110',
    tone === 'warn' && 'border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/40',
    tone === 'danger' && 'border-red-300 bg-red-50/60 dark:border-red-900 dark:bg-red-950/40',
  )
  const iconClass = cn(
    'grid size-9 place-items-center rounded-lg',
    hero
      ? 'bg-white/15 text-gold'
      : tone === 'warn'
        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300'
        : tone === 'danger'
          ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300'
          : 'bg-brand-soft text-brand',
  )
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={iconClass}>
          <Icon className="size-4.5" />
        </span>
        {to && (
          <ArrowUpRight
            className={cn(
              'size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
              !hero && 'text-muted-foreground',
            )}
          />
        )}
      </div>
      <div>
        {unavailable ? (
          <div className="text-3xl font-semibold text-muted-foreground" title={t.dashboard.needsStatsShort}>
            —
          </div>
        ) : value === undefined ? (
          <Skeleton className={cn('h-9 w-14', hero && 'bg-white/20')} />
        ) : (
          <div className="text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
        )}
        <div className={cn('mt-0.5 text-sm sm:truncate', hero ? 'text-white/75' : 'text-muted-foreground')}>
          {label}
        </div>
      </div>
    </>
  )
  return to ? (
    <Link href={to} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Labelled bars: one row per label, width relative to the total. */
function Breakdown({
  title,
  rows,
  total,
}: {
  title: string
  rows: { label: string; value: number; bar: string }[]
  total: number
}) {
  return (
    <section>
      <h3 className="mb-3 text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="space-y-3 text-sm">
        {rows.map((row) => {
          const pct = total ? Math.round((row.value / total) * 100) : 0
          return (
            <li key={row.label}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="truncate">{row.label}</span>
                <span className="shrink-0 tabular-nums">
                  {row.value}
                  <span className="ml-1.5 text-xs text-muted-foreground">{pct}%</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full', row.bar)} style={{ width: `${pct}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const OPEN_STATUSES = REFERRAL_STATUSES.filter((status) => !isClosed(status))
const CLOSED_STATUSES = REFERRAL_STATUSES.filter(isClosed)

/**
 * Where every referral is in the workflow: a stacked bar, then one tile per status, grouped into the
 * open work (5) and the closed outcomes (2). Both groups use the same columns, set by the card's own
 * width (container queries), so every tile is the same size. Empty statuses fade back.
 */
function StatusPipeline({ byStatus, total }: { byStatus?: Record<ReferralStatus, number>; total: number }) {
  const { t } = useI18n()
  return (
    <div className="@container">
      {byStatus ? (
        <div className="mt-1 mb-5 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
          {REFERRAL_STATUSES.map((status) =>
            byStatus[status] > 0 ? (
              <div
                key={status}
                className={cn('h-full', STATUS_DOT[status])}
                style={{ flexGrow: byStatus[status] }}
                title={`${t.status[status]}: ${byStatus[status]}`}
              />
            ) : null,
          )}
        </div>
      ) : (
        <Skeleton className="mt-1 mb-5 h-2.5 rounded-full" />
      )}
      <div className="space-y-4">
        <StatusGroup label={t.referrals.openGroup} statuses={OPEN_STATUSES} byStatus={byStatus} total={total} />
        <StatusGroup
          label={t.referrals.closedGroup}
          statuses={CLOSED_STATUSES}
          byStatus={byStatus}
          total={total}
        />
      </div>
    </div>
  )
}

function StatusGroup({
  label,
  statuses,
  byStatus,
  total,
}: {
  label: string
  statuses: ReferralStatus[]
  byStatus?: Record<ReferralStatus, number>
  total: number
}) {
  const { t } = useI18n()
  return (
    <section>
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">{label}</h3>
      <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @3xl:grid-cols-5">
        {statuses.map((status) => {
          const count = byStatus?.[status]
          const empty = count === 0
          return (
            <li key={status}>
              {count === undefined ? (
                <Skeleton className="h-[4.75rem] rounded-lg" />
              ) : (
                <Link
                  href={paths.referrals(`status=${status}`)}
                  className={cn(
                    'group flex h-full flex-col justify-between gap-2 rounded-lg border p-3 transition-colors outline-none hover:border-foreground/20 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50',
                    empty && 'border-dashed',
                  )}
                >
                  <span className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <span className={cn('mt-1 size-2 shrink-0 rounded-full', STATUS_DOT[status], empty && 'opacity-40')} />
                    <span className="min-w-0">{t.status[status]}</span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn('text-xl font-semibold tabular-nums', empty && 'text-muted-foreground/60')}>{count}</span>
                    {!empty && total > 0 && (
                      <span className="text-xs text-muted-foreground tabular-nums">{Math.round((count / total) * 100)}%</span>
                    )}
                  </span>
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
