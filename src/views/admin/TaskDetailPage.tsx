'use client'

import { Activity, ArrowLeft, ClipboardCheck, ClipboardList, House, MapPin, ScanLine, ShieldCheck, UserRound, UserRoundPlus, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { BiName, EmptyState, ErrorState } from '@/components/common'
import { TaskDecisionNotice } from '@/components/tasks/TaskDecisionNotice'
import { TaskHeader } from '@/components/tasks/TaskPageUI'
import { TaskProgress } from '@/components/tasks/TaskProgress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useTask } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { humanize } from '@/lib/format'
import type { TaskDetail } from '@/types/tasks'
import { TaskAssignmentDialog } from './TaskAssignmentDialog'

const displayCode = (value?: string | null) => value ? humanize(value) : '—'

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const params = useSearchParams()
  const listQuery = new URLSearchParams(params.get('from') ?? '').toString()
  return <TaskProfile key={id} id={id} backTo={paths.tasks(listQuery)} />
}

function TaskProfile({ id, backTo }: { id: string; backTo: string }) {
  const { can } = useAuth()
  const { t } = useI18n()
  const { data, isLoading, error } = useTask(id)
  const [assigning, setAssigning] = useState(false)
  const canAssign = can('TASK_ASSIGN') && data?.status !== 'COMPLETED'
  const adminHint = (task: TaskDetail) => {
    const hints = t.visit.progress.adminHint
    if (!task.assignedOfficer) return hints.UNASSIGNED
    return task.status === 'COMPLETED' ? null : hints[task.status](task.assignedOfficer.fullName)
  }

  return (
    <>
      <Link href={backTo} className="mb-4 inline-flex min-h-8 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft aria-hidden="true" className="size-4" /> {t.tasks.back}
      </Link>
      {isLoading ? <Skeleton className="h-96" /> : error || !data ? (
        <ErrorState error={error ?? new Error(t.errors.TASK_NOT_FOUND)} />
      ) : (
        <>
          <div className="mb-4">
            <TaskHeader task={data}>
              <Badge variant="outline" className="whitespace-normal"><ShieldCheck aria-hidden="true" /> {t.tasks.masked}</Badge>
            </TaskHeader>
          </div>
          <div className="mb-4">
            <TaskProgress task={data} hint={adminHint(data)}>
              {canAssign && <Button size="lg" onClick={() => setAssigning(true)}><UserRoundPlus aria-hidden="true" />{data.assignedOfficer ? t.tasks.reassign : t.tasks.assign}</Button>}
            </TaskProgress>
          </div>
          <TaskDetails task={data} />
          {canAssign && assigning && <TaskAssignmentDialog task={data} onClose={() => setAssigning(false)} />}
        </>
      )}
    </>
  )
}

