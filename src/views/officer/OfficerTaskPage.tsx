'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRightLeft, CircleX, MapPin, Pause, Play, UserRound } from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { BiName, ErrorState, NativeSelect, Textarea } from '@/components/common'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TaskDecisionNotice } from '@/components/tasks/TaskDecisionNotice'
import { TaskIntake } from '@/components/tasks/TaskIntake'
import { TaskHeader } from '@/components/tasks/TaskPageUI'
import { TaskProgress } from '@/components/tasks/TaskProgress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useResendTaskSubmission, useTask, useWorkTask, useWriteVisit } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { countryName } from '@/lib/format'
import type { Submission } from '@/types/oversight'
import type { TaskDetail } from '@/types/tasks'
import { CLOSE_OUTCOMES, HOLD_REASONS, type VisitTaskAction } from '@/types/visit'
import { VisitEditor } from './VisitEditor'
import { VisitSection } from './VisitFields'

type DialogAction = 'hold' | 'close' | 'hand-back'

export function OfficerTaskPage() {
  const { id } = useParams<{ id: string }>()
  return <OfficerTask key={id} id={id} />
}

function OfficerTask({ id }: { id: string }) {
  const { t, area, label, locale } = useI18n()
  const { me, can } = useAuth()
  const { data: task, error, isLoading } = useTask(id, true)
  const work = useWorkTask(id)
  const write = useWriteVisit(id)
  const router = useRouter()
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const busy = work.isPending || write.isPending
  const ownsTask = !!me && task?.assignedOfficer?.id === me.user.id && can('TASK_WORK')
  const allows = (action: string) => ownsTask && task?.allowedActions.includes(action)
  const editable = !!allows('EDIT_VISIT')

  return (
    <>
      <Link href={paths.myTasks()} className="mb-4 inline-flex min-h-8 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
        onNavigate={(event) => {
          if (dirty || busy) { event.preventDefault(); if (!busy) setLeaving(true) }
        }}>
        <ArrowLeft className="size-4" aria-hidden="true" /> {t.nav.myTasks}
      </Link>
      {isLoading ? <Skeleton className="h-96" /> : error || !task ? <ErrorState error={error ?? new Error(t.errors.TASK_NOT_FOUND)} /> : (
        <>
          <div className="mb-4"><TaskHeader task={task} /></div>
          <div className="mb-4">
            <TaskProgress task={task} hint={ownsTask ? t.visit.progress.hint[task.status as keyof typeof t.visit.progress.hint] : t.visit.notAssigned}>
              {allows('START') && <Button size="lg" disabled={busy} onClick={() => work.mutate({ action: 'start' })}><Play />{t.visit.start}</Button>}
              {allows('RESUME') && <Button size="lg" disabled={busy} onClick={() => work.mutate({ action: 'resume' })}><Play />{t.visit.resume}</Button>}
              {allows('HOLD') && <Button size="lg" variant="secondary" disabled={busy} onClick={() => setDialog('hold')}>{t.visit.hold}</Button>}
              {allows('HAND_BACK') && <Button size="lg" variant="outline" disabled={busy} onClick={() => setDialog('hand-back')}>{t.visit.handBack}</Button>}
              {allows('CLOSE') && <Button size="lg" variant="outline" className="text-destructive" disabled={busy} onClick={() => setDialog('close')}>{t.visit.close}</Button>}
            </TaskProgress>
          </div>
          <div className="space-y-4">
            <TaskDecisionNotice task={task} />
            <TaskIntake task={task} />
            <VisitSection title={t.tasks.overview}>
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                      <UserRound aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 font-semibold wrap-anywhere">
                      <BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} />
                    </div>
                  </div>
                  {task.location?.commune && (
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                      <span>{[task.location.village, task.location.commune, task.location.district, task.location.province].filter(Boolean).map(area).join(' · ')}</span>
                    </p>
                  )}
                  {task.location?.line1 && <p className="text-sm">{task.location.line1}</p>}
                  <dl className="space-y-1 border-t pt-2 text-sm">
                    {[
                      [t.tasks.returnFrom, task.return.returnFrom ? countryName(task.return.returnFrom, locale) : t.tasks.notProvided],
                      [t.tasks.returnReason, task.return.returnReason ? label(t.visit.returnReasons, task.return.returnReason) : t.tasks.notProvided],
                    ].map(([title, value]) => (
                      <div key={title} className="flex flex-wrap justify-between gap-x-3">
                        <dt className="text-muted-foreground">{title}</dt><dd className="font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {(task.reason || task.recommendedAction) && (
                  <dl className="space-y-3 rounded-xl border bg-muted/40 p-3 text-sm">
                    {task.reason && <div><dt className="font-semibold">{t.tasks.reason}</dt><dd className="mt-0.5 text-muted-foreground">{task.reason}</dd></div>}
                    {task.recommendedAction && <div><dt className="font-semibold">{t.tasks.recommendation}</dt><dd className="mt-0.5">{task.recommendedAction}</dd></div>}
                  </dl>
                )}
              </div>
            </VisitSection>
            {task.submissions.length > 0 && ownsTask && <TaskSubmissions task={task} canResend={!!allows('RESEND_SUBMISSION')} />}
            {(editable || (ownsTask && !!task.visit?.submittedAt)) && (
              <VisitEditor task={task} editable={editable} write={write} work={work} onDirty={setDirty} />
            )}
          </div>
          {ownsTask && dialog && (
            <WorkDialog action={dialog} work={work} dirty={dirty} onClose={() => setDialog(null)} onHandBack={() => router.replace(paths.myTasks())} />
          )}
        </>
      )}
      {leaving && <ConfirmDialog title={t.visit.leaveTitle} confirmLabel={t.visit.leave} onClose={() => setLeaving(false)}
        onConfirm={() => router.push(paths.myTasks())}><p>{t.visit.discardDraft}</p></ConfirmDialog>}
    </>
  )
}

