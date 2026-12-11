'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, RefreshCw, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

/** A deploy replaced the page's JavaScript chunks: only a full reload can fix it. */
const isChunkError = (error: unknown) =>
  error instanceof Error && (error.name === 'ChunkLoadError' || /Loading (CSS )?chunk|dynamically imported module/i.test(error.message))

/**
 * Catches render errors so one broken page doesn't blank the whole app.
 * AppShell keys it by pathname, so moving to another page clears the error.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Hook for error tracking (e.g. Sentry) once there is one.
    console.error('[ui] render error', error, info.componentStack)
  }

  render() {
    return this.state.error ? (
      <CrashFallback error={this.state.error} onRetry={() => this.setState({ error: null })} />
    ) : (
      this.props.children
    )
  }
}

/**
 * What a crashed page shows. Used by ErrorBoundary and the route error.tsx files.
 * "Try again" re-renders the page; after a deploy (stale chunk) only "Reload page" is offered.
 */
export function CrashFallback({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { t } = useI18n()
  const chunk = isChunkError(error)
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : null
  return (
    <div role="alert" className="mx-auto mt-8 max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
      <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold tracking-tight">{t.shell.crashTitle}</h2>
      <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{t.shell.crashBody}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={() => window.history.back()}>
          <ArrowLeft /> {t.shell.goBack}
        </Button>
        {onRetry && !chunk && (
          <Button variant="outline" onClick={onRetry}>
            <RotateCw /> {t.state.retry}
          </Button>
        )}
        <Button onClick={() => window.location.reload()}>
          <RefreshCw /> {t.shell.reload}
        </Button>
      </div>
      {digest && (
        <p className="mt-6 text-xs text-muted-foreground">
          {t.state.reference}: <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{digest}</code>
        </p>
      )}
    </div>
  )
}
