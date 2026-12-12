import type { ReactNode } from 'react'
import { ClipboardList, type LucideIcon } from 'lucide-react'
import { DocumentTitle, PriorityBadge } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import type { TaskListItem, TaskStatus } from '@/types/tasks'

const STATUS_DOTS: Record<TaskStatus, string> = {
  PENDING: 'bg-slate-500 dark:bg-slate-400',
  IN_PROGRESS: 'bg-sky-600 dark:bg-sky-400',
  ON_HOLD: 'bg-amber-600 dark:bg-amber-400',
  COMPLETED: 'bg-emerald-600 dark:bg-emerald-400',
}

export function TaskStatusDot({ status }: { status: TaskStatus }) {
  return <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', STATUS_DOTS[status])} />
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const { t, label } = useI18n()
  return <Badge variant="outline" className="bg-muted/50 whitespace-normal"><TaskStatusDot status={status} />{label(t.oversight.ticketStatus, status)}</Badge>
}

export function TaskFilterButton({ title, count, selected, status, icon: Icon, onClick }: {
  title: string
  count?: number
  selected: boolean
  status?: TaskStatus
  icon?: LucideIcon
  onClick: () => void
}) {
  const { locale } = useI18n()
  return (
    <Button type="button" size="lg" variant={selected ? 'secondary' : 'outline'}
      aria-pressed={selected} onClick={onClick}
      className={cn('h-auto min-h-9 gap-2 px-3 py-1.5 text-start whitespace-normal', selected && 'border-brand/25 bg-brand-soft text-brand hover:bg-brand-soft')}>
      {status && <TaskStatusDot status={status} />}
      {Icon && <Icon aria-hidden="true" />}
      <span>{title}</span>
      {count !== undefined && (
        <span className="shrink-0 rounded-md bg-background px-1.5 py-0.5 text-xs leading-none font-semibold text-foreground tabular-nums">
          {count.toLocaleString(locale)}
        </span>
      )}
    </Button>
  )
}

export function TaskHeader({ task, children }: {
  task: Pick<TaskListItem, 'taskNumber' | 'type' | 'priority' | 'status'>
  children?: ReactNode
}) {
  const { t, label } = useI18n()
  return (
    <>
      <DocumentTitle title={task.taskNumber} />
      <Card className="border-t-2 border-t-brand/70">
        <CardContent className="flex items-start gap-3 sm:items-center sm:gap-4 sm:px-6 sm:py-1">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand sm:size-12">
            <ClipboardList aria-hidden="true" className="size-5 sm:size-6" />
          </span>
          <div className="min-w-0 space-y-2">
            <div>
              <h1 className="font-mono text-xl font-semibold tracking-tight wrap-anywhere sm:text-2xl">{task.taskNumber}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{label(t.tasks.types, task.type)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <TaskStatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              {children}
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
