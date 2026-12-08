'use client'

import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import { HtmlLang } from '@/i18n'
import { ApiError } from '@/lib/api'
import { AuthProvider } from '@/lib/auth'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: false,
        // Don't retry client errors (403/404/validation); retry network/5xx once.
        retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 1,
      },
    },
  })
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
