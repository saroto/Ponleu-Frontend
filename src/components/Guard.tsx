'use client'

import { useEffect, type ReactNode } from 'react'
import { ShieldX } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { DocumentTitle, EmptyState } from '@/components/common'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { canOpenRoute, paths, type RouteKey } from '@/lib/access'
import { useAuth } from '@/hook/auth'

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
      router.replace(paths.login(from))
    }
  }, [loading, me, pathname, search, router])

  return null
}

/**
 * Page content only for a signed-in user allowed to open `route` (see src/lib/access.ts).
 *
 * It lives in each page.tsx, not in the (referrals)/(admin) group layouts: with Cache Components a
 * layout must always render its children (Next.js prerenders and validates every segment), and
 * the session is only known in the browser. The backend enforces the same permission on every call.
 */
export function Guard({ route, children }: { route: RouteKey; children: ReactNode }) {
  const { me, loading, can } = useAuth()
  const { t } = useI18n()
  if (loading || !me)
    return (
      <>
        <DocumentTitle />
        <Skeleton className="h-96" />
      </>
    )
  return canOpenRoute(can, route) ? (
    children
  ) : (
    <>
      <DocumentTitle title={t.shell.noAccessTitle} />
      <EmptyState icon={ShieldX} title={t.shell.noAccessTitle} className="py-20">
        {t.shell.noAccess}
      </EmptyState>
    </>
  )
}
