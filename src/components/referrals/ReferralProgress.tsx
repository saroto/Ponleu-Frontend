'use client'

import { useState } from 'react'
import { Check, PauseCircle, X } from 'lucide-react'
import { StatusChangeDialog } from '@/components/referrals/StatusChangeDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useI18n } from '@/i18n'
import { useAuth } from '@/hook/auth'
import type { ReferralDetail, ReferralStatus } from '@/types/referrals'
import { cn } from '@/lib/utils'
import { isClosed, TRANSITIONS } from '@/lib/workflow'

/** The happy path, as the stepper shows it. Side statuses sit on the step they pause. */
const STEPS = ['review', 'approved', 'assessment', 'resolved'] as const
const STEP_OF: Record<ReferralStatus, number> = {
  PENDING_REVIEW: 0,
  APPROVED: 1,
  IN_ASSESSMENT: 2,
  VERIFICATION_REQUIRED: 2,
  FOLLOW_UP_REQUIRED: 2,
  RESOLVED: 3,
  REJECTED: 3,
}
const ON_HOLD: ReadonlySet<ReferralStatus> = new Set(['VERIFICATION_REQUIRED', 'FOLLOW_UP_REQUIRED'])

/**
 * Top of the referral page: where the referral is in the workflow, what to do next, and the
 * buttons for the moves allowed from here (REFERRAL_UPDATE). Answers "what do I do with this?"
 * before anything else on the page.
 */
export function ReferralProgress({ referral }: { referral: ReferralDetail }) {
  const { t, dateTime, moveLabel } = useI18n()
  const { can } = useAuth()
  const [target, setTarget] = useState<ReferralStatus | null>(null)
  const { status } = referral
  const closed = isClosed(status)
  const rejected = status === 'REJECTED'
  const current = STEP_OF[status]
  const moves = can('REFERRAL_UPDATE') && !closed ? TRANSITIONS[status] : []

  return (
    <Card>
      <CardContent className="space-y-5">
        <ol aria-label={t.progress.label} className="flex items-start">
          {STEPS.map((step, i) => {
            const last = i === STEPS.length - 1
            const done = i < current || (status === 'RESOLVED' && last)
            const isCurrent = i === current && !closed
            const failed = rejected && last
            const paused = isCurrent && ON_HOLD.has(status)
            return (
              <li
                key={step}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn('relative flex flex-1 flex-col items-center gap-1.5 text-center', !last && 'pr-2')}
              >
                {/* Connector to the next step */}
                {!last && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-3.5 left-[calc(50%+1rem)] h-0.5 w-[calc(100%-2rem)]',
                      i < current && !rejected ? 'bg-primary' : 'bg-border',
                    )}
                  />
                )}
                <span
                  className={cn(
                    'grid size-7 place-items-center rounded-full border-2 text-xs font-semibold',
                    done && 'border-primary bg-primary text-primary-foreground',
                    isCurrent && !paused && 'border-primary bg-background text-primary ring-4 ring-primary/15',
                    paused && 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
                    failed && 'border-destructive bg-destructive text-white',
                    !done && !isCurrent && !failed && 'border-border bg-background text-muted-foreground',
                  )}
                >
                  {failed ? <X className="size-3.5" /> : done ? <Check className="size-3.5" /> : paused ? <PauseCircle className="size-3.5" /> : i + 1}
                </span>
                <span
                  className={cn(
                    'text-xs leading-tight',
                    isCurrent || done || failed ? 'font-medium text-foreground' : 'text-muted-foreground',
                    failed && 'text-destructive',
                  )}
                >
                  {failed ? t.progress.steps.rejected : t.progress.steps[step]}
                </span>
                {paused && <span className="text-[0.7rem] leading-tight text-amber-700 dark:text-amber-300">{t.status[status]}</span>}
              </li>
            )
          })}
        </ol>

        <div className="flex flex-col gap-3 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            {closed ? (
              <p className="text-muted-foreground">
                {t.progress.closed(
                  dateTime(referral.resolvedAt),
                  referral.resolutionReason && t.resolutionReason[referral.resolutionReason],
                )}
              </p>
            ) : (
              <>
                <div className="text-xs font-medium text-muted-foreground">{t.progress.nextStep}</div>
                <p>{t.progress.hint[status]}</p>
              </>
            )}
          </div>
          {moves.length > 0 && (
            <div className="flex shrink-0 flex-wrap gap-2">
              {moves.map((move, i) => (
                <Button
                  key={move}
                  size="sm"
                  variant={move === 'REJECTED' ? 'outline' : i === 0 ? 'default' : 'secondary'}
                  className={move === 'REJECTED' ? 'text-destructive' : undefined}
                  onClick={() => setTarget(move)}
                >
                  {moveLabel(status, move)}
                </Button>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      {target && <StatusChangeDialog referral={referral} target={target} onClose={() => setTarget(null)} />}
    </Card>
  )
}
