'use client'

import { ClipboardList, Users, Database, ListRestart, LayoutDashboard, ShieldCheck } from 'lucide-react'
import { Fragment, Suspense, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { LanguageMenu, ThemeMenu } from '@/components/Preferences'
import { UserMenu } from '@/components/UserMenu'
import { BrandMark } from '@/components/BrandMark'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { HOME_PATH, ROUTE_KEYS, ROUTES, type RouteKey } from '@/lib/access'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

/** Sidebar entries, in order. Paths and permissions come from the access map. */
const ICONS: Record<RouteKey, typeof Users> = {
  dashboard: LayoutDashboard,
  referrals: ClipboardList,
  users: Users,
  sources: Database,
  jobs: ListRestart,
  audit: ShieldCheck,
}
const NAV = ROUTE_KEYS.map((key) => ({ key, ...ROUTES[key], icon: ICONS[key] }))

export function AppShell({ children }: { children: ReactNode }) {
  const { can } = useAuth()
  const { t } = useI18n()
  // Officers see the referral section; admin sections appear per permission.
  const items = NAV.filter((item) => can(item.permission))

  return (
    <div className="flex min-h-svh flex-col bg-muted/30">
      {/* Navbar: brand on the left; theme, language and the signed-in user on the right. */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/75 md:px-5">
        <Link href={HOME_PATH} className="flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <BrandMark size={36} priority />
          <div className="min-w-0 leading-tight">
            <div className="font-semibold">Ponleu</div>
            <div className="hidden truncate text-xs text-muted-foreground sm:block">
              <span className="font-khmer">ពន្លឺ</span> · {t.brand.tagline}
            </div>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeMenu />
          <LanguageMenu />
          <Separator orientation="vertical" className="mx-1 h-6" />
          <UserMenu />
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        {/* Sidebar: navigation only. Sticks under the navbar on desktop, a scrollable strip on mobile. */}
        <aside className="shrink-0 border-b bg-background md:sticky md:top-14 md:h-[calc(100svh-3.5rem)] md:w-60 md:border-r md:border-b-0">
          <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col md:overflow-visible">
            {items.map((item, i) => (
              <Fragment key={item.key}>
                {item.section === 'admin' && items[i - 1]?.section !== 'admin' && (
                  <div className="hidden px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground md:block">{t.nav.adminSection}</div>
                )}
                {/* The active-state read of the URL suspends while prerendering; the fallback is the plain link. */}
                <Suspense fallback={<NavItem item={item} active={false} />}>
                  <ActiveNavItem item={item} />
                </Suspense>
              </Fragment>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-8">
          <Suspense fallback={<Skeleton className="h-96" />}>
            <RouteErrorBoundary>{children}</RouteErrorBoundary>
          </Suspense>
        </main>
      </div>
    </div>
  )
}

/** Same as react-router's NavLink: active on the path and anything under it (/referrals/12). */
const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

type NavEntry = (typeof NAV)[number]

function ActiveNavItem({ item }: { item: NavEntry }) {
  return <NavItem item={item} active={isActive(usePathname(), item.path)} />
}

function NavItem({ item: { key, path, icon: Icon }, active }: { item: NavEntry; active: boolean }) {
  const { t } = useI18n()
  return (
    <Link
      href={path}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
        active && 'bg-brand-soft font-medium text-brand hover:bg-brand-soft hover:text-brand',
      )}
    >
      <Icon className="size-4" />
      {t.nav[key]}
    </Link>
  )
}

/** Keyed by path: navigating away from a crashed page clears the error. */
function RouteErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary key={usePathname()}>{children}</ErrorBoundary>
}
