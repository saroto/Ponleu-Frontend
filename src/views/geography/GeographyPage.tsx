'use client'

import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Check, ChevronRight, Layers, Map, MapPin, Search, UserRound, type LucideIcon } from 'lucide-react'
import { BiName, ErrorState, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces } from '@/hook/geography'
import { useCommuneCoverage } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Area } from '@/types/geography'
import type { CommuneCoverage } from '@/types/user'
import { CommuneStaff } from './CommuneStaff'

export function GeographyPage() {
  const { t, area } = useI18n()
  const { can } = useAuth()
  const [selection, setSelection] = useState<{ province?: string; district?: string; commune?: string }>({})
  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(selection.province)
  const communes = useGeographyCommunes(selection.district)
  // Who covers each commune and how much open work it has. Admin only (COMMUNE_ASSIGN).
  const showStaff = can('COMMUNE_ASSIGN')
  const coverage = useCommuneCoverage(showStaff && selection.district ? selection.province : undefined, selection.district)
  const coverageOf = new globalThis.Map<string, CommuneCoverage>(coverage.data?.map((row) => [row.commune.code, row]))
  const selectedCoverage = selection.commune ? coverageOf.get(selection.commune) : undefined

  const province = provinces.data?.find(({ code }) => code === selection.province)
  const district = districts.data?.find(({ code }) => code === selection.district)

  return (
    <>
      <PageHeader title={t.nav.geography} />
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {selection.province && (
          <nav aria-label={t.geography.locationPath} className="border-b bg-muted/35 px-4 py-2 sm:px-5">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <li>
                <PathButton onClick={() => setSelection({})}>{t.geography.provinces}</PathButton>
              </li>
              <li className="flex min-w-0 items-center gap-2">
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                {selection.district ? (
                  <PathButton onClick={() => setSelection({ province: selection.province })}>
                    {province ? area(province) : selection.province}
                  </PathButton>
                ) : (
                  <span aria-current="location" className="font-medium">{province ? area(province) : selection.province}</span>
                )}
              </li>
              {selection.district && (
                <li className="flex min-w-0 items-center gap-2">
                  <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  <span aria-current="location" className="font-medium">{district ? area(district) : selection.district}</span>
                </li>
              )}
            </ol>
          </nav>
        )}
        <div className="grid divide-y lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <AreaPanel
            title={t.geography.provinces}
            icon={Map}
            query={provinces}
            selected={selection.province}
            onSelect={(code) => setSelection((current) => current.province === code ? current : { province: code })}
          />
          <AreaPanel
            key={`districts-${selection.province ?? ''}`}
            title={t.geography.districts}
            icon={Layers}
            prompt={selection.province ? undefined : t.geography.selectProvince}
            query={districts}
            selected={selection.district}
            onSelect={(code) => setSelection((current) => current.district === code ? current : { province: current.province, district: code })}
          />
          <AreaPanel
            key={`communes-${selection.district ?? ''}`}
            title={t.geography.communes}
            icon={MapPin}
            prompt={selection.district ? undefined : t.geography.selectDistrict}
            query={communes}
            selected={selection.commune}
            onSelect={showStaff ? (code) => setSelection((current) => ({ ...current, commune: code })) : undefined}
            meta={showStaff && coverage.data ? (code) => <CoverageMeta row={coverageOf.get(code)} /> : undefined}
          />
        </div>
      </div>
      {showStaff && selection.province && selection.district && (
        selectedCoverage ? (
          <CommuneStaff key={selectedCoverage.commune.code} coverage={selectedCoverage} provinceCode={selection.province} districtCode={selection.district} />
        ) : coverage.error ? (
          <div className="mt-6"><ErrorState error={coverage.error} /></div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">{t.geography.selectCommune}</p>
        )
      )}
    </>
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
  meta,
}: {
  title: string
  icon: LucideIcon
  prompt?: string
  query: UseQueryResult<Area[]>
  selected?: string
  onSelect?: (code: string) => void
  /** Extra line under each row's name, e.g. who covers the commune. */
  meta?: (code: string) => ReactNode
}) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const term = search.trim().normalize().toLowerCase()
  const areas = query.data ?? []
  const matches = term
    ? areas.filter((area) => [area.code, area.nameEn, area.nameKh].some((value) =>
      value?.normalize().toLowerCase().includes(term),
    ))
    : areas

  let content: ReactNode

  if (prompt) {
    content = <PanelMessage>{prompt}</PanelMessage>
  } else if (query.isError && !query.data) {
    content = (
      <div className="space-y-3 px-4 py-4">
        <div role="alert"><ErrorState error={query.error} /></div>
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
      <ul
        key={term}
        aria-label={title}
        tabIndex={onSelect ? undefined : 0}
        className="max-h-64 divide-y overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:max-h-none lg:overscroll-contain"
      >
        {matches.map(({ code, nameEn, nameKh }) => {
          const active = selected === code
          const rowClass = 'flex min-h-14 items-center gap-2 border-s-2 border-transparent px-4 py-2.5'
          const label = (
            <>
              <span className="min-w-0 flex-1 break-words">
                <span className="font-medium"><BiName en={nameEn} kh={nameKh} /></span>
                {meta?.(code)}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{code}</span>
            </>
          )
          return (
            <li key={code}>
              {onSelect ? (
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(code)}
                  className={cn(
                    rowClass,
                    'w-full text-left transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                    active && 'border-s-brand bg-brand-soft text-brand hover:bg-brand-soft',
                  )}
                >
                  {label}
                  {active ? (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  )}
                </button>
              ) : (
                <div className={rowClass}>{label}</div>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section className="flex min-w-0 flex-col text-sm lg:h-[clamp(24rem,60vh,36rem)]">
      <div className="space-y-3 border-b px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-brand" />
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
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
  return (
    <p className="grid min-h-24 flex-1 place-content-center px-5 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  )
}

/** Officers and open-task count under a commune's name. */
function CoverageMeta({ row }: { row?: CommuneCoverage }) {
  const { t } = useI18n()
  if (!row) return null
  const names = row.officers.map((officer) => officer.fullName).join(', ')
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal">
      <span className={cn('inline-flex min-w-0 items-center gap-1', row.officers.length ? 'text-foreground/80' : 'text-amber-700 dark:text-amber-300')}>
        <UserRound aria-hidden="true" className="size-3 shrink-0" />
        <span className="break-words">{names || t.geography.noOfficer}</span>
      </span>
      {row.openTasks > 0 && (
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-muted-foreground">{t.geography.openTasks(row.openTasks)}</span>
      )}
    </span>
  )
}
