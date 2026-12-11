'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardList, House, Info, MapPin, SearchX, UserX, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { rememberListUrl, useSearchParamsState } from '@/lib/navigation'
import { EmptyState, NativeSelect, PageHeader, Pagination, StatusBadge } from '@/components/common'
import { QueryState, TableSkeleton } from '@/components/states'
import { LocationPicker } from '@/components/LocationPicker'
import { StatusChangeDialog } from '@/components/referrals/StatusChangeDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hook/auth'
import { useI18n, useNow } from '@/i18n'
import { paths, ROUTES } from '@/lib/access'
import { STATUS_DOT } from '@/lib/format'
import { useReferrals, useReferralStats } from '@/lib/queries'
import { REFERRAL_STATUSES, type Priority, type ReferralStatus, type ReferralSummary } from '@/types/referrals'
import { cn } from '@/lib/utils'
import { isClosed, TRANSITIONS } from '@/lib/workflow'

const PAGE_SIZE = 20

export function ReferralsPage() {
  const { me, can } = useAuth()
  const { t, area, areaBoth } = useI18n()
  const router = useRouter()
  const [params, setParams] = useSearchParamsState()

  const status = (params.get('status') as ReferralStatus | null) ?? undefined
  const provinceCode = params.get('province') ?? undefined
  const districtCode = params.get('district') ?? undefined
  const communeCode = params.get('commune') ?? undefined
  const page = Number(params.get('page') ?? 0)
  const filtered = !!(status || provinceCode || districtCode || communeCode)

  const referrals = useReferrals({
    status,
    districtCode,
    communeCode,
    page,
    size: PAGE_SIZE,
  })
  const stats = useReferralStats({ districtCode, communeCode })
  const canUpdate = can('REFERRAL_UPDATE')
  const [moving, setMoving] = useState<{ referral: ReferralSummary; target: ReferralStatus } | null>(null)
  const open = (r: ReferralSummary) => router.push(paths.referral(r.id))

  // "Back to referrals" on the detail page returns to these filters.
  const search = params.toString()
  useEffect(() => rememberListUrl(ROUTES.referrals.path, search), [search])

  // Officers may only filter by communes they're assigned to (else 403 LOCATION_OUT_OF_SCOPE).
  const officerCommunes = useMemo(() => {
    const seen = new Map<string, string>()
    me?.villages.forEach((v) => seen.set(v.commune.code, `${areaBoth(v.commune)} · ${area(v.district)}`))
    return [...seen.entries()]
  }, [me, area, areaBoth])

  function update(next: Record<string, string | undefined>) {
    const merged = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value)
      else merged.delete(key)
    }
    if (!('page' in next)) merged.delete('page')
    setParams(merged)
  }
  const clearFilters = () => setParams(new URLSearchParams())

  const rowProps = {
    meId: me?.user.id,
    statusAction: (r: ReferralSummary, className?: string) =>
      canUpdate && !isClosed(r.status) ? (
        // Stop row navigation: menu clicks bubble through the portal to the row.
        <div onClick={(e) => e.stopPropagation()}>
          <StatusMenu referral={r} className={className} onMove={(target) => setMoving({ referral: r, target })} />
        </div>
      ) : null,
  }

  return (
    <>
      <PageHeader
        title={t.referrals.title}
        icon={ClipboardList}
        description={can('PERSON_DATA_VIEW') ? t.referrals.descOfficer : t.referrals.descAdmin}
      />

      <StatusTabs
        active={status}
        counts={stats.data?.byStatus}
        total={stats.data?.total}
        onSelect={(s) => update({ status: s })}
      />

      {/* What the selected status means and what to do about it. */}
      {status && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border bg-background px-3.5 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>
            <span className="font-medium">{t.status[status]}:</span>{' '}
            <span className="text-muted-foreground">{t.progress.hint[status]}</span>
          </p>
        </div>
      )}

      {/* Location filter, result count and the refresh indicator. */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <MapPin className="size-4" aria-hidden />
          {t.referrals.whereLabel}
        </span>
        {can('REFERRAL_VIEW_ALL') ? (
          <LocationPicker
            className="grid min-w-0 flex-1 gap-2 sm:max-w-2xl sm:grid-cols-3"
            value={{ provinceCode, districtCode, communeCode }}
            onChange={(v) => update({ province: v.provinceCode, district: v.districtCode, commune: v.communeCode })}
          />
        ) : (
          <NativeSelect
            className="w-full sm:w-auto sm:max-w-sm sm:min-w-64"
            value={communeCode ?? ''}
            onChange={(e) => update({ commune: e.target.value || undefined })}
          >
            <option value="">{t.referrals.allMyCommunes}</option>
            {officerCommunes.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
        <div className="flex items-center justify-between gap-3 sm:ml-auto sm:shrink-0">
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="-ml-2 sm:ml-0">
              <X /> {t.referrals.clearFilters}
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums" aria-live="polite">
            {referrals.isFetching && !referrals.isPending
              ? t.common.updating
              : referrals.data
                ? t.referrals.count(referrals.data.totalItems)
                : null}
          </span>
        </div>
      </div>

      <QueryState
        query={referrals}
        loading={<TableSkeleton rows={8} columns={6} />}
        isEmpty={(d) => d.items.length === 0}
        empty={
          page > 0 ? (
            <EmptyState
              icon={ClipboardList}
              action={
                <Button variant="outline" size="sm" onClick={() => update({ page: undefined })}>
                  {t.state.firstPage}
                </Button>
              }
            >
              {t.state.pageEmpty}
            </EmptyState>
          ) : filtered ? (
            <EmptyState
              icon={SearchX}
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {t.referrals.clearFilters}
                </Button>
              }
            >
              {t.referrals.noMatch}
            </EmptyState>
          ) : (
            <EmptyState icon={ClipboardList}>
              {can('REFERRAL_VIEW_ALL') ? t.dashboard.noReferrals : t.dashboard.noReferralsOfficer}
            </EmptyState>
          )
        }
      >
        {(data) => (
          <>
            {/* Narrow spaces: one card per referral, everything visible without sideways scrolling. */}
            <div className="@container">
              <ul className="grid gap-2 @xl:grid-cols-2 @4xl:hidden">
                {data.items.map((r) => (
                  <ReferralCard key={r.id} referral={r} onOpen={() => open(r)} {...rowProps} />
                ))}
              </ul>
              <div className="hidden overflow-hidden rounded-xl border bg-card shadow-xs @4xl:block">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-5">{t.referrals.col.referral}</TableHead>
                      <TableHead>{t.referrals.col.location}</TableHead>
                      <TableHead>{t.referrals.col.priority}</TableHead>
                      <TableHead>{t.referrals.col.status}</TableHead>
                      <TableHead>{t.referrals.col.assignedTo}</TableHead>
                      <TableHead>{t.referrals.col.created}</TableHead>
                      <TableHead className="pr-4">
                        <span className="sr-only">{t.referrals.actions}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((r) => (
                      <ReferralRow key={r.id} referral={r} onOpen={() => open(r)} {...rowProps} />
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
            {data.totalItems > PAGE_SIZE && (
              <Pagination page={page} size={PAGE_SIZE} total={data.totalItems} onPage={(p) => update({ page: String(p) })} />
            )}
          </>
        )}
      </QueryState>

      {moving && <StatusChangeDialog referral={moving.referral} target={moving.target} onClose={() => setMoving(null)} />}
    </>
  )
}

/** Solid priority colours: a dot in the priority column and an edge on urgent/high rows. */
const PRIORITY_DOT: Record<Priority, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-blue-500',
  LOW: 'bg-zinc-400',
}
const PRIORITY_EDGE: Partial<Record<Priority, string>> = {
  URGENT: 'shadow-[inset_3px_0_0_var(--color-red-500)]',
  HIGH: 'shadow-[inset_3px_0_0_var(--color-orange-400)]',
}

interface RowProps {
  referral: ReferralSummary
  meId?: number
  onOpen: () => void
  /** The "Update status" menu, or nothing when the user can't or the referral is closed. */
  statusAction: (r: ReferralSummary, className?: string) => ReactNode
}

/** What the referral is about first; its number and household reference underneath. */
function ReferralTitle({ referral: r }: { referral: ReferralSummary }) {
  const { t, label } = useI18n()
  return (
    <div className="min-w-0">
      {/* The row click is a mouse shortcut; this link is what keyboards and screen readers use. */}
      <Link
        href={paths.referral(r.id)}
        onClick={(e) => e.stopPropagation()}
        className="touch-target font-medium hover:underline focus-visible:underline focus-visible:outline-none"
      >
        {label(t.referralType, r.type)}
      </Link>
      <div className="mt-0.5 flex items-center gap-2 font-mono text-xs whitespace-nowrap text-muted-foreground">
        <span>{r.referralNumber}</span>
        {r.householdReference && (
          <span className="inline-flex items-center gap-1" title={t.referrals.col.household}>
            <House className="size-3" aria-hidden />
            <span className="sr-only">{t.referrals.col.household}</span>
            {r.householdReference}
          </span>
        )}
      </div>
    </div>
  )
}

function PriorityLabel({ priority }: { priority: Priority }) {
  const { t, label } = useI18n()
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', priority === 'URGENT' && 'font-medium text-red-700 dark:text-red-400')}>
      <span className={cn('size-2 rounded-full', PRIORITY_DOT[priority])} aria-hidden />
      {label(t.priority, priority)}
    </span>
  )
}

function ReferralRow({ referral: r, meId, onOpen, statusAction }: RowProps) {
  const { area } = useI18n()
  return (
    <TableRow className={cn('group cursor-pointer', PRIORITY_EDGE[r.priority])} onClick={onOpen}>
      <TableCell className="py-3 pl-5 whitespace-normal">
        <ReferralTitle referral={r} />
      </TableCell>
      <TableCell className="max-w-56">
        <div className="truncate">{area(r.village ?? r.location.commune)}</div>
        <div className="truncate text-xs text-muted-foreground" title={`${area(r.location.district)}, ${area(r.location.province)}`}>
          {area(r.location.district)}, {area(r.location.province)}
        </div>
      </TableCell>
      <TableCell>
        <PriorityLabel priority={r.priority} />
      </TableCell>
      <TableCell>
        <StatusBadge status={r.status} />
      </TableCell>
      <TableCell>
        <OfficerName referral={r} meId={meId} />
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">
        <Age iso={r.createdAt} />
      </TableCell>
      <TableCell className="pr-4">
        <div className="flex items-center justify-end gap-1">
          {statusAction(
            r,
            'border-transparent bg-transparent text-muted-foreground group-hover:border-border group-hover:bg-background group-hover:text-foreground aria-expanded:border-border aria-expanded:text-foreground dark:border-transparent dark:bg-transparent dark:group-hover:border-input dark:group-hover:bg-input/30',
          )}
          <ChevronRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
        </div>
      </TableCell>
    </TableRow>
  )
}

function ReferralCard({ referral: r, meId, onOpen, statusAction }: RowProps) {
  const { area } = useI18n()
  return (
    <li
      className={cn(
        'cursor-pointer space-y-2.5 rounded-xl border bg-card p-3.5 text-sm shadow-xs transition-colors hover:border-foreground/20',
        PRIORITY_EDGE[r.priority],
      )}
      onClick={onOpen}
    >
      <div className="flex items-start justify-between gap-2">
        <ReferralTitle referral={r} />
        <PriorityLabel priority={r.priority} />
      </div>
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <MapPin className="size-3.5 shrink-0" />
        <span className="truncate">
          {area(r.village ?? r.location.commune)}, {area(r.location.district)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={r.status} />
        <span className="text-xs text-muted-foreground">
          <Age iso={r.createdAt} />
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
        <OfficerName referral={r} meId={meId} />
        {statusAction(r)}
      </div>
    </li>
  )
}

/** "You" for the signed-in officer's own referrals; "Unassigned" is flagged, since someone has to pick it up. */
function OfficerName({ referral, meId }: { referral: ReferralSummary; meId?: number }) {
  const { t } = useI18n()
  const officer = referral.assignedOfficer
  if (!officer)
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-amber-700 dark:text-amber-400">
        <UserX className="size-3.5" aria-hidden />
        {t.common.unassigned}
      </span>
    )
  const mine = officer.id === meId
  const initials = officer.fullName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden
        className={cn(
          'grid size-6 place-items-center rounded-full text-[0.65rem] font-semibold',
          mine ? 'bg-brand text-brand-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        {initials}
      </span>
      <span className={cn(mine && 'font-medium')}>{mine ? t.referrals.you : officer.fullName}</span>
    </span>
  )
}

/** How long ago, with the exact time on hover: age matters more than the date when triaging. */
function Age({ iso }: { iso: string }) {
  const { ago, dateTime } = useI18n()
  const now = useNow()
  return (
    <time dateTime={iso} title={dateTime(iso)}>
      {ago(iso, now)}
    </time>
  )
}

/**
 * One tab per status with its count for the current location filter; doubles as the status filter.
 * Grouped into open and closed, in workflow order, so the bar reads as the referral's journey.
 * Always one line: it scrolls sideways on narrow screens instead of wrapping.
 */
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
  const { t } = useI18n()
  const tab = (key: ReferralStatus | undefined, label: string, count?: number) => (
    <button
      key={key ?? 'all'}
      type="button"
      role="tab"
      aria-selected={active === key}
      onClick={() => onSelect(key)}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-sm whitespace-nowrap outline-none transition-colors',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50',
        active === key
          ? 'bg-background font-medium text-foreground shadow-sm ring-1 ring-foreground/10'
          : 'hover:bg-background/60',
        // Empty statuses stay clickable but fade back, so the ones with work stand out.
        active !== key && count === 0 && 'text-muted-foreground',
      )}
    >
      {key && (
        <span
          className={cn('size-2 rounded-full', STATUS_DOT[key], active !== key && count === 0 && 'opacity-50')}
          aria-hidden
        />
      )}
      {label}
      <span
        className={cn(
          'rounded-full text-center text-xs tabular-nums',
          // Only counts with work get a pill; zeros are plain text, which also keeps the bar short.
          active === key ? 'min-w-5 bg-brand px-1.5 text-brand-foreground' : count ? 'min-w-5 bg-foreground/10 px-1.5' : 'text-muted-foreground',
        )}
      >
        {count ?? '·'}
      </span>
    </button>
  )
  const divider = <span className="mx-1 h-5 w-px shrink-0 bg-foreground/15" aria-hidden />
  const group = (label: string) => (
    <span className="shrink-0 px-1 text-xs font-medium whitespace-nowrap text-muted-foreground" aria-hidden>
      {label}
    </span>
  )

  // One line that scrolls sideways when it doesn't fit, with a fade and an arrow on each side that has
  // more statuses hidden. The selected status is kept in view (e.g. when opened from a link).
  const scroller = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ before: false, after: false })
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const measure = () =>
      setMore({ before: el.scrollLeft > 1, after: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 })
    // Watch the tabs too: their width changes without the bar resizing (web font loading, language
    // switch, counts arriving). Observing also measures once.
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    for (const child of el.children) resize.observe(child)
    el.addEventListener('scroll', measure, { passive: true })
    return () => {
      resize.disconnect()
      el.removeEventListener('scroll', measure)
    }
  }, [])
  useEffect(() => {
    const el = scroller.current
    const selected = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!el || !selected) return
    const start = selected.offsetLeft - 32
    const end = selected.offsetLeft + selected.offsetWidth + 32
    if (start < el.scrollLeft) el.scrollTo({ left: start })
    else if (end > el.scrollLeft + el.clientWidth) el.scrollTo({ left: end - el.clientWidth })
  }, [active])
  const page = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.7, behavior: 'smooth' })
  // Mouse users get arrows; keyboard users reach every tab with Tab, touch users swipe.
  const arrow = (dir: 1 | -1, show: boolean) => (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={() => page(dir)}
      className={cn(
        'absolute inset-y-1 z-10 flex w-10 items-center text-muted-foreground transition-opacity hover:text-foreground',
        dir === -1
          ? 'left-1 justify-start bg-linear-to-r from-muted from-40% to-transparent pl-1'
          : 'right-1 justify-end bg-linear-to-l from-muted from-40% to-transparent pr-1',
        show ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      {dir === -1 ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
    </button>
  )
  return (
    <div className="relative mb-3 rounded-xl bg-muted p-1">
      {arrow(-1, more.before)}
      <div
        ref={scroller}
        role="tablist"
        aria-label={t.referrals.filterByStatus}
        className="scrollbar-none relative flex items-center gap-0.5 overflow-x-auto"
      >
        {tab(undefined, t.referrals.all, total)}
        {divider}
        {group(t.referrals.openGroup)}
        {OPEN_STATUSES.map((s) => tab(s, t.status[s], counts?.[s]))}
        {divider}
        {group(t.referrals.closedGroup)}
        {CLOSED_STATUSES.map((s) => tab(s, t.status[s], counts?.[s]))}
      </div>
      {arrow(1, more.after)}
    </div>
  )
}

const OPEN_STATUSES = REFERRAL_STATUSES.filter((s) => !isClosed(s))
const CLOSED_STATUSES = REFERRAL_STATUSES.filter(isClosed)

/** "Update status": a menu of the moves the state machine allows from it. */
function StatusMenu({
  referral,
  onMove,
  className,
}: {
  referral: ReferralSummary
  onMove: (target: ReferralStatus) => void
  className?: string
}) {
  const { t, moveLabel } = useI18n()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="sm" className={className} />}
        aria-label={t.referrals.changeStatusOf(t.status[referral.status], referral.referralNumber)}
      >
        {t.referrals.updateStatus}
        <ChevronDown className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.referrals.moveTo}</DropdownMenuLabel>
          {TRANSITIONS[referral.status].map((target) => (
            <DropdownMenuItem
              key={target}
              variant={target === 'REJECTED' ? 'destructive' : 'default'}
              onClick={() => onMove(target)}
            >
              <span className={cn('size-2 rounded-full', STATUS_DOT[target])} aria-hidden />
              {moveLabel(referral.status, target)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
