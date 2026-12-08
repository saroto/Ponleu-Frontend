'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { DocumentTitle, EmptyState } from '@/components/common'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { useAuth } from '@/lib/auth'
import type { Permission } from '@/lib/types'

/**
 * Sends signed-out visitors to /login?from=<here>. Renders nothing.
 *
 * The session lives in the browser (access token in memory, refresh token in sessionStorage),
 * so this runs client-side. The layout always renders its children (Next.js validates every
 * segment for instant navigation); each page's <Guard> hides content until the session is known.
 */
export function AuthRedirect() {
  const { me, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()

  useEffect(() => {
    if (!loading && !me) {
      const from = pathname + (search ? `?${search}` : '')
      router.replace(`/login?from=${encodeURIComponent(from)}`)
    }
  }, [loading, me, pathname, search, router])

  return null
}

/** Page content only for a signed-in user with the permission (the server enforces it as well). */
export function Guard({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { me, loading, can } = useAuth()
  const { t } = useI18n()
  if (loading || !me)
    return (
      <>
        <DocumentTitle />
        <Skeleton className="h-96" />
      </>
    )
  return can(permission) ? children : <EmptyState>{t.shell.noAccess}</EmptyState>
}
