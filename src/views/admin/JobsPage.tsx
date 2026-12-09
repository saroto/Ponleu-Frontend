'use client'

import { useState } from 'react'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { useJobs, useRetryJob } from '@/lib/queries'
import { JOB_STATUSES, type JobStatus } from '@/types/jobs'

export function JobsPage() {
  const { can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const [status, setStatus] = useState<JobStatus>('FAILED')
  const { data, isLoading, error } = useJobs(status)
  const retry = useRetryJob()

  return (
    <>
      <PageHeader title={t.jobs.title} description={t.jobs.desc} />

      <Tabs value={status} onValueChange={(v) => setStatus(v as JobStatus)} className="mb-4">
        <TabsList>
          {JOB_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t.jobStatus[s]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : data?.length === 0 ? (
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
              {data?.map((j) => (
                <TableRow key={j.id}>
                  <TableCell data-label="#" className="font-mono text-xs">{j.id}</TableCell>
                  <TableCell data-label={t.jobs.col.type}>{label(t.jobType, j.type)}</TableCell>
                  <TableCell data-label={t.jobs.col.target} className="text-xs">
                    <span>
                      {label(t.jobTarget, j.targetType)} #{j.targetId}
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
                        disabled={retry.isPending && retry.variables === j.id}
                        onClick={() => retry.mutate(j.id)}
                      >
                        {t.jobs.retry}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}