function WorkDialog({ action, work, dirty, onClose, onHandBack }: {
  action: DialogAction
  work: ReturnType<typeof useWorkTask>
  dirty: boolean
  onClose: () => void
  onHandBack: () => void
}) {
  const { t } = useI18n()
  const [selection, setSelection] = useState('')
  const [remarks, setRemarks] = useState('')
  const [duplicate, setDuplicate] = useState('')
  const heading = { hold: t.visit.hold, close: t.visit.close, 'hand-back': t.visit.handBack }[action]
  const icon = { hold: Pause, close: CircleX, 'hand-back': ArrowRightLeft }[action]
  const description = { hold: t.visit.holdDescription, close: t.visit.closeDescription, 'hand-back': t.visit.handBackDescription }[action]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!remarks.trim() || work.isPending) return
    let command: VisitTaskAction
    if (action === 'hold') {
      const holdReason = HOLD_REASONS.find((reason) => reason === selection)
      if (!holdReason) return
      command = { action, holdReason, remarks: remarks.trim() }
    } else if (action === 'close') {
      const outcome = CLOSE_OUTCOMES.find((value) => value === selection)
      if (!outcome) return
      command = { action, outcome, remarks: remarks.trim(), duplicateOfTaskNumber: outcome === 'DUPLICATE' ? duplicate.toUpperCase() : null }
    } else {
      command = { action, remarks: remarks.trim() }
    }
    work.mutate(command, { onSuccess: () => { onClose(); if (action === 'hand-back') onHandBack() } })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !work.isPending) onClose() }}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogIconHeading icon={icon} title={heading}
          description={<>{description} {dirty && action !== 'hold' && t.visit.discardDraft}</>} />
        <form onSubmit={submit} className="space-y-3">
          {action !== 'hand-back' && (
            <div className="space-y-1.5">
              <Label htmlFor="visit-action-selection">{action === 'hold' ? t.tasks.holdReason : t.tasks.outcome}</Label>
              <NativeSelect id="visit-action-selection" className="w-full" required value={selection} disabled={work.isPending} onChange={(event) => setSelection(event.target.value)}>
                <option value="">—</option>
                {action === 'hold' ? HOLD_REASONS.map((item) => <option key={item} value={item}>{t.visit.holdReasons[item]}</option>) :
                  CLOSE_OUTCOMES.map((item) => <option key={item} value={item}>{t.visit.closeOutcomes[item]}</option>)}
              </NativeSelect>
            </div>
          )}
          {action === 'close' && selection === 'DUPLICATE' && (
            <div className="space-y-1.5">
              <Label htmlFor="visit-original-task">{t.visit.originalTask}</Label>
              <Input id="visit-original-task" required pattern="[Tt][Ss][Kk]-[0-9]{8}" placeholder="TSK-00000001" value={duplicate} disabled={work.isPending} onChange={(event) => setDuplicate(event.target.value)} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="visit-action-remarks">{t.visit.remarks}</Label>
            <Textarea id="visit-action-remarks" required maxLength={1000} value={remarks} disabled={work.isPending} onChange={(event) => setRemarks(event.target.value)} />
          </div>
          {work.error && work.variables?.action === action && <ErrorState error={work.error} />}
          <DialogFooter>
            <Button size="lg" type="button" variant="outline" disabled={work.isPending} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="lg" type="submit" variant={action === 'hold' ? 'default' : 'destructive'} disabled={work.isPending || !remarks.trim()}>{work.isPending ? t.common.working : heading}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function TaskSubmissions({ task, canResend }: { task: TaskDetail; canResend: boolean }) {
  const { t, dateTime } = useI18n()
  const resend = useResendTaskSubmission(String(task.id))
  const [selected, setSelected] = useState<Submission | null>(null)

  return (
    <VisitSection title={t.nav.submissions}>
      <ul className="divide-y">
        {task.submissions.map((submission) => (
          <li key={submission.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{t.oversight.ministryNames[submission.ministry]}</p>
              <Badge variant={submission.status === 'FAILED' ? 'destructive' : 'secondary'}>{t.visit.submissionStatus[submission.status]}</Badge>
            </div>
            <p className="break-all font-mono text-xs text-muted-foreground">{submission.transactionId}</p>
            {submission.sentAt && <p className="text-xs text-muted-foreground">{dateTime(submission.sentAt)}</p>}
            {submission.response && <p className="break-words text-sm">{submission.response}</p>}
            {submission.lastError && <p className="break-words text-sm text-destructive">{submission.lastError}</p>}
            {canResend && submission.status === 'FAILED' && <Button variant="outline" disabled={resend.isPending} onClick={() => setSelected(submission)}>{t.oversight.resend}</Button>}
          </li>
        ))}
      </ul>
      {canResend && selected && <ConfirmDialog title={t.oversight.resendTitle(selected.ministry)} confirmLabel={t.oversight.resend} destructive={false}
        pending={resend.isPending} onClose={() => { if (!resend.isPending) setSelected(null) }}
        onConfirm={() => resend.mutate(selected.id, { onSettled: () => setSelected(null) })}>
        <p className="break-all font-mono">{selected.transactionId}</p>
      </ConfirmDialog>}
    </VisitSection>
  )
}
