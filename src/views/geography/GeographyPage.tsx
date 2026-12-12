'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Check, ChevronRight, Layers, Map, MapPin, Search, Users, X, type LucideIcon } from 'lucide-react'
import { BiName, ErrorState, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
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
  const { t, area, locale } = useI18n()
  const { can } = useAuth()
  const [selection, setSelection] = useState<{ province?: string; district?: string }>({})
  const [selectedCommune, setSelectedCommune] = useState<Area | null>(null)
  const communeTrigger = useRef<HTMLButtonElement | null>(null)
  const activeHeading = useRef<HTMLHeadingElement | null>(null)
  const level = selection.district ? 'communes' : selection.province ? 'districts' : 'provinces'
  const previousLevel = useRef(level)

  useEffect(() => {
    if (previousLevel.current !== level && !window.matchMedia('(min-width: 64rem)').matches) activeHeading.current?.focus()
    previousLevel.current = level
  }, [level])
  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(selection.province)
  const communes = useGeographyCommunes(selection.district)
  // Who covers each commune and how much open work it has. Admin only (COMMUNE_ASSIGN).
  const showStaff = can('COMMUNE_ASSIGN')
  const coverage = useCommuneCoverage(showStaff && selection.district ? selection.province : undefined, selection.district)
  const coverageOf = new globalThis.Map<string, CommuneCoverage>(coverage.data?.map((row) => [row.commune.code, row]))
  const selectedCoverage = selectedCommune ? coverageOf.get(selectedCommune.code) : undefined

  const province = provinces.data?.find(({ code }) => code === selection.province)
  const district = districts.data?.find(({ code }) => code === selection.district)
  const otherCommuneName = selectedCommune && (locale === 'km' ? selectedCommune.nameEn : selectedCommune.nameKh)

  return (
    <>
      <PageHeader title={t.nav.geography} description={t.geography.description} />
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {selection.province && (
          <nav aria-label={t.geography.locationPath} className="border-b bg-brand-soft/45 px-4 py-2 sm:px-5">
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
        <div className="grid lg:grid-cols-3 lg:divide-x">
          <AreaPanel
            title={t.geography.provinces}
            icon={Map}
            activeLevel={level === 'provinces'}
            headingRef={level === 'provinces' ? activeHeading : undefined}
            query={provinces}
            selected={selection.province}
            onSelect={(code) => setSelection((current) => current.province === code ? current : { province: code })}
          />
          <AreaPanel
            key={`districts-${selection.province ?? ''}`}
            title={t.geography.districts}
            icon={Layers}
            activeLevel={level === 'districts'}
            headingRef={level === 'districts' ? activeHeading : undefined}
            prompt={selection.province ? undefined : t.geography.selectProvince}
            query={districts}
            selected={selection.district}
            onSelect={(code) => setSelection((current) => current.district === code ? current : { province: current.province, district: code })}
          />
          <AreaPanel
            key={`communes-${selection.district ?? ''}`}
            title={t.geography.communes}
            icon={MapPin}
            activeLevel={level === 'communes'}
            headingRef={level === 'communes' ? activeHeading : undefined}
            prompt={selection.district ? undefined : t.geography.selectDistrict}
            query={communes}
            selected={selectedCommune?.code}
            opensDetails
            onSelect={(code, trigger) => {
              const commune = communes.data?.find((item) => item.code === code)
              if (!commune) return
              communeTrigger.current = trigger
              setSelectedCommune(commune)
            }}
            meta={showStaff && coverage.data ? (code) => <CoverageMeta row={coverageOf.get(code)} /> : undefined}
          />
        </div>
      </div>
      {selectedCommune && (
        <Dialog open onOpenChange={(open) => { if (!open) setSelectedCommune(null) }}>
          <DialogContent placement="right" className="max-w-xl gap-6" finalFocus={communeTrigger}>
            <DialogIconHeading icon={MapPin} title={area(selectedCommune)} description={<>
              {otherCommuneName && otherCommuneName !== area(selectedCommune) && <span className="mb-1 block font-medium">{otherCommuneName}</span>}
              {[district && area(district), province && area(province)].filter(Boolean).join(' · ')}
              <span className="mt-1 block font-mono text-xs">{selectedCommune.code}</span>
            </>} />
            {showStaff && selection.province && selection.district && (
              selectedCoverage ? (
                <CommuneStaff key={selectedCoverage.commune.code} coverage={selectedCoverage}
                  provinceCode={selection.province} districtCode={selection.district} />
              ) : coverage.isError ? (
                <div className="space-y-2">
                  <ErrorState error={coverage.error} />
                  <Button variant="outline" size="sm" disabled={coverage.isFetching} onClick={() => void coverage.refetch()}>
                    {t.geography.retry}
                  </Button>
                </div>
              ) : coverage.isPending ? (
                <div role="status" className="space-y-2">
                  <span className="sr-only">{t.geography.loadingCoverage}</span>
                  <Skeleton className="h-12" />
                  <Skeleton className="h-24" />
                </div>
              ) : <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{t.geography.noCoverage}</p>
            )}
            <DialogFooter className="-mx-5 mt-auto -mb-5 rounded-none px-5">
              <DialogClose render={<Button variant="outline" size="lg" />}>{t.common.done}</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
  activeLevel,
  headingRef,
  opensDetails,
  query,
  selected,
  onSelect,
  meta,
}: {
  title: string
  icon: LucideIcon
  prompt?: string
  activeLevel: boolean
  headingRef?: RefObject<HTMLHeadingElement | null>
  opensDetails?: boolean
  query: UseQueryResult<Area[]>
  selected?: string
  onSelect: (code: string, trigger: HTMLButtonElement) => void
  /** Extra line under each row's name, e.g. who covers the commune. */
  meta?: (code: string) => ReactNode
}) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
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
              <button
                type="button"
                aria-pressed={opensDetails ? undefined : active}
                aria-haspopup={opensDetails ? 'dialog' : undefined}
                onClick={(event) => onSelect(code, event.currentTarget)}
                className={cn(
                  rowClass,
                  'w-full text-start transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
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
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section className={cn('min-w-0 flex-col text-sm lg:flex lg:h-[clamp(24rem,60vh,36rem)]', activeLevel ? 'flex' : 'hidden')}>
      <div className="space-y-3 border-b px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <h2 ref={headingRef} tabIndex={-1} className="text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring">{title}</h2>
        </div>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchInput}
            type="search"
            aria-label={t.geography.searchLabel(title)}
            placeholder={t.geography.searchPlaceholder}
            disabled={!!prompt || !areas.length}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-9 ps-8 pe-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {search && (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t.geography.clearSearch}
              className="absolute end-1 top-1/2 -translate-y-1/2"
              onClick={() => { setSearch(''); searchInput.current?.focus() }}>
              <X aria-hidden="true" />
            </Button>
          )}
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

/** Coverage counts under a commune’s name. */
function CoverageMeta({ row }: { row?: CommuneCoverage }) {
  const { t } = useI18n()
  if (!row) return null
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-normal">
      <Badge variant={row.officers.length === 0 && row.openTasks > 0 ? 'destructive' : 'outline'}>
        <Users aria-hidden="true" />
        {row.officers.length ? t.geography.officers(row.officers.length) : t.geography.noOfficer}
      </Badge>
      {row.openTasks > 0 && <Badge variant="secondary">{t.geography.openTasks(row.openTasks)}</Badge>}
    </span>
  )
}
