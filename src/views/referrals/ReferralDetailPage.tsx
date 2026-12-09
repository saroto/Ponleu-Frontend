'use client'

import type { ReactNode } from 'react'
import { ArrowLeft, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BiName, ErrorState, PriorityBadge, StatusBadge, DocumentTitle } from '@/components/common'
import { EvidenceCard } from '@/components/referrals/Evidence'
import { ReferralActions } from '@/components/referrals/ReferralActions'
import { ReferralProgress } from '@/components/referrals/ReferralProgress'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { ROUTES } from '@/lib/access'
import { rememberedListUrl } from '@/lib/navigation'
import { useReferral } from '@/lib/queries'

export function ReferralDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  const { data: r, isLoading, error } = useReferral(id)
  const { t, label, area, date, dateTime } = useI18n()

  if (isLoading) return <Skeleton className="h-[480px]" />
  if (error || !r) return <ErrorState error={error ?? new Error(t.referral.notFound)} />

  return (
    <>
      <DocumentTitle title={r.referralNumber} />
      <Link href={rememberedListUrl(ROUTES.referrals.path)} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t.referral.back}
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{r.referralNumber}</h1>
        <PriorityBadge priority={r.priority} />
        <StatusBadge status={r.status} />
        {r.personDataMasked && (
          <Badge variant="outline" className="gap-1">
            <EyeOff className="size-3" /> {t.referral.masked}
          </Badge>
        )}
      </div>

      <div className="mb-6">
        <ReferralProgress referral={r} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{label(t.referralType, r.type)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-xs font-medium uppercase text-muted-foreground">{t.referral.whyReferred}</div>
                <p className="mt-1">{r.reason}</p>
              </div>
              <div className="rounded-md border-l-4 border-primary bg-muted/50 p-3">
                <div className="text-xs font-medium uppercase text-muted-foreground">{t.referral.recommended}</div>
                <p className="mt-1 font-medium">{r.recommendedAction}</p>
              </div>
              <div className="text-xs text-muted-foreground">
                {t.referral.decidedBy(r.ruleId, r.ruleVersion)}
              </div>
            </CardContent>
          </Card>

          <EvidenceCard referral={r} />

          <Card>
            <CardHeader>
              <CardTitle>{t.referral.linkedEvents(r.events.length)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {r.events.length === 0 && <p className="text-sm text-muted-foreground">{t.referral.noEvents}</p>}
              {r.events.map((e) => (
                <div key={`${e.sourceCode}-${e.sourceReference}`} className="rounded-md border p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <BiName en={e.personNameEn} kh={e.personNameKh} />
                    <div className="flex gap-1.5">
                      <Badge variant="secondary">{label(t.eventType, e.type)}</Badge>
                      <Badge variant="outline">{label(t.employment, e.employmentStatus)}</Badge>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
                    <Meta label={t.referral.eventDate}>{date(e.eventDate)}</Meta>
                    <Meta label={t.referral.source}>{e.sourceCode}</Meta>
                    <Meta label={t.referral.channel}>{label(t.channel, e.channel)}</Meta>
                    <Meta label={t.referral.personRef}>
                      <span className="font-mono">{e.personReference ?? '—'}</span>
                    </Meta>
                  </dl>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <ReferralActions referral={r} />

          <Card>
            <CardHeader>
              <CardTitle>{t.referral.details}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <Row label={t.referral.household}>
                  <span className="font-mono">{r.householdReference ?? '—'}</span>
                </Row>
                <Row label={t.referral.village}>{r.village ? <BiName en={r.village.nameEn} kh={r.village.nameKh} /> : '—'}</Row>
                <Row label={t.referral.commune}>
                  <BiName en={r.location.commune.nameEn} kh={r.location.commune.nameKh} />
                </Row>
                <Row label={t.referral.districtProvince}>
                  {area(r.location.district)}, {area(r.location.province)}
                </Row>
                <Row label={t.referral.assignedOfficer}>{r.assignedOfficer?.fullName ?? t.common.unassigned}</Row>
                <Row label={t.referral.baseline}>
                  {r.baselineAssessmentReference ?? '—'}
                  {r.baselineAssessmentDate && ` (${date(r.baselineAssessmentDate)})`}
                </Row>
                {r.resolutionReason && (
                  <Row label={t.referral.resolution}>
                    {label(t.resolutionReason, r.resolutionReason)} ({dateTime(r.resolvedAt)})
                  </Row>
                )}
                <Row label={t.referral.created}>{dateTime(r.createdAt)}</Row>
                <Row label={t.referral.updated}>{dateTime(r.updatedAt)}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.referral.history}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-4">
                {r.history.map((h, i) => (
                  <li key={i} className="text-sm">
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-primary" />
                    <div className="font-medium">
                      {label(t.historyAction, h.action)}
                      {h.newStatus && (
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          {h.previousStatus ? `${label(t.status, h.previousStatus)} → ` : '→ '}
                          {label(t.status, h.newStatus)}
                        </span>
                      )}
                    </div>
                    {h.remarks && <p className="text-muted-foreground">{h.remarks}</p>}
                    <div className="text-xs text-muted-foreground">
                      {dateTime(h.createdAt)} · {h.performedBy?.fullName ?? t.common.system}
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  )
}
