'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { HOME_PATH } from './access'

/**
 * URL search params as state, shaped like react-router's useSearchParams so filter code
 * keeps `const [params, setParams] = useSearchParamsState()`. Each change is a history entry
 * (Back undoes a filter) and keeps the scroll position.
 *
 * With cacheComponents on, a component calling this must sit under a <Suspense> boundary:
 * every route's page.tsx wraps its view in one.
 */
export function useSearchParamsState() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const setParams = useCallback(
    (next: URLSearchParams) => {
      const qs = next.toString()
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [router, pathname],
  )
  return [params, setParams] as const
}

/** Only same-origin paths: `?from=` comes from the URL, so never follow it off-site. */
export function safeRedirect(target: string | null | undefined, fallback = HOME_PATH) {
  return target && target.startsWith('/') && !target.startsWith('//') ? target : fallback
}

const LIST_KEY = 'ponleu.list.'

/**
 * Remembers a list page's filters, so "Back to referrals" on a detail page returns to the same
 * filtered page rather than the unfiltered list. Per tab (sessionStorage).
 */
export function rememberListUrl(path: string, search: string) {
  try {
    sessionStorage.setItem(LIST_KEY + path, search)
  } catch {
    /* storage blocked: Back goes to the plain list */
  }
}

/** The list URL with its last filters. Only call from client-rendered content (it reads sessionStorage). */
export function rememberedListUrl(path: string) {
  try {
    const search = sessionStorage.getItem(LIST_KEY + path)
    return search ? `${path}?${search}` : path
  } catch {
    return path
  }
}
