'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import type { UseQueryResult } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronRight,
  ClipboardList,
  Layers,
  Map,
  MapPin,
  Search,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { BiName, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces } from '@/hook/geography'
import { useCommuneCoverage } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { useSearchParamsState } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import type { Area } from '@/types/geography'
import type { CommuneCoverage } from '@/types/user'

/** Tasks that still need work: the Tasks page filter for "open". */
const OPEN_TASKS = 'status=PENDING,IN_PROGRESS,ON_HOLD'

/** Who covers a place, summed over its communes. */
interface Coverage {
  communes: CommuneCoverage[]
  covered: number
  openTasks: number
  officers: { id: number; fullName: string; username: string; communes: number; openTasks: number }[]
}

function summarize(communes: CommuneCoverage[]): Coverage {
  const officers = new globalThis.Map<number, Coverage['officers'][number]>()
  for (const c of communes)
    for (const o of c.officers) {
      const entry = officers.get(o.id) ?? { id: o.id, fullName: o.fullName, username: o.username, communes: 0, openTasks: 0 }
      entry.communes += 1
      entry.openTasks = o.openTasks // the officer's total across all their communes, the same in every row
      officers.set(o.id, entry)
    }
  return {
    communes,
    covered: communes.filter((c) => c.officers.length > 0).length,
    openTasks: communes.reduce((sum, c) => sum + c.openTasks, 0),
    officers: [...officers.values()].sort((a, b) => b.openTasks - a.openTasks || a.fullName.localeCompare(b.fullName)),
  }
}

/** Area codes nest: province 2 digits, district 4, commune 6, each starting with its parent's code. */
function readSelection(params: URLSearchParams) {
  const code = (key: string, digits: number) => {
    const value = params.get(key)
    return value && new RegExp(`^\\d{${digits}}$`).test(value) ? value : undefined
  }
  const province = code('province', 2)
  const district = province && code('district', 4)?.startsWith(province) ? code('district', 4) : undefined
  const commune = district && code('commune', 6)?.startsWith(district) ? code('commune', 6) : undefined
  return { province, district, commune }
}

/**
 * Browse the country province → district → commune, and see who works in the selected place: for
 * admins, the officers covering it with their open tasks, and the communes nobody covers yet; for
 * officers, which places are theirs. The selection lives in the URL, so Back and shared links work.
 */
