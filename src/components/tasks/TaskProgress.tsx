'use client'

import type { ReactNode } from 'react'
import { Check, PauseCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { useI18n } from '@/i18n'
import { humanize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TaskDetail, TaskStatus } from '@/types/tasks'

/** The happy path, as the stepper shows it. ON_HOLD pauses the "In progress" step. */
const STEPS = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const satisfies readonly TaskStatus[]
const STEP_OF: Record<TaskStatus, number> = { PENDING: 0, IN_PROGRESS: 1, ON_HOLD: 1, COMPLETED: 2 }

/** The backend sends hold reasons and outcomes as plain strings: label the known ones, humanize the rest. */
const codeLabel = (labels: Record<string, string>, code: string) => labels[code] ?? humanize(code)

/**
 * Top of a task page: where the task is in its workflow, what to do next, and (via `children`)
 * the buttons for the moves allowed from here. Same layout as the referral page's progress card.
 */
export function TaskProgress({ task, hint, children }: { task: TaskDetail; hint: ReactNode; children?: ReactNode }) {
  const { t, label, dateTime } = useI18n()
  const { status } = task
  const completed = status === 'COMPLETED'
  const current = STEP_OF[status]

  return (
    <Card>
      <CardContent className="space-y-5">
        <ol aria-label={t.visit.progress.label} className="grid grid-cols-3">
          {STEPS.map((step, index) => {
            const done = index < current || (completed && index === current)
            const isCurrent = index === current && !completed
            const paused = isCurrent && status === 'ON_HOLD'
            return (
              <li key={step} aria-current={isCurrent ? 'step' : undefined} className="relative min-w-0 px-1 text-center">
                {index > 0 && (
                  <span aria-hidden="true" className={cn('absolute top-3.5 start-0 h-0.5 w-1/2', index <= current ? 'bg-brand/45' : 'bg-border')} />
                )}
                {index < STEPS.length - 1 && (
                  <span aria-hidden="true" className={cn('absolute top-3.5 end-0 h-0.5 w-1/2', index < current ? 'bg-brand/45' : 'bg-border')} />
                )}
                <span aria-hidden="true" className={cn(
                  'relative mx-auto grid size-7 place-items-center rounded-full border-2 bg-card text-muted-foreground',
                  done && 'border-brand bg-brand text-brand-foreground',
                  isCurrent && !paused && 'border-brand text-brand ring-4 ring-brand/15',
                  paused && 'border-amber-500 text-amber-700 ring-4 ring-amber-500/15 dark:text-amber-300',
                  !done && !isCurrent && 'border-border',
                )}>
                  {done ? <Check className="size-3.5" /> : paused ? <PauseCircle className="size-4" /> : <span className="size-1.5 rounded-full bg-current" />}
                </span>
                <p className={cn('mt-2 text-xs wrap-anywhere sm:text-sm', done || isCurrent ? 'font-medium' : 'text-muted-foreground')}>
                  {label(t.oversight.ticketStatus, paused ? status : step)}
                </p>
                {paused && task.holdReason && <p className="mt-0.5 text-xs text-muted-foreground">{codeLabel(t.visit.holdReasons, task.holdReason)}</p>}
              </li>
            )
          })}
        </ol>

        <div className="flex flex-col gap-3 rounded-xl border border-brand/15 bg-brand-soft/45 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 text-sm">
            {completed ? (
              <p className="text-muted-foreground">
                {t.visit.progress.completed(dateTime(task.finishedAt), task.outcome ? codeLabel({ ...t.visit.closeOutcomes, VISITED: t.visit.progress.visited }, task.outcome) : null)}
              </p>
            ) : (
              <>
                <div className="text-xs font-semibold text-brand">{t.visit.progress.nextStep}</div>
                <p className="mt-1">{hint}</p>
              </>
            )}
          </div>
          {children && <div className="flex flex-wrap gap-2 lg:max-w-[55%] lg:justify-end">{children}</div>}
        </div>
      </CardContent>
    </Card>
  )
}
