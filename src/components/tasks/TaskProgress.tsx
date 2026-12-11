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
        <ol aria-label={t.visit.progress.label} className="flex items-center">
          {STEPS.map((step, i) => {
            const last = i === STEPS.length - 1
            const done = i < current || (completed && last)
            const isCurrent = i === current && !completed
            const paused = isCurrent && status === 'ON_HOLD'
            return (
              <li key={step} aria-current={isCurrent ? 'step' : undefined} className={cn('flex items-center', !last && 'min-w-0 flex-1')}>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold transition-colors',
                      done && 'border-primary bg-primary text-primary-foreground',
                      isCurrent && !paused && 'border-primary bg-background text-primary ring-4 ring-primary/15',
                      paused && 'border-amber-500 bg-amber-50 text-amber-700 ring-4 ring-amber-500/15 dark:bg-amber-950 dark:text-amber-300',
                      !done && !isCurrent && 'border-border bg-background text-muted-foreground',
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : paused ? <PauseCircle className="size-3.5" /> : i + 1}
                  </span>
                  {/* Narrow screens label only the step that matters now; the rest are numbered circles. */}
                  <span className={cn('min-w-0 flex-col leading-tight', isCurrent ? 'flex' : 'hidden sm:flex')}>
                    <span className={cn('whitespace-nowrap text-sm', isCurrent || done ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                      {label(t.oversight.ticketStatus, step)}
                    </span>
                    {paused && (
                      <span className="truncate text-xs text-amber-700 dark:text-amber-300">
                        {task.holdReason ? codeLabel(t.visit.holdReasons, task.holdReason) : label(t.oversight.ticketStatus, status)}
                      </span>
                    )}
                  </span>
                </div>
                {!last && (
                  <span aria-hidden className={cn('mx-3 h-0.5 min-w-4 flex-1 rounded-full', i < current ? 'bg-primary' : 'bg-border')} />
                )}
              </li>
            )
          })}
        </ol>

        <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm">
            {completed ? (
              <p className="text-muted-foreground">
                {t.visit.progress.completed(dateTime(task.finishedAt), task.outcome ? codeLabel({ ...t.visit.closeOutcomes, VISITED: t.visit.progress.visited }, task.outcome) : null)}
              </p>
            ) : (
              <>
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t.visit.progress.nextStep}</div>
                <p className="mt-1">{hint}</p>
              </>
            )}
          </div>
          {children && <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{children}</div>}
        </div>
      </CardContent>
    </Card>
  )
}
