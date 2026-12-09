import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

/**
 * Catches render errors so one broken page doesn't blank the whole app.
 * AppShell keys it by pathname, so moving to another page clears the error.
 * A failed lazy-loaded page chunk (usually a deploy replaced it) lands here too:
 * reloading fetches the new version.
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
    return this.state.error ? <ErrorFallback /> : this.props.children
  }
}

function ErrorFallback() {
  const { t } = useI18n()
  return (
    <div role="alert" className="mx-auto max-w-md rounded-lg border border-destructive/30 bg-background p-6 text-center">
      <h2 className="font-semibold">{t.shell.crashTitle}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.shell.crashBody}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="outline" onClick={() => window.history.back()}>
          {t.shell.goBack}
        </Button>
        <Button onClick={() => window.location.reload()}>{t.shell.reload}</Button>
      </div>
    </div>
  )
}
