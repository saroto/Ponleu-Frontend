'use client'

import Link from 'next/link'
import { EmptyState, ErrorState, PageHeader, PriorityBadge, StatusBadge } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth'
import { areaName, formatDateTime, humanize, PRIORITY_STYLE } from '@/lib/format'
import { useReferrals, useReferralStats } from '@/lib/queries'
import { PRIORITIES, REFERRAL_STATUSES, type ReferralType } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Counts come from GET /referrals/stats when the backend has it; otherwise
 * useReferralStats falls back to per-status list counts (partial: no priority/type split).
 * Both respect the officer's village scope.
 */
export function DashboardPage() {
  const { me } = useAuth()
  const stats = useReferralStats()
  const latest = useReferrals({ size: 8 })
  const s = stats.data
  const isOfficer = me?.user.role === 'OFFICER'

  return (
    <>
      <PageHeader
        title={`Hello, ${me?.user.fullName ?? ''}`}
        description={
          isOfficer
            ? `Referrals in your ${me?.villages.length ?? 0} assigned village(s).`
            : 'Referrals across every province.'
        }
      />

      {isOfficer && me?.villages.length === 0 && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          You have no villages assigned yet, so you won&apos;t see any referrals. Ask an admin to assign you.
        </div>
      )}

      {stats.error && (
        <div className="mb-6">
          <ErrorState error={stats.error} />
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Open" value={s?.open} to="/referrals" emphasis />
        <StatCard label="Total" value={s?.total} to="/referrals" />
        <StatCard
          label="Open, unassigned"
          value={s && !s.partial ? s.unassigned : undefined}
          unavailable={s?.partial}
          warn={!!s && !s.partial && s.unassigned > 0}
        />
        <StatCard
          label="Open, urgent"
          value={s && !s.partial ? s.byPriority.URGENT : undefined}
          unavailable={s?.partial}
          warn={!!s && !s.partial && s.byPriority.URGENT > 0}
        />
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {REFERRAL_STATUSES.map((status) => (
          <StatCard key={status} label={humanize(status)} value={s?.byStatus[status]} to={`/referrals?status=${status}`} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Latest referrals</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {latest.isLoading && <Skeleton className="h-24" />}
            {latest.data?.items.length === 0 && <EmptyState>No referrals yet. Trigger a data source sync.</EmptyState>}
            {latest.data?.items.map((r) => (
              <Link
                key={r.id}
                href={`/referrals/${r.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-muted/50"
              >
                <div>
                  <div className="font-medium">
                    {r.referralNumber} · {humanize(r.type)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {areaName(r.location.commune)}, {areaName(r.location.district)}, {areaName(r.location.province)} ·{' '}
                    {formatDateTime(r.createdAt)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <PriorityBadge priority={r.priority} />
                  <StatusBadge status={r.status} />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Open by priority and type</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.isLoading ? (
              <Skeleton className="h-40" />
            ) : !s || s.partial ? (
              <p className="text-sm text-muted-foreground">
                Needs <code className="text-xs">GET /referrals/stats</code>, which the backend doesn&apos;t have yet.
              </p>
            ) : (
              <div className="space-y-5">
                <Breakdown
                  rows={PRIORITIES.map((p) => ({ label: humanize(p), value: s.byPriority[p], bar: PRIORITY_STYLE[p] }))}
                  total={s.open}
                />
                <Breakdown
                  rows={(Object.entries(s.byType) as [ReferralType, number][])
                    .sort((a, b) => b[1] - a[1])
                    .map(([t, value]) => ({ label: humanize(t), value, bar: 'bg-primary/15' }))}
                  total={s.open}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function StatCard({
  label,
  value,
  to,
  unavailable,
  emphasis,
  warn,
}: {
  label: string
  value: number | undefined
  /** Omit when the referral list has no filter that shows exactly these referrals. */
  to?: string
  unavailable?: boolean
  emphasis?: boolean
  warn?: boolean
}) {
  const className = cn(
    'rounded-lg border bg-background p-3',
    to && 'transition-colors hover:bg-muted/50',
    warn && 'border-amber-300 dark:border-amber-800',
  )
  const body = (
    <>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      {unavailable ? (
        <div className="text-2xl font-semibold text-muted-foreground" title="Needs GET /referrals/stats">
          —
        </div>
      ) : value === undefined ? (
        <Skeleton className="mt-1 h-7 w-10" />
      ) : (
        <div className={cn('font-semibold tabular-nums', emphasis ? 'text-3xl' : 'text-2xl')}>{value}</div>
      )}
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

/** Horizontal bars: one row per label, width relative to the total. */
function Breakdown({ rows, total }: { rows: { label: string; value: number; bar: string }[]; total: number }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="relative overflow-hidden rounded-md">
          <div
            className={cn('absolute inset-y-0 left-0', row.bar)}
            style={{ width: `${total ? (row.value / total) * 100 : 0}%` }}
          />
          <div className="relative flex justify-between px-2 py-1">
            <span>{row.label}</span>
            <span className="tabular-nums">{row.value}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
