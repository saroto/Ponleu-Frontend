'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useOversightDashboard } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { cn } from '@/lib/utils'
import { DashboardPage } from '@/views/referrals/DashboardPage'

export function DashboardContent() {
  const { can } = useAuth()
  return can('DASHBOARD_VIEW') ? <OversightDashboard /> : <DashboardPage />
}

function OversightDashboard() {
  const { t, locale } = useI18n()
  const { can } = useAuth()
  const { data, error } = useOversightDashboard()
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return (
    <>
      <PageHeader title={t.nav.dashboard} description={t.oversight.dashboardDescription} />
      {error ? <ErrorState error={error} /> : !data ? <Skeleton className="h-96" /> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label={t.oversight.returnees} value={number.format(data.returneesReceived)} />
            <Metric label={t.oversight.households} value={number.format(data.householdsReceived)} />
            <Metric label={t.oversight.noTicket} value={number.format(data.returneesWithoutTicket)} />
            <Metric label={t.oversight.visits} value={number.format(data.visitsCompleted)} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Breakdown title={t.oversight.ticketsByStatus} counts={data.ticketsByStatus} labels={t.oversight.ticketStatus}
              link={can('TASK_VIEW_ALL') ? { href: paths.tasks(), text: t.tasks.all } : undefined} />
            <Breakdown title={t.oversight.waiting} counts={data.waitingForAdmin} labels={t.oversight.waitingReasons}
              link={can('TASK_VIEW_ALL') ? { href: paths.tasks('queue=unassigned'), text: t.tasks.queue } : undefined} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label={t.oversight.daysToVisit} value={data.averageDaysFromReturnToVisit == null ? '—' : number.format(data.averageDaysFromReturnToVisit)} />
            <Metric label={t.oversight.sent} value={number.format(data.sentToMinistries)} />
            <Metric label={t.oversight.failed} value={number.format(data.failedToSend)} href={can('JOB_VIEW') ? paths.submissions() : undefined} />
          </div>
        </div>
      )}
    </>
  )
}

function Metric({ label, value, href }: { label: string; value: string; href?: string }) {
  return (
    <Card className={cn('relative', href && 'transition-colors hover:bg-brand-soft/40 hover:ring-brand/40 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50')}>
      <CardContent className="space-y-2">
        <p className={cn('text-sm text-muted-foreground', href && 'pe-10')}>
          {href ? (
            // The link covers the whole card; the arrow sits in the corner as its visual cue.
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']">
              {label}
            </Link>
          ) : label}
        </p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      </CardContent>
      {href && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 end-4 grid size-8 place-items-center rounded-full border bg-background text-muted-foreground transition-colors group-hover/card:border-brand/40 group-hover/card:text-brand"
        >
          <ArrowUpRight className="size-4" />
        </span>
      )}
    </Card>
  )
}

function Breakdown({ title, counts, labels, link }: {
  title: string
  counts: Record<string, number>
  labels: Record<string, string>
  link?: { href: string; text: string }
}) {
  const { t, label, locale } = useI18n()
  const format = new Intl.NumberFormat(locale)
  const rows = Object.entries(counts)
  const max = Math.max(1, ...rows.map(([, count]) => count))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {link && <Link href={link.href} className="inline-flex items-center gap-1 text-sm text-brand hover:underline">{link.text}<ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>}
      </CardHeader>
      <CardContent>
        {!rows.length ? <EmptyState>{t.oversight.noCounts}</EmptyState> : (
          <dl className="space-y-3">
            {rows.map(([key, count]) => (
              <div key={key} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
                <dt>{label(labels, key)}</dt>
                <dd className="font-medium tabular-nums">{format.format(count)}</dd>
                <div aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand/75" style={{ width: (count * 100 / max) + '%' }} />
                </div>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  )
}
