import { Suspense, type ReactNode } from 'react'
import { AppShell } from '@/components/AppShell'
import { AuthRedirect } from '@/components/Guard'

/** Every signed-in page: sidebar shell + redirect to /login when signed out. Pages gate themselves with <Guard>. */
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