function TaskDetails({ task }: { task: TaskDetail }) {
  const { t, area, label, date, dateTime } = useI18n()
  const person = task.personDataMasked ? task.representative : null
  const location = task.location
  const returned = task.return

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Section icon={ClipboardList} title={t.tasks.overview}>
        <Facts items={[
          [t.tasks.officer, task.assignedOfficer?.fullName ?? t.common.unassigned],
          [t.tasks.unassignedReason, label(t.oversight.waitingReasons, task.unassignedReason)],
          [t.tasks.outcome, displayCode(task.outcome)],
          [t.tasks.holdReason, displayCode(task.holdReason)],
          [t.jobs.col.created, dateTime(task.createdAt)],
          [t.tasks.updated, dateTime(task.updatedAt)],
          [t.jobs.col.completed, dateTime(task.finishedAt)],
          [t.tasks.previous, task.previousTaskNumber],
        ]} />
        <TaskDecisionNotice task={task} />
        <Facts items={[
          [t.tasks.rule, task.ruleCode],
          [t.tasks.reason, task.reason],
          [t.tasks.recommendation, task.recommendedAction],
        ]} />
      </Section>

      <Section icon={UserRound} title={t.tasks.representative}>
        {person && <p className="text-sm font-medium"><BiName en={person.fullNameEn} kh={person.fullNameKh} /></p>}
        <Facts items={[
          [t.tasks.record, returned.mlvtRecordId],
          [t.tasks.nationalId, person?.nationalId],
          [t.tasks.phone, person?.phone],
          [t.tasks.age, person?.age],
          [t.tasks.sex, person?.sex],
          [t.tasks.returnDate, date(returned.returnDate)],
          [t.tasks.returnFrom, returned.returnFrom],
          [t.tasks.returnReason, displayCode(returned.returnReason)],
          [t.tasks.employment, label(t.employment, returned.employmentStatus)],
          [t.tasks.linkedRecords, task.linkedRecordIds.join(', ')],
        ]} />
      </Section>

      <Section icon={MapPin} title={t.tasks.location}>
        <Facts items={[
          [t.location.province, area(location?.province)],
          [t.location.district, area(location?.district)],
          [t.location.commune, area(location?.commune)],
          [t.location.village, area(location?.village)],
          [t.tasks.reportedCommune, location?.reportedCommuneCode],
        ]} />
      </Section>

      <Section icon={ScanLine} title={t.tasks.match}>
        <Facts items={[
          [t.tasks.match, label(t.tasks.matches, task.matchResult)],
          [t.tasks.differences, task.differingFields.map(humanize).join(', ')],
        ]} />
        {task.matchEvidence.length > 0 && (
          <dl className="divide-y rounded-lg border px-3 text-sm">
            {task.matchEvidence.map(({ field, result }) => (
              <div key={field} className="flex items-center justify-between gap-2 py-2">
                <dt>{humanize(field)}</dt><dd><Badge variant="outline">{displayCode(result)}</Badge></dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      <Household task={task} />

      <Section icon={ClipboardCheck} title={t.tasks.visit}>
        {task.visit ? <Facts items={[
          [t.tasks.visitSaved, dateTime(task.visit.savedAt)],
          [t.tasks.visitSubmitted, dateTime(task.visit.submittedAt)],
          [t.tasks.photo, task.visit.hasPhoto ? t.tasks.attached : t.tasks.missing],
        ]} /> : <EmptyState>{t.tasks.noVisit}</EmptyState>}
        {task.submissions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">{t.nav.submissions}</h3>
            <ul className="divide-y rounded-lg border px-3">
              {task.submissions.map((submission) => (
                <li key={submission.id} className="space-y-1 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{submission.ministry}</span>
                    <Badge variant={submission.status === 'FAILED' ? 'destructive' : 'secondary'}>{displayCode(submission.status)}</Badge>
                  </div>
                  <p className="break-all font-mono text-xs text-muted-foreground">{submission.transactionId}</p>
                  {submission.sentAt && <p className="text-xs text-muted-foreground">{dateTime(submission.sentAt)}</p>}
                  {submission.lastError && <p className="break-words text-destructive">{submission.lastError}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section icon={Activity} title={t.tasks.activity} className="lg:col-span-2">
        {task.activities.length === 0 ? <EmptyState>{t.tasks.noActivity}</EmptyState> : (
          <ol className="ms-1.5 space-y-4 border-s border-brand/25">
            {task.activities.map((activity, index) => (
              <li key={`${activity.createdAt}:${activity.action}:${index}`} className="relative ps-5">
                <span aria-hidden="true" className="absolute top-4 -start-1.5 size-3 rounded-full border-2 border-card bg-brand" />
                <div className="space-y-1 rounded-xl border bg-muted/30 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="font-semibold">{displayCode(activity.action)}</p>
                    <time className="text-xs text-muted-foreground" dateTime={activity.createdAt}>{dateTime(activity.createdAt)}</time>
                  </div>
                  <p className="text-xs text-muted-foreground">{activity.performedBy?.fullName ?? t.common.system}
                    {activity.fromStatus && activity.toStatus && ` · ${label(t.oversight.ticketStatus, activity.fromStatus)} → ${label(t.oversight.ticketStatus, activity.toStatus)}`}
                  </p>
                  {activity.remarks && <p className="wrap-anywhere">{activity.remarks}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </div>
  )
}

function Household({ task }: { task: TaskDetail }) {
  const { t, date } = useI18n()
  const household = task.household
  return (
    <Section icon={House} title={t.tasks.household}>
      {!household ? <EmptyState>{t.tasks.noHousehold}</EmptyState> : (
        <>
          <Facts items={[
            [t.tasks.householdId, household.householdId],
            [t.tasks.registration, displayCode(household.registrationStatus)],
            [t.tasks.members, household.size],
            [t.tasks.householdFlags, household.flags.map(humanize).join(', ')],
            [t.tasks.equityCard, [household.equityCard?.status, household.equityCard?.level].filter(Boolean).map(displayCode).join(' · ')],
            [t.tasks.cardExpires, date(household.equityCard?.expiresOn)],
            [t.tasks.assessment, household.assessment?.reference ?? displayCode(household.assessment?.status)],
            [t.tasks.lastAssessed, date(household.assessment?.lastAssessedOn)],
          ]} />
          {task.personDataMasked && household.members.length > 0 && (
            <ul className="divide-y rounded-lg border px-3">
              {household.members.map((member, index) => (
                <li key={index} className="py-2 text-sm">
                  <BiName en={member.fullNameEn} kh={member.fullNameKh} />
                  <p className="text-xs text-muted-foreground">{[member.relationshipToHead ? displayCode(member.relationshipToHead) : null, member.nationalId].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  )
}

function Section({ icon: Icon, title, children, className }: { icon: LucideIcon; title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader className="border-b">
        <CardTitle>
          <h2 className="flex items-center gap-2.5">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-brand" /> {title}
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  )
}

function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 py-2 first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium wrap-anywhere">{value === '' ? '—' : value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
