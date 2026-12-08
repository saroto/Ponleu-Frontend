'use client'

import type { ReactNode } from 'react'
import { ArrowLeft, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BiName, ErrorState, PriorityBadge, StatusBadge } from '@/components/common'
import { EvidenceCard } from '@/components/Evidence'
import { ReferralActions } from '@/components/ReferralActions'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { areaName, formatDate, formatDateTime, humanize } from '@/lib/format'
import { useReferral } from '@/lib/queries'

export function ReferralDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  const { data: r, isLoading, error } = useReferral(id)

  if (isLoading) return <Skeleton className="h-[480px]" />
  if (error || !r) return <ErrorState error={error ?? new Error('Referral not found')} />

  return (
    <>
      <Link href="/referrals" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to referrals
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{r.referralNumber}</h1>
        <PriorityBadge priority={r.priority} />
        <StatusBadge status={r.status} />
        {r.personDataMasked && (
          <Badge variant="outline" className="gap-1">
            <EyeOff className="size-3" /> Personal data masked
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{humanize(r.type)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-xs font-medium uppercase text-muted-foreground">Why this was referred</div>
                <p className="mt-1">{r.reason}</p>
              </div>
              <div className="rounded-md border-l-4 border-primary bg-muted/50 p-3">
                <div className="text-xs font-medium uppercase text-muted-foreground">Recommended action</div>
                <p className="mt-1 font-medium">{r.recommendedAction}</p>
              </div>
              <div className="text-xs text-muted-foreground">
                Decided by rule {r.ruleId} v{r.ruleVersion}
              </div>
            </CardContent>
          </Card>

          <EvidenceCard referral={r} />

          <Card>
            <CardHeader>
              <CardTitle>Linked events ({r.events.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {r.events.length === 0 && <p className="text-sm text-muted-foreground">No linked events.</p>}
              {r.events.map((e) => (
                <div key={`${e.sourceCode}-${e.sourceReference}`} className="rounded-md border p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <BiName en={e.personNameEn} kh={e.personNameKh} />
                    <div className="flex gap-1.5">
                      <Badge variant="secondary">{humanize(e.type)}</Badge>
                      <Badge variant="outline">{humanize(e.employmentStatus)}</Badge>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
                    <Meta label="Event date">{formatDate(e.eventDate)}</Meta>
                    <Meta label="Source">{e.sourceCode}</Meta>
                    <Meta label="Channel">{humanize(e.channel)}</Meta>
                    <Meta label="Person ref">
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
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <Row label="Household">
                  <span className="font-mono">{r.householdReference ?? '—'}</span>
                </Row>
                <Row label="Village">{r.village ? <BiName en={r.village.nameEn} kh={r.village.nameKh} /> : '—'}</Row>
                <Row label="Commune">
                  <BiName en={r.location.commune.nameEn} kh={r.location.commune.nameKh} />
                </Row>
                <Row label="District / Province">
                  {areaName(r.location.district)}, {areaName(r.location.province)}
                </Row>
                <Row label="Assigned officer">{r.assignedOfficer?.fullName ?? 'Unassigned'}</Row>
                <Row label="Baseline assessment">
                  {r.baselineAssessmentReference ?? '—'}
                  {r.baselineAssessmentDate && ` (${formatDate(r.baselineAssessmentDate)})`}
                </Row>
                {r.resolutionReason && (
                  <Row label="Resolution">
                    {humanize(r.resolutionReason)} ({formatDateTime(r.resolvedAt)})
                  </Row>
                )}
                <Row label="Created">{formatDateTime(r.createdAt)}</Row>
                <Row label="Updated">{formatDateTime(r.updatedAt)}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-4">
                {r.history.map((h, i) => (
                  <li key={i} className="text-sm">
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-primary" />
                    <div className="font-medium">
                      {humanize(h.action)}
                      {h.newStatus && (
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          {h.previousStatus ? `${humanize(h.previousStatus)} → ` : '→ '}
                          {humanize(h.newStatus)}
                        </span>
                      )}
                    </div>
                    {h.remarks && <p className="text-muted-foreground">{h.remarks}</p>}
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(h.createdAt)} · {h.performedBy?.fullName ?? 'System'}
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
