'use client'

import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSearchParamsState } from '@/lib/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination, PriorityBadge, StatusBadge } from '@/components/common'
import { LocationPicker } from '@/components/LocationPicker'
import { StatusChangeDialog } from '@/components/StatusChangeDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth'
import { areaName, formatDateTime, humanize } from '@/lib/format'
import { useReferrals, useReferralStats } from '@/lib/queries'
import { REFERRAL_STATUSES, type ReferralStatus, type ReferralSummary } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ACTION_LABEL, isClosed, TRANSITIONS } from '@/lib/workflow'

const PAGE_SIZE = 20

export function ReferralsPage() {
  const { me, can } = useAuth()
  const router = useRouter()
  const [params, setParams] = useSearchParamsState()

  const status = (params.get('status') as ReferralStatus | null) ?? undefined
  const provinceCode = params.get('province') ?? undefined
  const districtCode = params.get('district') ?? undefined
  const communeCode = params.get('commune') ?? undefined
  const page = Number(params.get('page') ?? 0)

  const { data, isLoading, error, isFetching } = useReferrals({
    status,
    districtCode,
    communeCode,
    page,
    size: PAGE_SIZE,
  })
  const stats = useReferralStats({ districtCode, communeCode })
  const canUpdate = can('REFERRAL_UPDATE')
  const [moving, setMoving] = useState<{ referral: ReferralSummary; target: ReferralStatus } | null>(null)

  // Officers may only filter by communes they're assigned to (else 403 LOCATION_OUT_OF_SCOPE).
  const officerCommunes = useMemo(() => {
    const seen = new Map<string, string>()
    me?.villages.forEach((v) => seen.set(v.commune.code, `${v.commune.nameEn} · ${v.district.nameEn}`))
    return [...seen.entries()]
  }, [me])

  function update(next: Record<string, string | undefined>) {
    const merged = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value)
      else merged.delete(key)
    }
    if (!('page' in next)) merged.delete('page')
    setParams(merged)
  }

  return (
    <>
      <PageHeader
        title="Referrals"
        description={
          can('PERSON_DATA_VIEW')
            ? 'Households flagged for follow-up in your villages.'
            : 'All referrals. Personal data is masked for administrators.'
        }
      />

      <StatusTabs
        active={status}
        counts={stats.data?.byStatus}
        total={stats.data?.total}
        onSelect={(s) => update({ status: s })}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {can('REFERRAL_VIEW_ALL') ? (
          <LocationPicker
            value={{ provinceCode, districtCode, communeCode }}
            onChange={(v) => update({ province: v.provinceCode, district: v.districtCode, commune: v.communeCode })}
          />
        ) : (
          <NativeSelect value={communeCode ?? ''} onChange={(e) => update({ commune: e.target.value || undefined })}>
            <option value="">All my communes</option>
            {officerCommunes.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
        {isFetching && !isLoading && <span className="self-center text-xs text-muted-foreground">Updating…</span>}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : data && data.items.length === 0 ? (
        <EmptyState>No referrals match these filters.</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Referral</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Household</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Officer</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/referrals/${r.id}`)}>
                  <TableCell>
                    {/* The row click is a mouse shortcut; this link is what keyboards and screen readers use. */}
                    <Link href={`/referrals/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline focus-visible:underline focus-visible:outline-none">
                      {r.referralNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{humanize(r.type)}</TableCell>
                  <TableCell>
                    <PriorityBadge priority={r.priority} />
                  </TableCell>
                  <TableCell>
                    {canUpdate && !isClosed(r.status) ? (
                      // Stop row navigation: menu clicks bubble through the portal to the row.
                      <div onClick={(e) => e.stopPropagation()}>
                        <StatusMenu referral={r} onMove={(target) => setMoving({ referral: r, target })} />
                      </div>
                    ) : (
                      <StatusBadge status={r.status} />
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.householdReference ?? '—'}</TableCell>
                  <TableCell>
                    <div>{r.village ? areaName(r.village) : areaName(r.location.commune)}</div>
                    <div className="text-xs text-muted-foreground">
                      {areaName(r.location.district)}, {areaName(r.location.province)}
                    </div>
                  </TableCell>
                  <TableCell>{r.assignedOfficer?.fullName ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {data && data.totalItems > 0 && (
        <Pagination page={page} size={PAGE_SIZE} total={data.totalItems} onPage={(p) => update({ page: String(p) })} />
      )}

      {moving && <StatusChangeDialog referral={moving.referral} target={moving.target} onClose={() => setMoving(null)} />}
    </>
  )
}

/** One tab per status with its count for the current location filter; doubles as the status filter. */
function StatusTabs({
  active,
  counts,
  total,
  onSelect,
}: {
  active?: ReferralStatus
  counts?: Record<ReferralStatus, number>
  total?: number
  onSelect: (status: ReferralStatus | undefined) => void
}) {
  const tab = (key: ReferralStatus | undefined, label: string, count?: number) => (
    <button
      key={key ?? 'all'}
      type="button"
      role="tab"
      aria-selected={active === key}
      onClick={() => onSelect(key)}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm outline-none transition-colors',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50',
        active === key ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted',
      )}
    >
      {key && <span className={cn('size-2 rounded-full', STATUS_DOT[key])} aria-hidden />}
      {label}
      <span className={cn('tabular-nums', active === key ? 'opacity-80' : 'text-muted-foreground')}>{count ?? '·'}</span>
    </button>
  )
  return (
    <div role="tablist" aria-label="Filter by status" className="mb-3 flex gap-2 overflow-x-auto pb-1">
      {tab(undefined, 'All', total)}
      {REFERRAL_STATUSES.map((s) => tab(s, humanize(s), counts?.[s]))}
    </div>
  )
}

const STATUS_DOT: Record<ReferralStatus, string> = {
  PENDING_REVIEW: 'bg-amber-500',
  APPROVED: 'bg-sky-500',
  IN_ASSESSMENT: 'bg-indigo-500',
  VERIFICATION_REQUIRED: 'bg-orange-500',
  FOLLOW_UP_REQUIRED: 'bg-purple-500',
  RESOLVED: 'bg-emerald-500',
  REJECTED: 'bg-zinc-400',
}

/** The row's status badge as a menu of the moves the state machine allows from it. */
function StatusMenu({ referral, onMove }: { referral: ReferralSummary; onMove: (target: ReferralStatus) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex items-center gap-0.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        aria-label={`${humanize(referral.status)}. Change status of ${referral.referralNumber}`}
      >
        <StatusBadge status={referral.status} />
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {TRANSITIONS[referral.status].map((target) => (
            <DropdownMenuItem
              key={target}
              variant={target === 'REJECTED' ? 'destructive' : 'default'}
              onClick={() => onMove(target)}
            >
              <span className={cn('size-2 rounded-full', STATUS_DOT[target])} aria-hidden />
              {ACTION_LABEL[target]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
