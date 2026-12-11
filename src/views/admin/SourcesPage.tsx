'use client'

import { AlertTriangle, CheckCircle2, CircleSlash, Clock, Database, RefreshCw } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/common'
import { CardGridSkeleton, QueryState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hook/auth'
import { useI18n, useNow } from '@/i18n'
import { useSources, useSyncSource } from '@/lib/queries'
import { cn } from '@/lib/utils'
import type { SourceStatus } from '@/types/sources'

type Health = 'healthy' | 'failing' | 'inactive'

const HEALTH: Record<Health, { icon: typeof CheckCircle2; tile: string; badge: string }> = {
  healthy: {
    icon: CheckCircle2,
    tile: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    badge: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  },
  failing: {
    icon: AlertTriangle,
    tile: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    badge: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  },
  inactive: {
    icon: CircleSlash,
    tile: 'bg-muted text-muted-foreground',
    badge: 'bg-muted text-muted-foreground',
  },
}

const healthOf = (s: SourceStatus): Health =>
  !s.active ? 'inactive' : s.checkpoints.some((c) => c.consecutiveFailures > 0) ? 'failing' : 'healthy'

export function SourcesPage() {
  const { can } = useAuth()
  const { t } = useI18n()
  const sources = useSources()

  return (
    <>
      <PageHeader title={t.sources.title} description={t.sources.desc} icon={Database} />

      {/* Polls every 10 s: a failed poll keeps the last good cards on screen under a "couldn't refresh" banner. */}
      <QueryState
        query={sources}
        loading={<CardGridSkeleton count={4} />}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState icon={Database}>{t.sources.none}</EmptyState>}
      >
        {(data) => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {data.map((s) => (
              <SourceCard key={s.code} source={s} canSync={can('SOURCE_SYNC')} />
            ))}
          </div>
        )}
      </QueryState>
    </>
  )
}

function SourceCard({ source: s, canSync }: { source: SourceStatus; canSync: boolean }) {
  const { t, label, dateTime, ago } = useI18n()
  const now = useNow()
  const sync = useSyncSource()
  const health = healthOf(s)
  const { icon: HealthIcon, tile, badge } = HEALTH[health]
  const pullable = s.mode === 'PULL' || s.mode === 'PULL_AND_PUSH'
  const syncing = sync.isPending && sync.variables === s.code

  return (
    <Card className={cn(health === 'failing' && 'ring-red-300 dark:ring-red-900')}>
      <CardHeader className="border-b">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tile)}>
            <HealthIcon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base font-semibold">
              {s.name}
              <Badge className={cn('border-transparent', badge)}>
                {health === 'healthy' ? t.sources.healthy : health === 'failing' ? t.sources.failing : t.common.inactive}
              </Badge>
            </CardTitle>
            <CardDescription className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{s.code}</span>
              <span className="text-xs">{label(t.sourceKind, s.kind)}</span>
              <span aria-hidden className="text-xs">·</span>
              <span className="text-xs">
                {label(t.ingestionMode, s.mode)}
                {s.syncIntervalMinutes && t.sources.every(s.syncIntervalMinutes)}
              </span>
            </CardDescription>
          </div>
        </div>
        {canSync && pullable && (
          <CardAction>
            <Button size="sm" variant="outline" disabled={syncing} onClick={() => sync.mutate(s.code)}>
              <RefreshCw className={cn(syncing && 'animate-spin')} />
              {t.sources.syncNow}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {s.checkpoints.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{t.sources.noStreams}</p>
        ) : (
          <ul className="divide-y">
            {s.checkpoints.map((c) => {
              const failing = c.consecutiveFailures > 0
              return (
                <li key={c.id} className="py-3 text-sm first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <span
                        aria-hidden
                        className={cn('size-2 shrink-0 rounded-full', failing ? 'bg-red-500' : 'bg-emerald-500')}
                      />
                      <span className="truncate">{c.serviceName}</span>
                    </span>
                    {failing && (
                      <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
                        {t.sources.failures(c.consecutiveFailures)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 grid gap-x-4 gap-y-0.5 pl-4 text-xs text-muted-foreground sm:grid-cols-2">
                    <span className="flex items-center gap-1.5" title={dateTime(c.lastSuccessfulSync)}>
                      <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                      {t.sources.lastSuccess(c.lastSuccessfulSync ? ago(c.lastSuccessfulSync, now) : '—')}
                    </span>
                    <span className="flex items-center gap-1.5" title={dateTime(c.lastAttemptAt)}>
                      <Clock className="size-3.5 shrink-0" aria-hidden />
                      {t.sources.lastAttempt(c.lastAttemptAt ? ago(c.lastAttemptAt, now) : '—')}
                    </span>
                  </div>
                  {c.lastError && (
                    <p className="mt-2 ml-4 rounded-md border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 font-mono text-xs break-words text-destructive">
                      {c.lastError}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
