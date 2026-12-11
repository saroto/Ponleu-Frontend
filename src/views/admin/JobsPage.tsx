'use client'

import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hook/auth'
import { useJobs, useRetryJob } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import type { JobFilters } from '@/service/oversight.service'
import { JOB_STATUSES, OVERSIGHT_JOB_TYPES, type JobStatus, type JobView } from '@/types/jobs'

const STATUS_DOT: Record<JobStatus, string> = {
  FAILED: 'bg-red-500',
  QUEUED: 'bg-zinc-400',
  RUNNING: 'bg-sky-500 animate-pulse',
  SUCCEEDED: 'bg-emerald-500',
}

export function JobsPage() {
  const { can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const [filters, setFilters] = useState<JobFilters>({ status: 'FAILED', sort: 'createdAt' })
  const [page, setPage] = useState(0)
  const { status } = filters
  const { data, isLoading, error } = useJobs(filters, page)
  const retry = useRetryJob()
  const canRetry = status === 'FAILED' && can('JOB_RETRY')
  const timeLabel = status === 'SUCCEEDED' ? t.jobs.col.completed : t.jobs.col.nextRun

  function filter(change: Partial<JobFilters>) {
    setFilters({ ...filters, ...change })
    setPage(0)
  }

  return (
    <>
      <PageHeader title={t.jobs.title} description={t.jobs.desc} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={status} onValueChange={(v) => filter({ status: v as JobStatus })}>
          <TabsList aria-label={t.oversight.status}>
            {JOB_STATUSES.map((s) => (
              <TabsTrigger key={s} value={s} className="gap-1.5">
                <span aria-hidden="true" className={cn('size-2 rounded-full', STATUS_DOT[s])} />
                {t.jobStatus[s]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <NativeSelect aria-label={t.jobs.col.type} value={filters.type ?? ''}
            onChange={(e) => filter({ type: (e.target.value || undefined) as JobFilters['type'] })}>
            <option value="">{t.oversight.allTypes}</option>
            {OVERSIGHT_JOB_TYPES.map((type) => <option key={type} value={type}>{t.jobType[type]}</option>)}
          </NativeSelect>
          <NativeSelect aria-label={t.oversight.sort} value={filters.sort}
            onChange={(e) => filter({ sort: e.target.value as JobFilters['sort'] })}>
            <option value="createdAt">{t.oversight.newestFirst}</option>
            <option value="completedAt">{t.oversight.completedFirst}</option>
          </NativeSelect>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.items.length ? (
        <EmptyState>{t.jobs.none(t.jobStatus[status])}</EmptyState>
      ) : (
        <div className="@container overflow-hidden rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="ps-4">{t.jobs.col.job}</TableHead>
                <TableHead>{t.jobs.col.target}</TableHead>
                <TableHead>{t.jobs.col.attempts}</TableHead>
                <TableHead>{t.jobs.col.lastError}</TableHead>
                <TableHead>{t.jobs.col.created}</TableHead>
                <TableHead>{timeLabel}</TableHead>
                {canRetry && <TableHead className="pe-4"><span className="sr-only">{t.jobs.retry}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((j) => (
                <TableRow key={j.id} className="align-top">
                  <TableCell data-label={t.jobs.col.job} className="ps-4">
                    <div className="flex items-start gap-2.5">
                      <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', STATUS_DOT[j.status])} />
                      <div className="min-w-0">
                        <div className="font-medium">{label(t.jobType, j.type)}</div>
                        <div className="font-mono text-xs text-muted-foreground">#{j.id}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell data-label={t.jobs.col.target} className="text-muted-foreground">
                    <span>
                      {label(t.jobTarget, j.targetType)}
                      {j.targetId != null && <span className="font-mono text-xs"> #{j.targetId}</span>}
                    </span>
                  </TableCell>
                  <TableCell data-label={t.jobs.col.attempts}>
                    <Attempts job={j} />
                  </TableCell>
                  <TableCell data-label={t.jobs.col.lastError} className="max-w-sm min-w-48 whitespace-normal">
                    {j.lastError ? (
                      <p className="line-clamp-2 break-words text-destructive" title={j.lastError}>{j.lastError}</p>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell data-label={t.jobs.col.created} className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {dateTime(j.createdAt)}
                  </TableCell>
                  <TableCell data-label={timeLabel} className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {dateTime(status === 'SUCCEEDED' ? j.completedAt : j.nextRunAt)}
                  </TableCell>
                  {canRetry && (
                    <TableCell className="pe-4 text-right @max-4xl:justify-end">
                      <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(j.id)}>
                        <RotateCw className={cn(retry.isPending && retry.variables === j.id && 'animate-spin')} />
                        {retry.isPending && retry.variables === j.id ? t.common.working : t.jobs.retry}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (page > 0 || data.total > data.size) && <Pagination page={page} size={data.size} total={data.total} onPage={setPage} />}
    </>
  )
}

/** "3 / 4" with a small bar; red once every attempt is used. */
function Attempts({ job }: { job: JobView }) {
  const { t } = useI18n()
  const exhausted = job.attempts >= job.maxAttempts
  const ratio = job.maxAttempts > 0 ? Math.min(1, job.attempts / job.maxAttempts) : 0
  return (
    <div className="inline-flex items-center gap-2" title={t.jobs.attemptsUsed(job.attempts, job.maxAttempts)}>
      <span className={cn('tabular-nums', exhausted && job.status === 'FAILED' && 'font-medium text-destructive')}>
        {job.attempts}<span className="text-muted-foreground"> / {job.maxAttempts}</span>
      </span>
      <span aria-hidden="true" className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <span
          className={cn('block h-full rounded-full', exhausted && job.status === 'FAILED' ? 'bg-destructive' : 'bg-primary/60')}
          style={{ width: `${ratio * 100}%` }}
        />
      </span>
    </div>
  )
}
