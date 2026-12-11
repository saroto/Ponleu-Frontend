'use client'

import { useState } from 'react'
import { CheckCircle2, Clock, ListRestart, Loader2, RotateCw, XCircle, type LucideIcon } from 'lucide-react'
import { EmptyState, PageHeader, Surface } from '@/components/common'
import { QueryState, TableSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { useJobs, useRetryJob } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { JOB_STATUSES, type JobStatus } from '@/types/jobs'

const STATUS_ICON: Record<JobStatus, { icon: LucideIcon; className: string }> = {
  FAILED: { icon: XCircle, className: 'text-red-600 dark:text-red-400' },
  QUEUED: { icon: Clock, className: 'text-amber-600 dark:text-amber-400' },
  RUNNING: { icon: Loader2, className: 'text-sky-600 dark:text-sky-400' },
  SUCCEEDED: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
}

export function JobsPage() {
  const { can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const [status, setStatus] = useState<JobStatus>('FAILED')
  const jobs = useJobs(status)
  const retry = useRetryJob()
  const canRetry = status === 'FAILED' && can('JOB_RETRY')
  const timeCol = status === 'SUCCEEDED' ? t.jobs.col.completed : t.jobs.col.nextRun

  return (
    <>
      <PageHeader title={t.jobs.title} description={t.jobs.desc} icon={ListRestart} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={status} onValueChange={(v) => setStatus(v as JobStatus)} className="max-w-full min-w-0">
          <TabsList className="scrollbar-none max-w-full justify-start overflow-x-auto">
            {JOB_STATUSES.map((s) => {
              const { icon: Icon, className } = STATUS_ICON[s]
              return (
                <TabsTrigger key={s} value={s} className="gap-1.5">
                  <Icon className={cn(className, s === 'RUNNING' && status === s && 'animate-spin')} aria-hidden />
                  {t.jobStatus[s]}
                </TabsTrigger>
              )
            })}
          </TabsList>
        </Tabs>
        {jobs.isFetching && !jobs.isPending && <span className="ml-auto text-sm text-muted-foreground">{t.common.updating}</span>}
      </div>

      <QueryState
        query={jobs}
        loading={<TableSkeleton rows={5} columns={6} />}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState icon={STATUS_ICON[status].icon}>{t.jobs.none(t.jobStatus[status])}</EmptyState>}
      >
        {(data) => (
          <Surface>
            <Table className="table-stack">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">#</TableHead>
                  <TableHead>{t.jobs.col.type}</TableHead>
                  <TableHead>{t.jobs.col.attempts}</TableHead>
                  <TableHead>{t.jobs.col.lastError}</TableHead>
                  <TableHead>{t.jobs.col.created}</TableHead>
                  <TableHead>{timeCol}</TableHead>
                  {canRetry && (
                    <TableHead className="pr-4">
                      <span className="sr-only">{t.jobs.retry}</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((j) => {
                  const exhausted = j.attempts >= j.maxAttempts
                  const retrying = retry.isPending && retry.variables === j.id
                  return (
                    <TableRow key={j.id}>
                      <TableCell data-label="#" className="pl-4 font-mono text-xs text-muted-foreground">
                        {j.id}
                      </TableCell>
                      <TableCell data-label={t.jobs.col.type}>
                        <span className="flex flex-col @max-[56rem]:items-end">
                          <span className="font-medium">{label(t.jobType, j.type)}</span>
                          <span className="text-xs text-muted-foreground">
                            {label(t.jobTarget, j.targetType)}
                            {j.targetId != null && <span className="font-mono"> #{j.targetId}</span>}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell data-label={t.jobs.col.attempts}>
                        <span className="inline-flex items-center gap-2 tabular-nums">
                          <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <span
                              className={cn('block h-full rounded-full', exhausted ? 'bg-red-500' : 'bg-brand')}
                              style={{ width: `${Math.min(100, (j.attempts / Math.max(1, j.maxAttempts)) * 100)}%` }}
                            />
                          </span>
                          <span className={cn('text-xs', exhausted && 'font-medium text-red-700 dark:text-red-400')}>
                            {j.attempts}/{j.maxAttempts}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell
                        data-label={t.jobs.col.lastError}
                        className="max-w-sm min-w-48 whitespace-normal"
                        title={j.lastError ?? ''}
                      >
                        {j.lastError ? (
                          <span className="line-clamp-2 font-mono text-xs break-words text-destructive">{j.lastError}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell data-label={t.jobs.col.created} className="text-xs whitespace-nowrap text-muted-foreground">
                        {dateTime(j.createdAt)}
                      </TableCell>
                      <TableCell data-label={timeCol} className="text-xs whitespace-nowrap text-muted-foreground">
                        {dateTime(status === 'SUCCEEDED' ? j.completedAt : j.nextRunAt)}
                      </TableCell>
                      {canRetry && (
                        <TableCell className="pr-4 text-right @max-[56rem]:justify-end">
                          <Button size="sm" variant="outline" disabled={retrying} onClick={() => retry.mutate(j.id)}>
                            <RotateCw className={cn(retrying && 'animate-spin')} />
                            {t.jobs.retry}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Surface>
        )}
      </QueryState>
    </>
  )
}
