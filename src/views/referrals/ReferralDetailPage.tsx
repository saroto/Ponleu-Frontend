'use client'

import type { ReactNode } from 'react'
import { ArrowLeft, EyeOff, Info, Lightbulb, Link2, ListChecks, History, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BiName, ErrorState, PriorityBadge, StatusBadge, DocumentTitle } from '@/components/common'
import { DetailSkeleton, OFFLINE_ERROR, StaleBanner } from '@/components/states'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { isGone } from '@/lib/errors'
import { EvidenceCard } from '@/components/referrals/Evidence'
import { AssignedOfficer, CommentForm } from '@/components/referrals/ReferralActions'
import { ReferralProgress } from '@/components/referrals/ReferralProgress'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { ROUTES } from '@/lib/access'
import { rememberedListUrl } from '@/lib/navigation'
import { useReferral } from '@/lib/queries'
import { STATUS_DOT } from '@/lib/format'
import { cn } from '@/lib/utils'

export function ReferralDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  const validId = Number.isSafeInteger(id) && id > 0
  const query = useReferral(id, { enabled: validId })
  const { data: r } = query
  const { t, label, area, date, dateTime } = useI18n()
  const { can } = useAuth()
  const canComment = can('REFERRAL_UPDATE')
  const listUrl = rememberedListUrl(ROUTES.referrals.path)
  const back = (
    <Button render={<Link href={listUrl} />} nativeButton={false} variant="outline" size="sm">
      <ArrowLeft /> {t.referral.back}
    </Button>
  )

  // /referrals/abc can never exist: say "not found" without asking the server.
  if (!validId) return <ErrorState variant="page" error={new ApiError(404, 'REFERRAL_NOT_FOUND', t.referral.notFound)} action={back} />
  if (!r || (query.isError && isGone(query.error))) {
    if (query.isError || query.fetchStatus === 'paused')
      return (
        <>
          <DocumentTitle title={t.referral.notFound} />
          <ErrorState
            variant="page"
            error={query.isError ? query.error : OFFLINE_ERROR}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
            action={back}
          />
        </>
      )
    return <DetailSkeleton />
  }

  return (
    <>
      <DocumentTitle title={r.referralNumber} />
      {query.isError && (
        <StaleBanner error={query.error} updatedAt={query.dataUpdatedAt} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      )}
      <Link
        href={listUrl}
        className="touch-target mb-4 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" /> {t.referral.back}
      </Link>

      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{r.referralNumber}</h1>
          <PriorityBadge priority={r.priority} />
          <StatusBadge status={r.status} />
          {r.personDataMasked && (
            <Badge variant="outline" className="gap-1">
              <EyeOff className="size-3" /> {t.referral.masked}
            </Badge>
          )}
        </div>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{label(t.referralType, r.type)}</span>
          <span aria-hidden className="max-sm:hidden">
            ·
          </span>
          <span className="inline-flex items-start gap-1 max-sm:basis-full">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {area(r.village ?? r.location.commune)}, {area(r.location.district)}, {area(r.location.province)}
          </span>
        </p>
      </div>

      <div className="mb-6">
        <ReferralProgress referral={r} />
      </div>

      {/*
        One grid so that phones read: why → details → evidence → events → activity. On wide screens (xl, so the column is wide enough for side-by-side rows)
        Details moves to a sticky right column beside the rest.
      */}
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 font-semibold">
              <ListChecks className="size-4 text-brand" aria-hidden />
              {label(t.referralType, r.type)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <SectionLabel>{t.referral.whyReferred}</SectionLabel>
              <p className="mt-1 text-pretty">{r.reason}</p>
            </div>
            <div className="flex gap-3 rounded-lg border border-brand/20 bg-brand-soft/60 p-3.5">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <div>
                <SectionLabel>{t.referral.recommended}</SectionLabel>
                <p className="mt-1 font-medium text-pretty">{r.recommendedAction}</p>
              </div>
            </div>
            <div className="text-xs text-muted-foreground">{t.referral.decidedBy(r.ruleId, r.ruleVersion)}</div>
          </CardContent>
        </Card>

        <aside className="xl:sticky xl:top-20 xl:col-start-3 xl:row-span-4 xl:row-start-1">
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <Info className="size-4 text-brand" aria-hidden />
                {t.referral.details}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="@container divide-y text-sm">
                <Row label={t.referral.assignedOfficer}>
                  <AssignedOfficer referral={r} />
                </Row>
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
                <Row label={t.referral.baseline}>
                  {r.baselineAssessmentReference ? (
                    <>
                      <span className="font-mono">{r.baselineAssessmentReference}</span>
                      {r.baselineAssessmentDate && <div className="text-xs text-muted-foreground">{date(r.baselineAssessmentDate)}</div>}
                    </>
                  ) : (
                    '—'
                  )}
                </Row>
                {r.resolutionReason && (
                  <Row label={t.referral.resolution}>
                    {label(t.resolutionReason, r.resolutionReason)}
                    <div className="text-xs text-muted-foreground">{dateTime(r.resolvedAt)}</div>
                  </Row>
                )}
                <Row label={t.referral.created}>{dateTime(r.createdAt)}</Row>
                <Row label={t.referral.updated}>{dateTime(r.updatedAt)}</Row>
              </dl>
            </CardContent>
          </Card>
        </aside>

        <EvidenceCard referral={r} className="xl:col-span-2" />

        <Card className="xl:col-span-2">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 font-semibold">
              <Link2 className="size-4 text-brand" aria-hidden />
              {t.referral.linkedEvents(r.events.length)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {r.events.length === 0 && <p className="text-sm text-muted-foreground">{t.referral.noEvents}</p>}
            {r.events.map((e) => (
              <div key={`${e.sourceCode}-${e.sourceReference}`} className="rounded-lg border bg-muted/20 p-3.5 text-sm">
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
        <Card className="xl:col-span-2">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 font-semibold">
              <History className="size-4 text-brand" aria-hidden />
              {t.referral.history}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {r.history.length === 0 && <p className="text-sm text-muted-foreground">{t.referral.noHistory}</p>}
            <ol className="relative ml-1 space-y-5 border-l pl-5 empty:hidden">
              {r.history.map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-card',
                      h.newStatus ? STATUS_DOT[h.newStatus] : 'bg-muted-foreground/50',
                    )}
                  />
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
                  {h.remarks && <p className="mt-1 rounded-md bg-muted/50 px-2.5 py-1.5 text-muted-foreground">{h.remarks}</p>}
                  <div className="mt-1 text-xs text-muted-foreground">
                    {dateTime(h.createdAt)} · {h.performedBy?.fullName ?? t.common.system}
                  </div>
                </li>
              ))}
            </ol>
            {canComment && (
              <div className="border-t pt-5">
                <CommentForm referralId={r.id} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{children}</div>
}

/** A label and its value side by side: compact enough to keep the Details card short. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2.5 first:pt-0 last:pb-0 @xl:grid-cols-[12rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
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