export function GeographyPage() {
  const { t, area } = useI18n()
  const { me, can } = useAuth()
  const [params, setParams] = useSearchParamsState()
  const selection = readSelection(params)
  const select = (next: { province?: string; district?: string; commune?: string }) =>
    setParams(new URLSearchParams(Object.entries(next).filter((entry): entry is [string, string] => !!entry[1])))

  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(selection.province)
  const communes = useGeographyCommunes(selection.district)
  const province = provinces.data?.find(({ code }) => code === selection.province)
  const district = districts.data?.find(({ code }) => code === selection.district)
  const commune = communes.data?.find(({ code }) => code === selection.commune)

  // Officer coverage needs COMMUNE_ASSIGN (admins). It is loaded per district: one small request.
  const seesCoverage = can('COMMUNE_ASSIGN')
  const coverage = useCommuneCoverage(seesCoverage && selection.district ? selection.province : undefined, selection.district)
  const coverageByCommune = useMemo(
    () => new globalThis.Map(coverage.data?.map((c) => [c.commune.code, c] as const)),
    [coverage.data],
  )

  // Officers: the places they work in, at every level, so they can find their own area.
  const mine = useMemo(() => {
    // The backend's /auth/me lists the officer's communes; the older village-based profile (still
    // used by the mock API) lists villages, each of which carries its commune.
    const own =
      me?.communes ??
      [...new globalThis.Map((me?.villages ?? []).map((v) => [v.commune.code, { province: v.province, district: v.district, commune: v.commune }])).values()]
    return {
      list: own,
      provinces: new Set(own.map((c) => c.province.code)),
      districts: new Set(own.map((c) => c.district.code)),
      communes: new Set(own.map((c) => c.commune.code)),
    }
  }, [me])
  const yours = <YourAreaTag />

  // On phones the details sit below three stacked lists: after picking a commune, bring them into view.
  const details = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = details.current
    const stacked = window.matchMedia('(max-width: 1023px)').matches // below lg the lists stack
    if (selection.commune && el && stacked && el.getBoundingClientRect().top > window.innerHeight * 0.6)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selection.commune])

  return (
    <>
      <PageHeader title={t.nav.geography} description={seesCoverage ? t.geography.descAdmin : t.geography.descOfficer} />
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {selection.province && (
          <nav aria-label={t.geography.locationPath} className="border-b bg-muted/35 px-4 py-2 sm:px-5">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <li>
                <PathButton onClick={() => select({})}>{t.geography.provinces}</PathButton>
              </li>
              <Crumb
                label={province ? area(province) : selection.province}
                onClick={selection.district ? () => select({ province: selection.province }) : undefined}
              />
              {selection.district && (
                <Crumb
                  label={district ? area(district) : selection.district}
                  onClick={selection.commune ? () => select({ province: selection.province, district: selection.district }) : undefined}
                />
              )}
              {selection.commune && <Crumb label={commune ? area(commune) : selection.commune} />}
            </ol>
          </nav>
        )}
        <div className="grid divide-y lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <AreaPanel
            title={t.geography.provinces}
            icon={Map}
            query={provinces}
            selected={selection.province}
            onSelect={(code) => code !== selection.province && select({ province: code })}
            aside={(code) => (mine.provinces.has(code) ? yours : null)}
          />
          <AreaPanel
            key={`districts-${selection.province ?? ''}`}
            title={t.geography.districts}
            icon={Layers}
            prompt={selection.province ? undefined : t.geography.selectProvince}
            query={districts}
            selected={selection.district}
            onSelect={(code) => code !== selection.district && select({ province: selection.province, district: code })}
            aside={(code) => (mine.districts.has(code) ? yours : null)}
          />
          <AreaPanel
            key={`communes-${selection.district ?? ''}`}
            title={t.geography.communes}
            icon={MapPin}
            prompt={selection.district ? undefined : t.geography.selectDistrict}
            query={communes}
            selected={selection.commune}
            onSelect={(code) =>
              select({ province: selection.province, district: selection.district, commune: code === selection.commune ? undefined : code })
            }
            aside={(code) =>
              seesCoverage ? (
                <CoverageHint coverage={coverageByCommune.get(code)} loading={coverage.isPending} />
              ) : mine.communes.has(code) ? (
                yours
              ) : null
            }
          />
        </div>
      </div>

      <section ref={details} aria-live="polite" className="mt-6 scroll-mt-24">
        {!selection.province ? (
          <Overview officerCommunes={seesCoverage ? [] : mine.list} onPick={select} />
        ) : !selection.district ? (
          <Place icon={Map} level={t.location.province} name={province}>
            {seesCoverage ? (
              <>
                <Hint>{t.geography.pickDistrict}</Hint>
                {can('TASK_VIEW_ALL') && (
                  <LinkRow href={paths.tasks(`provinceCode=${selection.province}&${OPEN_TASKS}`)} icon={ClipboardList}>
                    {t.geography.openTasksHere}
                  </LinkRow>
                )}
              </>
            ) : (
              <OfficerPlace inArea={mine.provinces.has(selection.province)} />
            )}
          </Place>
        ) : !seesCoverage ? (
          <Place icon={selection.commune ? MapPin : Layers} level={selection.commune ? t.location.commune : t.location.district} name={selection.commune ? commune : district}>
            <OfficerPlace inArea={selection.commune ? mine.communes.has(selection.commune) : mine.districts.has(selection.district)} />
          </Place>
        ) : coverage.isError && !coverage.data ? (
          <div className="space-y-3">
            <ErrorState error={coverage.error} />
            <Button variant="outline" size="sm" disabled={coverage.isFetching} onClick={() => void coverage.refetch()}>
              {t.geography.retry}
            </Button>
          </div>
        ) : !coverage.data ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : selection.commune ? (
          <Place icon={MapPin} level={t.location.commune} name={commune}>
            <CoverageDetails
              coverage={summarize(coverage.data.filter((c) => c.commune.code === selection.commune))}
              tasksQuery={`communeCode=${selection.commune}`}
              single
            />
          </Place>
        ) : (
          <Place icon={Layers} level={t.location.district} name={district}>
            <CoverageDetails
              coverage={summarize(coverage.data)}
              tasksQuery={`districtCode=${selection.district}`}
              onPickCommune={(code) => select({ province: selection.province, district: selection.district, commune: code })}
            />
          </Place>
        )}
      </section>
    </>
  )
}

