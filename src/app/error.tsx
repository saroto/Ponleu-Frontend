'use client'

import { useEffect } from 'react'
import { CrashFallback } from '@/components/ErrorBoundary'

/** Route error boundary for pages outside the console shell (e.g. /login). The console has its own. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[ui] route error', error)
  }, [error])
  return (
    <main className="grid min-h-svh place-items-start bg-muted/30 px-4 py-16">
      <CrashFallback error={error} onRetry={retry} />
    </main>
  )
}
