'use client'

import { useState } from 'react'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hook/auth'
import { useJobs, useRetryJob } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import type { JobFilters } from '@/service/oversight.service'
import { JOB_STATUSES, OVERSIGHT_JOB_TYPES, type JobStatus } from '@/types/jobs'

export function JobsPage() {
  const { can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const [filters, setFilters] = useState<JobFilters>({ status: 'FAILED', sort: 'createdAt' })
  const [page, setPage] = useState(0)
  const { status } = filters
  const { data, isLoading, error } = useJobs(filters, page)
  const retry = useRetryJob()

  function filter(change: Partial<JobFilters>) {
    setFilters({ ...filters, ...change })
    setPage(0)
  }

  return (
    <>
      <PageHeader title={t.jobs.title} description={t.jobs.desc} />

      <Tabs value={status} onValueChange={(v) => filter({ status: v as JobStatus })} className="mb-3">
        <TabsList aria-label={t.oversight.status}>
          {JOB_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t.jobStatus[s]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="mb-4 flex flex-wrap gap-2">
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

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.items.length ? (
        <EmptyState>{t.jobs.none(t.jobStatus[status])}</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t.jobs.col.type}</TableHead>
                <TableHead>{t.jobs.col.target}</TableHead>
                <TableHead>{t.jobs.col.attempts}</TableHead>
                <TableHead>{t.jobs.col.lastError}</TableHead>
                <TableHead>{t.jobs.col.created}</TableHead>
                <TableHead>{status === 'SUCCEEDED' ? t.jobs.col.completed : t.jobs.col.nextRun}</TableHead>
                {status === 'FAILED' && can('JOB_RETRY') && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((j) => (
                <TableRow key={j.id}>
                  <TableCell data-label="#" className="font-mono text-xs">{j.id}</TableCell>
                  <TableCell data-label={t.jobs.col.type}>{label(t.jobType, j.type)}</TableCell>
                  <TableCell data-label={t.jobs.col.target} className="text-xs">
                    <span>
                      {label(t.jobTarget, j.targetType)}{j.targetId != null && ` #${j.targetId}`}
                    </span>
                  </TableCell>
                  <TableCell data-label={t.jobs.col.attempts} className="tabular-nums">
                    <span>
                      {j.attempts}/{j.maxAttempts}
                    </span>
                  </TableCell>
                  <TableCell data-label={t.jobs.col.lastError} className="max-w-xs min-w-40 text-xs break-words whitespace-normal text-destructive" title={j.lastError ?? ''}>
                    {j.lastError ?? '—'}
                  </TableCell>
                  <TableCell data-label={t.jobs.col.created} className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(j.createdAt)}</TableCell>
                  <TableCell data-label={status === 'SUCCEEDED' ? t.jobs.col.completed : t.jobs.col.nextRun} className="whitespace-nowrap text-xs text-muted-foreground">
                    {dateTime(status === 'SUCCEEDED' ? j.completedAt : j.nextRunAt)}
                  </TableCell>
                  {status === 'FAILED' && can('JOB_RETRY') && (
                    <TableCell className="@max-4xl:justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retry.isPending}
                        onClick={() => retry.mutate(j.id)}
                      >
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