/** Nothing picked yet: what the page is for, and an officer's own communes as shortcuts. */
function Overview({
  officerCommunes,
  onPick,
}: {
  officerCommunes: { province: Area; district: Area; commune: Area }[]
  onPick: (next: { province: string; district: string; commune: string }) => void
}) {
  const { t, area } = useI18n()
  return (
    <div className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
      <p>{officerCommunes.length ? t.geography.startOfficer : t.geography.start}</p>
      {officerCommunes.length > 0 && (
        <div className="mt-4">
          <h2 className="mb-2 text-xs font-medium text-foreground">{t.geography.yourCommunes}</h2>
          <ul className="flex flex-wrap gap-2">
            {officerCommunes.map((c) => (
              <li key={c.commune.code}>
                <button
                  type="button"
                  onClick={() => onPick({ province: c.province.code, district: c.district.code, commune: c.commune.code })}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-foreground transition-colors hover:border-brand hover:text-brand focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <MapPin aria-hidden className="size-3.5" />
                  {area(c.commune)}
                  <span className="text-xs text-muted-foreground">{area(c.district)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** The selected place: its name and level, then what we know about it. */
function Place({ icon: Icon, level, name, children }: { icon: LucideIcon; level: string; name?: Area; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b px-5 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
          <Icon aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{level}</div>
          <h2 className="text-lg font-semibold">{name ? <BiName en={name.nameEn} kh={name.nameKh} /> : <Skeleton className="h-6 w-40" />}</h2>
        </div>
        {name && <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">{name.code}</span>}
      </header>
      <div className="space-y-5 p-5">{children}</div>
    </div>
  )
}

/** Who covers a district or commune, its open work, and the gaps. */
function CoverageDetails({
  coverage,
  tasksQuery,
  single,
  onPickCommune,
}: {
  coverage: Coverage
  /** Tasks page filter for this place. */
  tasksQuery: string
  /** One commune rather than a district. */
  single?: boolean
  onPickCommune?: (code: string) => void
}) {
  const { t, area } = useI18n()
  const { can } = useAuth()
  const seeTasks = can('TASK_VIEW_ALL')
  const uncovered = coverage.communes.filter((c) => c.officers.length === 0)

  return (
    <>
      <dl className={cn('grid gap-3', single ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')}>
        {!single && <Stat label={t.geography.statCommunes} value={coverage.communes.length} />}
        {!single && (
          <Stat
            label={t.geography.statCovered}
            value={`${coverage.covered} / ${coverage.communes.length}`}
            tone={uncovered.length ? 'warn' : undefined}
          />
        )}
        <Stat label={t.geography.statOfficers} value={coverage.officers.length} tone={single && !coverage.officers.length ? 'warn' : undefined} />
        <Stat label={t.geography.statOpenTasks} value={coverage.openTasks} />
      </dl>

      {single && coverage.officers.length === 0 && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <div>
            <p>{t.geography.noOfficerHere}</p>
            {can('USER_VIEW') && (
              <Link href={paths.users()} className="mt-1 inline-flex items-center gap-1 font-medium underline underline-offset-2">
                {t.geography.assignOnUsers} <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      {coverage.officers.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">{t.geography.officersHere}</h3>
          <ul className="divide-y rounded-xl border">
            {coverage.officers.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  <UserRound aria-hidden className="size-4" />
                </span>
                <div className="min-w-40 flex-1">
                  {can('USER_VIEW') ? (
                    <Link href={paths.user(o.id)} className="font-medium hover:underline">
                      {o.fullName}
                    </Link>
                  ) : (
                    <span className="font-medium">{o.fullName}</span>
                  )}
                  <div className="font-mono text-xs text-muted-foreground">{o.username}</div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  {!single && <span>{t.geography.communesCount(o.communes)}</span>}
                  {seeTasks ? (
                    <Link
                      href={paths.tasks(`assignee=${o.id}&${OPEN_TASKS}`)}
                      className="font-medium text-foreground tabular-nums hover:underline"
                    >
                      {t.geography.openTasksOverall(o.openTasks)}
                    </Link>
                  ) : (
                    <span className="tabular-nums">{t.geography.openTasksOverall(o.openTasks)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!single && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">{t.geography.uncoveredTitle}</h3>
          {uncovered.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Check aria-hidden className="size-4 text-brand" /> {t.geography.allCovered}
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {uncovered.map((c) => (
                <li key={c.commune.code}>
                  <button
                    type="button"
                    onClick={() => onPickCommune?.(c.commune.code)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm text-amber-900 transition-colors hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200 dark:hover:bg-amber-900"
                  >
                    {area(c.commune)}
                    {c.openTasks > 0 && <span className="text-xs tabular-nums opacity-80">· {t.geography.openTasksCount(c.openTasks)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {seeTasks && (
        <LinkRow href={paths.tasks(`${tasksQuery}&${OPEN_TASKS}`)} icon={ClipboardList}>
          {t.geography.openTasksHere}
        </LinkRow>
      )}
    </>
  )
}

/** For officers, who can't see coverage: is this place theirs? */
function OfficerPlace({ inArea }: { inArea: boolean }) {
  const { t } = useI18n()
  const { can } = useAuth()
  return inArea ? (
    <>
      <p className="flex items-center gap-2 text-sm">
        <Check aria-hidden className="size-4 text-brand" /> {t.geography.youWorkHere}
      </p>
      {can('TASK_WORK') && (
        <LinkRow href={paths.myTasks()} icon={ClipboardList}>
          {t.geography.openMyTasks}
        </LinkRow>
      )}
    </>
  ) : (
    <Hint>{t.geography.notYourArea}</Hint>
  )
}

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warn' }) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        tone === 'warn' && 'border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/40',
      )}
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function LinkRow({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline">
      <Icon aria-hidden className="size-4" />
      {children}
      <ArrowUpRight aria-hidden className="size-3.5" />
    </Link>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}

/** Compact coverage in the commune list: officers and open tasks, or a warning when nobody covers it. */
function CoverageHint({ coverage, loading }: { coverage?: CommuneCoverage; loading: boolean }) {
  const { t } = useI18n()
  if (!coverage) return loading ? <Skeleton className="h-4 w-12" /> : null
  if (coverage.officers.length === 0)
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
        <AlertTriangle aria-hidden className="size-3" />
        {t.geography.noOfficer}
      </span>
    )
  return (
    <span className="inline-flex shrink-0 items-center gap-2.5 text-xs text-muted-foreground tabular-nums">
      <span className="inline-flex items-center gap-1" title={t.geography.officersCount(coverage.officers.length)}>
        <Users aria-hidden className="size-3.5" />
        {coverage.officers.length}
        <span className="sr-only">{t.geography.officersCount(coverage.officers.length)}</span>
      </span>
      <span className="inline-flex items-center gap-1" title={t.geography.openTasksCount(coverage.openTasks)}>
        <ClipboardList aria-hidden className="size-3.5" />
        {coverage.openTasks}
        <span className="sr-only">{t.geography.openTasksCount(coverage.openTasks)}</span>
      </span>
    </span>
  )
}

function YourAreaTag() {
  const { t } = useI18n()
  return (
    <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">{t.geography.yourArea}</span>
  )
}

function Crumb({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      {onClick ? (
        <PathButton onClick={onClick}>{label}</PathButton>
      ) : (
        <span aria-current="location" className="font-medium">
          {label}
        </span>
      )}
    </li>
  )
}

function PathButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="min-h-8 rounded-md px-1 text-left text-muted-foreground hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function AreaPanel({
  title,
  icon: Icon,
  prompt,
  query,
  selected,
  onSelect,
  aside,
}: {
  title: string
  icon: LucideIcon
  prompt?: string
  query: UseQueryResult<Area[]>
  selected?: string
  onSelect: (code: string) => void
  /** Extra information on a row, e.g. coverage or "Your area". */
  aside?: (code: string) => ReactNode
}) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const term = search.trim().normalize().toLowerCase()
  const areas = query.data ?? []
  const matches = term
    ? areas.filter((area) => [area.code, area.nameEn, area.nameKh].some((value) => value?.normalize().toLowerCase().includes(term)))
    : areas

  let content: ReactNode

  if (prompt) {
    content = <PanelMessage>{prompt}</PanelMessage>
  } else if (query.isError && !query.data) {
    content = (
      <div className="space-y-3 px-4 py-4">
        <div role="alert">
          <ErrorState error={query.error} />
        </div>
        <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {t.geography.retry}
        </Button>
      </div>
    )
  } else if (query.isPending) {
    content = (
      <div role="status" className="space-y-3 px-4 py-4">
        <span className="sr-only">{t.geography.loading}</span>
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    )
  } else if (!matches.length) {
    content = <PanelMessage>{term ? t.geography.noMatches : t.geography.empty}</PanelMessage>
  } else {
    content = (
      <ul key={term} aria-label={title} className="max-h-64 divide-y overflow-y-auto lg:max-h-none lg:overscroll-contain">
        {matches.map(({ code, nameEn, nameKh }) => {
          const active = selected === code
          return (
            <li key={code}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(code)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-2 border-s-2 border-transparent px-4 py-2.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  active && 'border-s-brand bg-brand-soft text-brand hover:bg-brand-soft',
                )}
              >
                <span className="min-w-0 flex-1 font-medium break-words">
                  <BiName en={nameEn} kh={nameKh} />
                </span>
                {aside?.(code)}
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{code}</span>
                {active ? (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section className="flex min-w-0 flex-col text-sm lg:h-[clamp(20rem,50vh,32rem)]">
      <div className="space-y-3 border-b px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-brand" />
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t.geography.searchLabel(title)}
            placeholder={t.geography.searchPlaceholder}
            disabled={!!prompt || !areas.length}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-9 ps-8"
          />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{content}</div>
      <div
        aria-live="polite"
        className={cn('min-h-9 border-t bg-muted/25 px-4 py-2 text-xs text-muted-foreground', !query.data && 'hidden lg:block')}
      >
        {query.data && !prompt ? t.geography.resultCount(matches.length, areas.length) : null}
      </div>
    </section>
  )
}

function PanelMessage({ children }: { children: ReactNode }) {
  return <p className="grid min-h-24 flex-1 place-content-center px-5 py-6 text-center text-sm text-muted-foreground">{children}</p>
}
