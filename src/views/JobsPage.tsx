'use client'

import { useState } from 'react'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth'
import { formatDateTime, humanize } from '@/lib/format'
import { useJobs, useRetryJob } from '@/lib/queries'
import { JOB_STATUSES, type JobStatus } from '@/lib/types'

export function JobsPage() {
  const { can } = useAuth()
  const [status, setStatus] = useState<JobStatus>('FAILED')
  const { data, isLoading, error } = useJobs(status)
  const retry = useRetryJob()

  return (
    <>
      <PageHeader title="Processing jobs" description="Background work: syncing, verifying events, evaluating rules. Refreshes every 5s." />

      <Tabs value={status} onValueChange={(v) => setStatus(v as JobStatus)} className="mb-4">
        <TabsList>
          {JOB_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {humanize(s)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : data?.length === 0 ? (
        <EmptyState>No {humanize(status).toLowerCase()} jobs.</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Last error</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>{status === 'SUCCEEDED' ? 'Completed' : 'Next run'}</TableHead>
                {status === 'FAILED' && can('JOB_RETRY') && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="font-mono text-xs">{j.id}</TableCell>
                  <TableCell>{humanize(j.type)}</TableCell>
                  <TableCell className="text-xs">
                    {humanize(j.targetType)} #{j.targetId}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {j.attempts}/{j.maxAttempts}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-destructive" title={j.lastError ?? ''}>
                    {j.lastError ?? '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(j.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDateTime(status === 'SUCCEEDED' ? j.completedAt : j.nextRunAt)}
                  </TableCell>
                  {status === 'FAILED' && can('JOB_RETRY') && (
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retry.isPending && retry.variables === j.id}
                        onClick={() => retry.mutate(j.id)}
                      >
                        Retry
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
