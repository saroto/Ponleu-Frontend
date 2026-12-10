'use client'

import Link from 'next/link'
import { ChevronRight, MapPin } from 'lucide-react'
import { useState } from 'react'
import { BiName, EmptyState, ErrorState, NativeSelect, PageHeader, Pagination, PriorityBadge } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useTasks } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { TASK_STATUSES, type TaskStatus } from '@/types/tasks'

export function MyTasksPage() {
  const { t, area, dateTime, label } = useI18n()
  const [status, setStatus] = useState<TaskStatus | 'open' | 'all'>('open')
  const [page, setPage] = useState(0)
  const statuses = status === 'all' ? [] : status === 'open' ? TASK_STATUSES.filter((item) => item !== 'COMPLETED') : [status]
  const { data, error, isLoading } = useTasks({
    page: page + 1, perPage: 20, sort: '-priority,createdAt',
    filters: { assignee: 'me', status: statuses, priority: [], type: [], matchResult: [], unassignedReason: [] },
  })

  return (
    <>
      <PageHeader title={t.nav.myTasks} />
      <NativeSelect aria-label={t.tasks.status} value={status} className="mb-4" onChange={(event) => {
        setStatus(event.target.value as typeof status)
        setPage(0)
      }}>
        <option value="open">{t.visit.openTasks}</option>
        <option value="all">{t.tasks.all}</option>
        {TASK_STATUSES.map((item) => <option key={item} value={item}>{t.oversight.ticketStatus[item]}</option>)}
      </NativeSelect>
      {error ? <ErrorState error={error} /> : isLoading ? <Skeleton className="h-64" /> : !data?.items.length ? (
        <EmptyState>{t.tasks.noTasks}</EmptyState>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.items.map((task) => (
            <li key={task.id}>
              <Link href={paths.myTask(task.id)} className="flex min-h-24 items-center gap-3 rounded-lg px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:gap-5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-medium"><BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} /></div>
                  <p className="text-xs text-muted-foreground">{task.taskNumber} · {label(t.tasks.types, task.type)}</p>
                  {task.location && <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" aria-hidden="true" />{area(task.location.commune)}, {area(task.location.province)}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                  <Badge variant="secondary">{label(t.oversight.ticketStatus, task.status)}</Badge>
                  <PriorityBadge priority={task.priority} />
                  <span className="hidden text-xs text-muted-foreground md:inline">{dateTime(task.createdAt)}</span>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && (page > 0 || data.total > data.perPage) && (
        <Pagination page={page} size={data.perPage} total={data.total} onPage={setPage} />
      )}
    </>
  )
}
