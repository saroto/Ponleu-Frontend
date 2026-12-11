'use client'

import { useEffect } from 'react'
import './globals.css'

/**
 * Last-resort screen when the root layout itself fails. It replaces the whole document, so no
 * providers (language, theme) are available: the text is static and bilingual.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[ui] fatal error', error)
  }, [error])
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : null
  return (
    <html lang="en">
      <body className="grid min-h-svh place-items-center bg-background px-4 text-foreground antialiased">
        <title>Ponleu</title>
        <div role="alert" className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold tracking-tight">Ponleu couldn&apos;t start</h1>
          <p className="mt-1 font-khmer text-sm" lang="km">
            ពន្លឺមិនអាចចាប់ផ្ដើមបានទេ
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Reload the page. If it keeps happening, contact your administrator.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="h-9 rounded-lg border px-4 text-sm font-medium hover:bg-muted"
            >
              Try again · ព្យាយាមម្តងទៀត
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Reload · ផ្ទុកឡើងវិញ
            </button>
          </div>
          {digest && <p className="mt-6 font-mono text-xs text-muted-foreground">{digest}</p>}
        </div>
      </body>
    </html>
  )
}
