'use client'

import { useRef, useState, type MouseEvent, type RefObject } from 'react'
import { ChevronRight, ListRestart, RotateCw } from 'lucide-react'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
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
  const [selectedJob, setSelectedJob] = useState<JobView | null>(null)
  const [drawer, setDrawer] = useState<{ job: JobView; open: boolean } | null>(null)
  const detailTrigger = useRef<HTMLButtonElement | null>(null)
  const { status } = filters
  const { data, isLoading, error } = useJobs(filters, page)
  const retry = useRetryJob()
  const listedJob = drawer && data?.items.find((item) => item.id === drawer.job.id)
  const canRetry = status === 'FAILED' && can('JOB_RETRY')
  const timeLabel = status === 'SUCCEEDED' ? t.jobs.col.completed : t.jobs.col.nextRun

  function filter(change: Partial<JobFilters>) {
    setFilters({ ...filters, ...change })
    setPage(0)
  }

  function viewJob(event: MouseEvent<HTMLButtonElement>, job: JobView) {
    detailTrigger.current = event.currentTarget
    setDrawer({ job, open: true })
  }

  return (
    <>
      <PageHeader title={t.jobs.title} description={t.jobs.desc} />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-4 rounded-xl border bg-card p-4">
        <Tabs value={status} onValueChange={(v) => filter({ status: v as JobStatus })}>
          <TabsList aria-label={t.oversight.status} className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
            {JOB_STATUSES.map((s) => (
              <TabsTrigger key={s} value={s} className="h-8 flex-none gap-1.5 px-2">
                <span aria-hidden="true" className={cn('size-2 rounded-full', STATUS_DOT[s])} />
                {t.jobStatus[s]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="jobs-type">{t.jobs.col.type}</Label>
            <NativeSelect id="jobs-type" className="w-full" value={filters.type ?? ''}
              onChange={(e) => filter({ type: (e.target.value || undefined) as JobFilters['type'] })}>
              <option value="">{t.oversight.allTypes}</option>
              {OVERSIGHT_JOB_TYPES.map((type) => <option key={type} value={type}>{t.jobType[type]}</option>)}
            </NativeSelect>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="jobs-sort">{t.oversight.sort}</Label>
            <NativeSelect id="jobs-sort" className="w-full" value={filters.sort}
              onChange={(e) => filter({ sort: e.target.value as JobFilters['sort'] })}>
              <option value="createdAt">{t.oversight.newestFirst}</option>
              <option value="completedAt">{t.oversight.completedFirst}</option>
            </NativeSelect>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.items.length ? (
        <EmptyState>{t.jobs.none(t.jobStatus[status])}</EmptyState>
      ) : (
        <div className="@container overflow-hidden rounded-xl border bg-card">
          <Table className="table-stack">
            <TableHeader className="bg-muted/50 [&_th]:text-xs [&_th]:text-muted-foreground">
              <TableRow className="hover:bg-transparent">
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
                  <TableCell className="ps-4 before:hidden">
                    <Button variant="ghost" aria-haspopup="dialog" aria-label={t.jobs.viewDetails(j.id)}
                      onClick={(event) => viewJob(event, j)}
                      className="-ms-1 h-auto w-full min-w-0 justify-start gap-2.5 px-1.5 py-2 text-start whitespace-normal hover:text-brand">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                        <ListRestart aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold wrap-anywhere">{label(t.jobType, j.type)}</span>
                        <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-mono">#{j.id}</span>
                          <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', STATUS_DOT[j.status])} />
                          {label(t.jobStatus, j.status)}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="text-muted-foreground" />
                    </Button>
                  </TableCell>
                  <TableCell data-label={t.jobs.col.target} className="text-muted-foreground">
                    <JobTarget job={j} />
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
                      <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => setSelectedJob(j)}>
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
      {drawer && (
        <JobDetails job={listedJob ?? drawer.job} snapshot={!listedJob} open={drawer.open} trigger={detailTrigger}
          onClose={() => setDrawer((current) => current && { ...current, open: false })}
          onClosed={() => setDrawer((current) => current?.open ? current : null)} />
      )}
      {canRetry && selectedJob && (
        <ConfirmDialog title={t.jobs.retryTitle(selectedJob.id)} confirmLabel={t.jobs.retry} destructive={false}
          pending={retry.isPending}
          onClose={() => { if (!retry.isPending) setSelectedJob(null) }}
          onConfirm={() => {
            if (!retry.isPending) retry.mutate(selectedJob.id, { onSettled: () => setSelectedJob(null) })
          }}>
          <p className="font-medium text-foreground">{label(t.jobType, selectedJob.type)}</p>
          <p>{t.jobs.retryDescription}</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function JobDetails({ job, snapshot, open, trigger, onClose, onClosed }: {
  job: JobView
  snapshot: boolean
  open: boolean
  trigger: RefObject<HTMLButtonElement | null>
  onClose: () => void
  onClosed: () => void
}) {
  const { t, label, dateTime } = useI18n()

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}
      onOpenChangeComplete={(next) => { if (!next) onClosed() }}>
      <DialogContent placement="right" className="gap-6" finalFocus={() => trigger.current?.isConnected ? trigger.current : undefined}>
        <DialogIconHeading icon={ListRestart} title={t.jobs.detailsTitle(job.id)} description={label(t.jobType, job.type)} />
        <Badge variant={job.status === 'FAILED' ? 'destructive' : 'secondary'}>
          {label(t.jobStatus, job.status)}
        </Badge>
        {snapshot && <p role="status" className="text-sm text-muted-foreground">{t.jobs.detailsSnapshot}</p>}
        <dl className="grid shrink-0 grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-muted/30 p-4">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.target}</dt>
            <dd className="mt-1 font-medium wrap-anywhere"><JobTarget job={job} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.attempts}</dt>
            <dd className="mt-1"><Attempts job={job} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.created}</dt>
            <dd className="mt-1">{dateTime(job.createdAt)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.nextRun}</dt>
            <dd className="mt-1">{dateTime(job.nextRunAt)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.completed}</dt>
            <dd className="mt-1">{dateTime(job.completedAt)}</dd>
          </div>
        </dl>
        <section aria-label={t.jobs.col.lastError} className="shrink-0 overflow-hidden rounded-xl border">
          <h3 className="border-b bg-muted/40 px-4 py-2.5 text-sm font-semibold">{t.jobs.col.lastError}</h3>
          {job.lastError ? (
            <pre className="bg-destructive/5 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere text-destructive">
              {job.lastError}
            </pre>
          ) : <p className="p-4 text-sm text-muted-foreground">{t.jobs.noError}</p>}
        </section>
        <DialogFooter className="-mx-5 mt-auto -mb-5 rounded-none px-5">
          <DialogClose render={<Button size="lg" variant="outline" />}>{t.common.done}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function JobTarget({ job }: { job: JobView }) {
  const { t, label } = useI18n()
  return (
    <span>
      {label(t.jobTarget, job.targetType)}
      {job.targetId != null && <span className="font-mono text-xs"> #{job.targetId}</span>}
    </span>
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
