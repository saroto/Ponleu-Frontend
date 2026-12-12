'use client'

import Link from 'next/link'
import { CalendarDays, ChevronRight, ClipboardList, MapPin } from 'lucide-react'
import { useState } from 'react'
import { BiName, EmptyState, ErrorState, PageHeader, Pagination, PriorityBadge } from '@/components/common'
import { TaskFilterButton, TaskStatusBadge } from '@/components/tasks/TaskPageUI'
import { Skeleton } from '@/components/ui/skeleton'
import { useTasks, useTaskSummary } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { TASK_STATUSES, type TaskStatus } from '@/types/tasks'

export function MyTasksPage() {
  const { t, area, dateTime, label } = useI18n()
  const [status, setStatus] = useState<TaskStatus | 'open' | 'all'>('open')
  const [page, setPage] = useState(0)
  const { data: summary } = useTaskSummary()
  const total = summary && TASK_STATUSES.reduce((sum, item) => sum + summary[item], 0)
  const open = summary && TASK_STATUSES.filter((item) => item !== 'COMPLETED').reduce((sum, item) => sum + summary[item], 0)
  const statuses = status === 'all' ? [] : status === 'open' ? TASK_STATUSES.filter((item) => item !== 'COMPLETED') : [status]
  const { data, error, isLoading } = useTasks({
    page: page + 1, perPage: 20, sort: '-priority,createdAt',
    filters: { assignee: 'me', status: statuses, priority: [], type: [], matchResult: [], unassignedReason: [] },
  })

  return (
    <>
      <PageHeader title={t.nav.myTasks} />
      <div className="mb-4 space-y-3 rounded-xl border bg-card p-3 sm:p-4">
        <div role="group" aria-label={t.tasks.status} className="flex flex-wrap gap-2">
          {(['open', ...TASK_STATUSES, 'all'] as const).map((item) => {
            const title = item === 'open' ? t.visit.openTasks : item === 'all' ? t.tasks.all : t.oversight.ticketStatus[item]
            const count = item === 'open' ? open : item === 'all' ? total : summary?.[item]
            return (
              <TaskFilterButton key={item} title={title} count={count} selected={status === item}
                status={item === 'open' || item === 'all' ? undefined : item}
                onClick={() => { setStatus(item); setPage(0) }} />
            )
          })}
        </div>
        {summary && <p className="text-xs text-muted-foreground">{t.tasks.communeCountScope}</p>}
      </div>
      {error ? <ErrorState error={error} /> : isLoading ? <Skeleton className="h-64" /> : !data?.items.length ? (
        <EmptyState>{t.tasks.noTasks}</EmptyState>
      ) : (
        <ul className="grid gap-3">
          {data.items.map((task) => (
            <li key={task.id}>
              <Link href={paths.myTask(task.id)}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3 outline-none transition-colors hover:border-brand/40 hover:bg-brand-soft/35 focus-visible:ring-2 focus-visible:ring-ring sm:p-4 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                    <ClipboardList aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono font-semibold text-brand">{task.taskNumber}</span> · {label(t.tasks.types, task.type)}
                    </p>
                    <div className="font-semibold wrap-anywhere"><BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} /></div>
                    {task.location && <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      <span>{area(task.location.commune)} · {area(task.location.province)}</span>
                    </p>}
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground lg:col-start-3 lg:row-start-1" aria-hidden="true" />
                <div className="col-span-2 flex flex-wrap items-center gap-2 border-t pt-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:max-w-80 lg:justify-end lg:border-0 lg:pt-0">
                  <TaskStatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                  <time dateTime={task.createdAt} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarDays className="size-3 shrink-0" aria-hidden="true" /> {dateTime(task.createdAt)}
                  </time>
                </div>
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
