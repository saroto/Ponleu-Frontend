'use client'

import { useState } from 'react'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/i18n'
import { useJobs, useRetryJob } from '@/lib/queries'
import { JOB_STATUSES, type JobStatus } from '@/lib/types'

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
          <Table>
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
                  <TableCell className="font-mono text-xs">{j.id}</TableCell>
                  <TableCell>{label(t.jobType, j.type)}</TableCell>
                  <TableCell className="text-xs">
                    {label(t.jobTarget, j.targetType)} #{j.targetId}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {j.attempts}/{j.maxAttempts}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-destructive" title={j.lastError ?? ''}>
                    {j.lastError ?? '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(j.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {dateTime(status === 'SUCCEEDED' ? j.completedAt : j.nextRunAt)}
                  </TableCell>
                  {status === 'FAILED' && can('JOB_RETRY') && (
                    <TableCell>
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
