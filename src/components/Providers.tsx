'use client'

import { useState, type ReactNode } from 'react'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import { HtmlLang } from '@/i18n'
import { classifyError, shouldRetryQuery, retryDelay } from '@/lib/errors'
import { AuthProvider } from '@/lib/auth'

function makeQueryClient() {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      // A write was refused with 403: the user's permissions or village assignments changed since
      // the page loaded. Reload the session so buttons they no longer may use disappear and, if the
      // whole page is now off-limits, <Guard> swaps it for "Access restricted".
      onError: (err) => {
        if (classifyError(err) === 'forbidden') void client.invalidateQueries({ queryKey: ['auth-session'] })
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: false,
        // Data that was on screen comes back fresh when the connection does.
        refetchOnReconnect: true,
        // Transient failures (network, timeout, 429, 5xx) retry twice with backoff / Retry-After;
        // client errors (401/403/404/validation) never do. See src/lib/errors.ts.
        retry: shouldRetryQuery,
        retryDelay,
      },
      mutations: {
        // Writes are never repeated automatically: a retried POST could apply twice.
        retry: false,
      },
    },
  })
  return client
}

/** Client-side app state. All data is fetched in the browser with the user's token. */
export function Providers({ children }: { children: ReactNode }) {
  // One client per browser tab, created on first render (not at module load, which the server shares).
  const [queryClient] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <HtmlLang />
        {children}
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  )
}
