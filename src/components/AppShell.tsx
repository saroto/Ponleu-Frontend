'use client'

import { ClipboardList, Users, Database, ListRestart, LayoutDashboard, Map, ShieldCheck } from 'lucide-react'
import { Fragment, Suspense, useEffect, useRef, type ReactNode, type Ref } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { LanguageMenu, ThemeMenu } from '@/components/Preferences'
import { UserMenu } from '@/components/UserMenu'
import { BrandMark } from '@/components/BrandMark'
import { ConnectivityBanner } from '@/components/states'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { canOpenRoute, HOME_PATH, ROUTE_KEYS, ROUTES, type RouteKey } from '@/lib/access'
import { useAuth } from '@/hook/auth'
import { cn } from '@/lib/utils'

/** Sidebar entries, in order. Paths and permissions come from the access map. */
const ICONS: Record<RouteKey, typeof Users> = {
  dashboard: LayoutDashboard,
  referrals: ClipboardList,
  geography: Map,
  users: Users,
  sources: Database,
  jobs: ListRestart,
  audit: ShieldCheck,
}
const NAV = ROUTE_KEYS.map((key) => ({ key, ...ROUTES[key], icon: ICONS[key] }))

export function AppShell({ children }: { children: ReactNode }) {
  const { me, can } = useAuth()
  const { t } = useI18n()
  const items = me ? NAV.filter(({ key }) => canOpenRoute(can, key)) : []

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
      <ConnectivityBanner />

      <div className="flex flex-1 flex-col md:flex-row">
        {/* Sidebar: navigation only. Sticks under the navbar on desktop; a scrollable tab strip on mobile. */}
        <aside className="sticky top-14 z-20 shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:h-[calc(100svh-3.5rem)] md:w-60 md:border-r md:border-b-0 md:bg-background md:backdrop-blur-none">
          <nav
            className="scrollbar-none flex gap-1 overflow-x-auto px-2 py-2 md:scrollbar-thin md:h-full md:flex-col md:overflow-x-hidden md:overflow-y-auto md:p-3"
          >
            {items.length > 0 && (
              <div className="hidden px-3 pt-1 pb-1.5 text-[0.7rem] font-semibold tracking-wider text-muted-foreground/80 uppercase md:block">
                {t.brand.tagline}
              </div>
            )}
            {items.map((item, i) => (
              <Fragment key={item.key}>
                {item.section === 'admin' && items[i - 1]?.section !== 'admin' && (
                  <>
                    <span aria-hidden className="mx-1 my-1.5 w-px shrink-0 bg-border md:hidden" />
                    <div className="hidden px-3 pt-5 pb-1.5 text-[0.7rem] font-semibold tracking-wider text-muted-foreground/80 uppercase md:block">
                      {t.nav.adminSection}
                    </div>
                  </>
                )}
                {/* The active-state read of the URL suspends while prerendering; the fallback is the plain link. */}
                <Suspense fallback={<NavItem item={item} active={false} />}>
                  <ActiveNavItem item={item} />
                </Suspense>
              </Fragment>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-7xl">
          <Suspense fallback={<Skeleton className="h-96" />}>
            <RouteErrorBoundary>{children}</RouteErrorBoundary>
          </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}

/** Same as react-router's NavLink: active on the path and anything under it (/referrals/12). */
const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

type NavEntry = (typeof NAV)[number]

function ActiveNavItem({ item }: { item: NavEntry }) {
  const active = isActive(usePathname(), item.path)
  const ref = useRef<HTMLAnchorElement>(null)
  // Mobile tab strip scrolls sideways: keep the current page's tab in view.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return <NavItem ref={ref} item={item} active={active} />
}

function NavItem({
  item: { key, path, icon: Icon },
  active,
  ref,
}: {
  item: NavEntry
  active: boolean
  ref?: Ref<HTMLAnchorElement>
}) {
  const { t } = useI18n()
  return (
    <Link
      ref={ref}
      href={path}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group/nav relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none',
        'hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
        'md:gap-2.5 md:py-2',
        active && 'bg-brand-soft font-medium text-brand hover:bg-brand-soft hover:text-brand',
      )}
    >
      {/* Active marker: a bar on the left edge on desktop. */}
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-1.5 -left-3 hidden w-1 rounded-r-full bg-brand transition-opacity md:block',
          active ? 'opacity-100' : 'opacity-0',
        )}
      />
      <Icon className={cn('size-4 shrink-0', !active && 'text-muted-foreground/80 group-hover/nav:text-foreground')} />
      {t.nav[key]}
    </Link>
  )
}

/** Keyed by path: navigating away from a crashed page clears the error. */
function RouteErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary key={usePathname()}>{children}</ErrorBoundary>
}
