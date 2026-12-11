'use client'

import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Check, ChevronRight, Layers, Map, MapPin, Search, type LucideIcon } from 'lucide-react'
import { BiName, ErrorState, PageHeader } from '@/components/common'
import { OFFLINE_ERROR } from '@/components/states'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces } from '@/hook/geography'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Area } from '@/types/geography'

export function GeographyPage() {
  const { t, area } = useI18n()
  const [selection, setSelection] = useState<{ province?: string; district?: string }>({})
  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(selection.province)
  const communes = useGeographyCommunes(selection.district)

  const province = provinces.data?.find(({ code }) => code === selection.province)
  const district = districts.data?.find(({ code }) => code === selection.district)

  return (
    <>
      <PageHeader title={t.nav.geography} description={t.geography.desc} icon={Map} />
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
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
            onSelect={(code) => setSelection((current) => ({ ...current, district: code }))}
          />
          <AreaPanel
            key={`communes-${selection.district ?? ''}`}
            title={t.geography.communes}
            icon={MapPin}
            prompt={selection.district ? undefined : t.geography.selectDistrict}
            query={communes}
          />
        </div>
      </div>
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
}: {
  title: string
  icon: LucideIcon
  prompt?: string
  query: UseQueryResult<Area[]>
  selected?: string
  onSelect?: (code: string) => void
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
  } else if ((query.isError || query.fetchStatus === 'paused') && !query.data) {
    content = (
      <div className="px-4 py-4">
        <ErrorState
          error={query.isError ? query.error : OFFLINE_ERROR}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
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
              <span className="min-w-0 flex-1 break-words font-medium">
                <BiName en={nameEn} kh={nameKh} />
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
