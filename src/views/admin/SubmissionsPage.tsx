'use client'

import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hook/auth'
import { useFailedSubmissions, useResendSubmission } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import type { SubmissionFilters } from '@/service/oversight.service'
import { SUBMISSION_MINISTRIES, type Submission } from '@/types/oversight'

export function SubmissionsPage() {
  const { t, dateTime } = useI18n()
  const { can } = useAuth()
  const canResend = can('JOB_RETRY')
  const [filters, setFilters] = useState<SubmissionFilters>({ sort: 'createdAt' })
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Submission | null>(null)
  const { data, error, isLoading } = useFailedSubmissions(filters, page)
  const resend = useResendSubmission()

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setFilters({
      ministry: (values.get('ministry') || undefined) as SubmissionFilters['ministry'],
      taskId: String(values.get('taskId') ?? '').trim() || undefined,
      sort: values.get('sort') as SubmissionFilters['sort'],
    })
    setPage(0)
  }

  return (
    <>
      <PageHeader title={t.nav.submissions} description={t.oversight.submissionsDescription} />
      <form onSubmit={submitFilters} className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="submission-ministry">{t.oversight.ministry}</Label>
          <NativeSelect id="submission-ministry" name="ministry" className="block w-full">
            <option value="">{t.oversight.allMinistries}</option>
            {SUBMISSION_MINISTRIES.map((ministry) => <option key={ministry}>{ministry}</option>)}
          </NativeSelect>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="submission-task">{t.oversight.taskId}</Label>
          <Input id="submission-task" name="taskId" inputMode="numeric" pattern="[0-9]+" className="h-9 w-full sm:w-32" />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="submission-sort">{t.oversight.sort}</Label>
          <NativeSelect id="submission-sort" name="sort" className="block w-full">
            <option value="createdAt">{t.oversight.newestFirst}</option>
            <option value="sentAt">{t.oversight.sentFirst}</option>
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline" size="lg" className="col-span-2 sm:col-auto">{t.oversight.applyFilters}</Button>
      </form>
      {error ? <ErrorState error={error} /> : isLoading ? <Skeleton className="h-48" /> : !data?.items.length ? (
        <EmptyState>{t.oversight.noSubmissions}</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead>{t.oversight.ministry}</TableHead>
                <TableHead>{t.oversight.transaction}</TableHead>
                <TableHead>{t.jobs.col.lastError}</TableHead>
                <TableHead>{t.oversight.sentAt}</TableHead>
                {canResend && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell data-label={t.oversight.ministry}>{item.ministry}</TableCell>
                  <TableCell data-label={t.oversight.transaction} className="font-mono text-xs">{item.transactionId}</TableCell>
                  <TableCell data-label={t.jobs.col.lastError} className="whitespace-normal text-destructive">{item.lastError ?? '—'}</TableCell>
                  <TableCell data-label={t.oversight.sentAt}>{dateTime(item.sentAt)}</TableCell>
                  {canResend && (
                    <TableCell>
                      <Button size="sm" variant="outline" disabled={resend.isPending} onClick={() => setSelected(item)}>
                        {t.oversight.resend}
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
      {canResend && selected && (
        <ConfirmDialog title={t.oversight.resendTitle(selected.ministry)} confirmLabel={t.oversight.resend} destructive={false} pending={resend.isPending}
          onClose={() => { if (!resend.isPending) setSelected(null) }}
          onConfirm={() => resend.mutate(selected.id, { onSuccess: () => setSelected(null), onError: () => setSelected(null) })}>
          <p className="break-all font-mono">{selected.transactionId}</p>
        </ConfirmDialog>
      )}
    </>
  )
}
