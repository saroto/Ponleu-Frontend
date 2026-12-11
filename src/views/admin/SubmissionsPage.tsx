'use client'

import { useState, type FormEvent } from 'react'
import { Search, X } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hook/auth'
import { useFailedSubmissions, useResendSubmission } from '@/hook/oversight'
import { useTaskIdByNumber } from '@/hook/task'
import { useI18n } from '@/i18n'

import { MINISTRIES, type Submission } from '@/types/oversight'

type Ministry = (typeof MINISTRIES)[number]
type Sort = 'newest' | 'oldest'

/** "TSK-00000012", "tsk12" or "12" -> "TSK-00000012"; anything else -> null. */
function normalizeTaskNumber(raw: string) {
  const digits = raw.trim().toUpperCase().match(/^(?:TSK-?)?0*(\d{1,8})$/)?.[1]
  return digits ? `TSK-${digits.padStart(8, '0')}` : null
}

export function SubmissionsPage() {
  const { t } = useI18n()
  const { can } = useAuth()
  const canResend = can('JOB_RETRY')
  const [ministry, setMinistry] = useState<Ministry | undefined>()
  const [sort, setSort] = useState<Sort>('newest')
  const [taskNumber, setTaskNumber] = useState<string | undefined>() // the one being searched for
  const [draft, setDraft] = useState('') // what is typed in the box
  const [invalid, setInvalid] = useState(false)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Submission | null>(null)

  // The backend filters by the task's internal id; people know tasks by their number.
  const task = useTaskIdByNumber(taskNumber)
  const taskId = task.data ?? undefined
  const waitingForTask = !!taskNumber && !task.isSuccess
  const noSuchTask = !!taskNumber && task.data === null
  const submissions = useFailedSubmissions({ ministry, taskId: taskId?.toString(), sort }, page, !waitingForTask && !noSuchTask)
  const { data } = submissions
  const error = task.error ?? submissions.error
  const isLoading = waitingForTask || submissions.isLoading
  const resend = useResendSubmission()
  const filtered = !!ministry || !!taskNumber || sort !== 'newest'

  function findTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const typed = draft.trim()
    const number = typed ? normalizeTaskNumber(typed) : undefined
    setInvalid(number === null)
    if (number === null) return
    if (number) setDraft(number)
    setTaskNumber(number)
    setPage(0)
  }

  function clearFilters() {
    setMinistry(undefined)
    setSort('newest')
    setTaskNumber(undefined)
    setDraft('')
    setInvalid(false)
    setPage(0)
  }

  return (
    <>
      <PageHeader title={t.nav.submissions} description={t.oversight.submissionsDescription} />
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <div className="w-full space-y-1.5 sm:w-auto">
          <Label htmlFor="submission-ministry">{t.oversight.ministry}</Label>
          <NativeSelect
            id="submission-ministry"
            className="block w-full sm:w-44"
            value={ministry ?? ''}
            onChange={(event) => { setMinistry((event.target.value || undefined) as Ministry | undefined); setPage(0) }}
          >
            <option value="">{t.oversight.allMinistries}</option>
            {MINISTRIES.map((m) => <option key={m}>{m}</option>)}
          </NativeSelect>
        </div>
        <form onSubmit={findTask} role="search" className="w-full space-y-1.5 sm:w-auto">
          <Label htmlFor="submission-task">{t.oversight.taskNumber}</Label>
          <div className="flex">
            <Input
              id="submission-task"
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setInvalid(false) }}
              placeholder={t.oversight.taskNumberPlaceholder}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? 'submission-task-error' : undefined}
              autoComplete="off"
              spellCheck={false}
              className="h-9 min-w-0 flex-1 rounded-e-none font-mono sm:w-48 sm:flex-none"
            />
            <Button type="submit" variant="outline" className="h-9 rounded-s-none border-s-0 px-3" aria-label={t.oversight.findTask} title={t.oversight.findTask}>
              <Search className="size-4" />
            </Button>
          </div>
          {invalid && <p id="submission-task-error" className="w-0 min-w-full text-xs text-destructive">{t.oversight.taskNumberInvalid}</p>}
        </form>
        <div className="w-full space-y-1.5 sm:w-auto">
          <Label htmlFor="submission-sort">{t.oversight.sort}</Label>
          <NativeSelect
            id="submission-sort"
            className="block w-full sm:w-44"
            value={sort}
            onChange={(event) => { setSort(event.target.value as Sort); setPage(0) }}
          >
            <option value="newest">{t.oversight.sortNewestFailure}</option>
            <option value="oldest">{t.oversight.sortOldest}</option>
          </NativeSelect>
        </div>
        {filtered && (
          <Button variant="ghost" className="h-9 text-muted-foreground sm:mt-6" onClick={clearFilters}>
            <X className="size-4" /> {t.referrals.clearFilters}
          </Button>
        )}
      </div>
      {error ? <ErrorState error={error} /> : noSuchTask ? (
        <EmptyState>{t.oversight.taskNotFound(taskNumber)}</EmptyState>
      ) : isLoading ? <Skeleton className="h-48" /> : !data?.items.length ? (
        <EmptyState>{t.oversight.noSubmissions}</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead>{t.oversight.ministry}</TableHead>
                <TableHead>{t.oversight.transaction}</TableHead>
                <TableHead>{t.jobs.col.lastError}</TableHead>
                {canResend && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell data-label={t.oversight.ministry}>{item.ministry}</TableCell>
                  <TableCell data-label={t.oversight.transaction} className="font-mono text-xs">{item.transactionId}</TableCell>
                  <TableCell data-label={t.jobs.col.lastError} className="whitespace-normal text-destructive">{item.lastError ?? '—'}</TableCell>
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
