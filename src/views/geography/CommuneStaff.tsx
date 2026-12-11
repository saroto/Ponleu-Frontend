'use client'

import Link from 'next/link'
import { ArrowRight, UserRound, Users } from 'lucide-react'
import { BiName, ErrorState, PriorityBadge } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useTasks } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { cn } from '@/lib/utils'
import type { TaskListItem, TaskStatus } from '@/types/tasks'
import type { CommuneCoverage } from '@/types/user'

const OPEN: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'ON_HOLD']
/** One page is plenty for a commune; anything beyond it links to the Tasks page. */
const PER_PAGE = 100

const STATUS_DOT: Record<TaskStatus, string> = {
  PENDING: 'bg-zinc-400',
  IN_PROGRESS: 'bg-sky-500',
  ON_HOLD: 'bg-amber-500',
  COMPLETED: 'bg-emerald-500',
}

/**
 * The officers covering one commune (COMMUNE_ASSIGN) and, with TASK_VIEW_ALL, the open tasks
 * each of them is working on there, plus the commune's tasks still waiting for an officer.
 */
export function CommuneStaff({ coverage, provinceCode, districtCode }: {
  coverage: CommuneCoverage
  provinceCode: string
  districtCode: string
}) {
  const { t, area } = useI18n()
  const { can } = useAuth()
  const canSeeTasks = can('TASK_VIEW_ALL')
  const communeCode = coverage.commune.code
  const tasks = useTasks({
    filters: { status: OPEN, priority: [], type: [], matchResult: [], unassignedReason: [], communeCode },
    sort: '-priority,createdAt',
    page: 1,
    perPage: PER_PAGE,
  }, canSeeTasks)
  const items = canSeeTasks ? tasks.data?.items ?? [] : []
  const byOfficer = (id: number | null) => items.filter((task) => (task.assignedOfficer?.id ?? null) === id)
  const unassigned = byOfficer(null)
  const hidden = (tasks.data?.total ?? 0) - items.length
  const tasksUrl = paths.tasks(new URLSearchParams({ provinceCode, districtCode, communeCode, status: OPEN.join(',') }).toString())

  return (
    <section aria-labelledby="commune-staff" className="mt-6 overflow-hidden rounded-2xl border bg-card shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-4 sm:px-5">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5">
            <Users aria-hidden="true" className="size-5 shrink-0 text-brand" />
            <h2 id="commune-staff" className="text-base font-semibold">{t.geography.staffTitle(area(coverage.commune))}</h2>
          </div>
          <p className="text-sm text-muted-foreground">{t.geography.staffDescription}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="secondary">{t.geography.officers(coverage.officers.length)}</Badge>
          <Badge variant="secondary">{t.geography.openTasks(coverage.openTasks)}</Badge>
          {canSeeTasks && (
            <Link href={tasksUrl} className="inline-flex items-center gap-1 rounded-md px-1 font-medium text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              {t.geography.viewAllTasks} <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          )}
        </div>
      </header>

      {canSeeTasks && tasks.error && <div className="px-4 pt-4 sm:px-5"><ErrorState error={tasks.error} /></div>}

      {coverage.officers.length === 0 && (
        <p className="px-4 pt-4 text-sm text-muted-foreground sm:px-5">{t.geography.noOfficers}</p>
      )}

      <div className="grid gap-4 p-4 sm:px-5 md:grid-cols-2 xl:grid-cols-3">
        {coverage.officers.map((officer) => (
          <OfficerCard
            key={officer.id}
            name={officer.fullName}
            subtitle={officer.username}
            href={can('USER_VIEW') ? paths.user(officer.id) : undefined}
            openTasks={officer.openTasks}
            tasks={canSeeTasks ? byOfficer(officer.id) : null}
            loading={canSeeTasks && tasks.isPending}
          />
        ))}
        {canSeeTasks && unassigned.length > 0 && (
          <OfficerCard name={t.geography.unassignedTasks} openTasks={unassigned.length} tasks={unassigned} loading={false} muted />
        )}
      </div>

      {hidden > 0 && (
        <p className="border-t bg-muted/25 px-4 py-2 text-xs text-muted-foreground sm:px-5">
          <Link href={tasksUrl} className="hover:underline">{t.geography.moreTasks(hidden)}</Link>
        </p>
      )}
    </section>
  )
}

function OfficerCard({ name, subtitle, href, openTasks, tasks, loading, muted }: {
  name: string
  subtitle?: string
  href?: string
  openTasks: number
  /** null when the viewer can't list tasks: only the count is shown. */
  tasks: TaskListItem[] | null
  loading: boolean
  muted?: boolean
}) {
  const { t } = useI18n()
  const heading = (
    <span className="min-w-0">
      <span className="block truncate font-medium">{name}</span>
      {subtitle && <span className="block truncate font-mono text-xs text-muted-foreground">{subtitle}</span>}
    </span>
  )

  return (
    <article className={cn('flex min-w-0 flex-col rounded-xl border', muted && 'border-dashed bg-muted/30')}>
      <div className="flex items-center gap-3 border-b px-3 py-2.5">
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', muted ? 'bg-muted text-muted-foreground' : 'bg-brand-soft text-brand')}>
          <UserRound aria-hidden="true" className="size-4" />
        </span>
        {href ? <Link href={href} className="min-w-0 flex-1 hover:underline">{heading}</Link> : <div className="min-w-0 flex-1">{heading}</div>}
        <Badge variant={openTasks ? 'secondary' : 'outline'} className="shrink-0">{t.geography.openTasks(openTasks)}</Badge>
      </div>
      {tasks && (
        <div className="flex-1">
          {loading ? (
            <div className="space-y-2 p-3"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
          ) : tasks.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">{t.geography.noOfficerTasks}</p>
          ) : (
            <ul className="divide-y">
              {tasks.map((task) => <TaskRow key={task.id} task={task} />)}
            </ul>
          )}
        </div>
      )}
    </article>
  )
}

function TaskRow({ task }: { task: TaskListItem }) {
  const { t, label } = useI18n()
  return (
    <li>
      <Link href={paths.task(task.id)} className="flex items-start gap-2.5 px-3 py-2.5 text-sm transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', STATUS_DOT[task.status])} />
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-xs font-medium">{task.taskNumber}</span>
            <span className="text-xs text-muted-foreground">{label(t.oversight.ticketStatus, task.status)}</span>
          </span>
          <span className="block min-w-0 break-words"><BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} /></span>
          <span className="block text-xs text-muted-foreground">{label(t.tasks.types, task.type)}</span>
        </span>
        <PriorityBadge priority={task.priority} />
      </Link>
    </li>
  )
}
