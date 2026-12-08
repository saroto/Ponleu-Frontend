'use client'

import { LogOut, ClipboardList, Users, Database, ListRestart, LayoutDashboard, ShieldCheck } from 'lucide-react'
import { Suspense, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Preferences } from '@/components/Preferences'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useI18n, type Dictionary } from '@/i18n'
import { useAuth } from '@/lib/auth'
import type { Permission } from '@/lib/types'
import { cn } from '@/lib/utils'

const NAV: { to: string; label: keyof Dictionary['nav']; icon: typeof Users; permission: Permission }[] = [
  { to: '/dashboard', label: 'dashboard', icon: LayoutDashboard, permission: 'REFERRAL_VIEW' },
  { to: '/referrals', label: 'referrals', icon: ClipboardList, permission: 'REFERRAL_VIEW' },
  { to: '/users', label: 'users', icon: Users, permission: 'USER_VIEW' },
  { to: '/sources', label: 'sources', icon: Database, permission: 'SOURCE_VIEW' },
  { to: '/jobs', label: 'jobs', icon: ListRestart, permission: 'JOB_VIEW' },
  { to: '/audit', label: 'audit', icon: ShieldCheck, permission: 'AUDIT_VIEW' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { me, can, logout } = useAuth()
  const { t, label } = useI18n()
  const items = NAV.filter((item) => can(item.permission))

  return (
    <div className="flex min-h-svh flex-col bg-muted/30 md:flex-row">
      <aside className="flex shrink-0 flex-col border-b bg-background md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center gap-2 px-5 py-4">
          <div className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            P
          </div>
          <div className="leading-tight">
            <div className="font-semibold">Ponleu</div>
            <div className="text-xs text-muted-foreground">
              <span className="font-khmer">ពន្លឺ</span> · {t.brand.tagline}
            </div>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible">
          {items.map((item) => (
            // The active-state read of the URL suspends while prerendering; the fallback is the plain link.
            <Suspense key={item.to} fallback={<NavItem item={item} active={false} />}>
              <ActiveNavItem item={item} />
            </Suspense>
          ))}
        </nav>

        <div className="hidden border-t p-3 md:block">
          <div className="px-2 pb-2">
            <div className="truncate text-sm font-medium">{me?.user.fullName}</div>
            <div className="text-xs text-muted-foreground">
              {me?.user.username} · {label(t.role, me?.user.role)}
            </div>
          </div>
          <div className="flex items-center justify-between gap-1">
            <Button variant="ghost" size="sm" className="justify-start" onClick={logout}>
              <LogOut /> {t.nav.logOut}
            </Button>
            <Preferences />
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
          <span className="truncate text-sm text-muted-foreground">{me?.user.fullName}</span>
          <div className="flex items-center gap-1">
            <Preferences />
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut /> {t.nav.logOut}
            </Button>
          </div>
        </div>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <RouteErrorBoundary>{children}</RouteErrorBoundary>
        </Suspense>
      </main>
    </div>
  )
}

/** Same as react-router's NavLink: active on the path and anything under it (/referrals/12). */
const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

type NavEntry = (typeof NAV)[number]

function ActiveNavItem({ item }: { item: NavEntry }) {
  return <NavItem item={item} active={isActive(usePathname(), item.to)} />
}

function NavItem({ item: { to, label, icon: Icon }, active }: { item: NavEntry; active: boolean }) {
  const { t } = useI18n()
  return (
    <Link
      href={to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
        active && 'bg-muted font-medium text-foreground',
      )}
    >
      <Icon className="size-4" />
      {t.nav[label]}
    </Link>
  )
}

/** Keyed by path: navigating away from a crashed page clears the error. */
function RouteErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary key={usePathname()}>{children}</ErrorBoundary>
}
