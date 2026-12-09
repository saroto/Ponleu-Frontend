'use client'

import { RefreshCw } from 'lucide-react'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { useSources, useSyncSource } from '@/lib/queries'

export function SourcesPage() {
  const { can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const { data, isLoading, error } = useSources()
  const sync = useSyncSource()

  return (
    <>
      <PageHeader title={t.sources.title} description={t.sources.desc} />

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : data?.length === 0 ? (
        <EmptyState>{t.sources.none}</EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data?.map((s) => {
            const pullable = s.mode === 'PULL' || s.mode === 'PULL_AND_PUSH'
            const failing = s.checkpoints.some((c) => c.consecutiveFailures > 0)
            return (
              <Card key={s.code}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {s.name}
                        {!s.active && <Badge variant="outline">{t.common.inactive}</Badge>}
                        {failing && <Badge variant="destructive">{t.sources.failing}</Badge>}
                      </CardTitle>
                      <CardDescription>
                        <span className="font-mono">{s.code}</span> · {label(t.sourceKind, s.kind)} · {label(t.ingestionMode, s.mode)}
                        {s.syncIntervalMinutes && t.sources.every(s.syncIntervalMinutes)}
                      </CardDescription>
                    </div>
                    {can('SOURCE_SYNC') && pullable && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={sync.isPending && sync.variables === s.code}
                        onClick={() => sync.mutate(s.code)}
                      >
                        <RefreshCw className={sync.isPending && sync.variables === s.code ? 'animate-spin' : ''} />
                        {t.sources.syncNow}
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {s.checkpoints.length === 0 && <p className="text-sm text-muted-foreground">{t.sources.noStreams}</p>}
                  {s.checkpoints.map((c) => (
                    <div key={c.id} className="rounded-md border p-3 text-sm">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium">{c.serviceName}</span>
                        {c.consecutiveFailures > 0 && (
                          <span className="text-xs text-destructive">{t.sources.failures(c.consecutiveFailures)}</span>
                        )}
                      </div>
                      <div className="mt-1 grid grid-cols-2 gap-x-4 text-xs text-muted-foreground">
                        <span>{t.sources.lastSuccess(dateTime(c.lastSuccessfulSync))}</span>
                        <span>{t.sources.lastAttempt(dateTime(c.lastAttemptAt))}</span>
                      </div>
                      {c.lastError && <p className="mt-1 break-words text-xs text-destructive">{c.lastError}</p>}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
