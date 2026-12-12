'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ErrorState, PageHeader } from '@/components/common'
import { TaskStatusBadge } from '@/components/tasks/TaskPageUI'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useMyStats } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import { canOpenRoute, paths } from '@/lib/access'
import { SUBMISSION_MINISTRIES } from '@/types/oversight'
import { TASK_STATUSES } from '@/types/tasks'

export function MyStatsPage() {
  const { t, label, locale } = useI18n()
  const { can } = useAuth()
  const { data, error, isPending } = useMyStats()
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const format = (value: number | null) => value == null ? '—' : number.format(value)
  const outcomes = data ? Object.entries(data.outcomes) : []
  const outcomeLabels = { ...t.visit.closeOutcomes, VISITED: t.visit.progress.visited }

  return (
    <>
      <PageHeader title={t.nav.myStats} actions={canOpenRoute(can, 'myTasks') && (
        <Link href={paths.myTasks()} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
          {t.nav.myTasks} <ArrowRight aria-hidden="true" />
        </Link>
      )} />
      {error ? <ErrorState error={error} /> : isPending || !data ? <Skeleton className="h-80" /> : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {([
              [t.visit.openTasks, data.openTasks],
              [t.myStats.completedWeek, data.completedThisWeek],
              [t.myStats.completedMonth, data.completedThisMonth],
              [t.myStats.completedTotal, data.completedTotal],
            ] as const).map(([title, value]) => (
              <Card key={title}>
                <CardContent className="space-y-1">
                  <dt className="text-sm text-muted-foreground">{title}</dt>
                  <dd className="text-2xl font-semibold text-brand tabular-nums">{format(value)}</dd>
                </CardContent>
              </Card>
            ))}
          </dl>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="border-b"><CardTitle><h2>{t.oversight.ticketsByStatus}</h2></CardTitle></CardHeader>
              <CardContent>
                <dl className="divide-y">
                  {TASK_STATUSES.map((status) => (
                    <div key={status} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <dt><TaskStatusBadge status={status} /></dt>
                      <dd className="font-semibold tabular-nums">{format(data.tasksByStatus[status] ?? 0)}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b"><CardTitle><h2>{t.myStats.outcomes}</h2></CardTitle></CardHeader>
              <CardContent>
                {outcomes.length ? (
                  <dl className="divide-y">
                    {outcomes.map(([outcome, count]) => (
                      <div key={outcome} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <dt>{label(outcomeLabels, outcome)}</dt><dd className="font-semibold tabular-nums">{format(count)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="text-muted-foreground">{t.myStats.noOutcomes}</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b"><CardTitle><h2>{t.myStats.timing}</h2></CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-3">
                  <div><dt className="text-muted-foreground">{t.myStats.averageDays}</dt><dd className="mt-1 font-semibold">{format(data.averageDaysToComplete)}</dd></div>
                  <div><dt className="text-muted-foreground">{t.myStats.oldestOpenDays}</dt><dd className="mt-1 font-semibold">{format(data.oldestOpenTaskDays)}</dd></div>
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b"><CardTitle><h2>{t.oversight.sent}</h2></CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-3">
                  {SUBMISSION_MINISTRIES.map((ministry) => (
                    <div key={ministry}><dt className="text-muted-foreground">{ministry}</dt><dd className="mt-1 font-semibold">{format(data.sentToMinistries[ministry] ?? 0)}</dd></div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
