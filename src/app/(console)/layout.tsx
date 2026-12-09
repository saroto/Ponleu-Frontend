import { Suspense, type ReactNode } from 'react'
import { AppShell } from '@/components/AppShell'
import { AuthRedirect } from '@/components/Guard'

/**
 * Every signed-in page: sidebar shell + redirect to /login when signed out.
 *
 * Route groups below split pages by who may open them (see src/lib/access.ts):
 *   (referrals)/  Dashboard and referrals require REFERRAL_VIEW. Geography requires sign-in.
 *   (admin)/      back-office consoles, each with its own permission: users, sources, jobs, audit
 * Groups don't change URLs. Each page.tsx gates itself with <Guard route="...">; see Guard for why not here.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense>
        <AuthRedirect />
      </Suspense>
      <AppShell>{children}</AppShell>
    </>
  )
}
