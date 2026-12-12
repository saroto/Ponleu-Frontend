'use client'

import { ArrowLeftRight, ChartNoAxesColumn, ClipboardCheck, Users, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Fragment, Suspense, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { LanguageMenu, ThemeMenu } from '@/components/Preferences'
import { UserMenu } from '@/components/UserMenu'
import { BrandMark } from '@/components/BrandMark'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { canOpenRoute, homePath, ROUTE_KEYS, ROUTES, type RouteKey } from '@/lib/access'
import { useAuth } from '@/hook/auth'
import { cn } from '@/lib/utils'
import type { Permission } from '@/types/auth'

/** Sidebar entries, in order. Paths and permissions come from the access map. */
const ICONS: Record<Exclude<RouteKey, 'profile' | 'jobs' | 'submissions'>, typeof Users> = {
  dashboard: LayoutDashboard,
  myTasks: ClipboardCheck,
  myStats: ChartNoAxesColumn,
  tasks: ClipboardCheck,
  users: Users,
  exchangeLogs: ArrowLeftRight,
}
const NAV = ROUTE_KEYS.filter((key) => key !== 'profile' && key !== 'jobs' && key !== 'submissions')
  .map((key) => ({ key, ...ROUTES[key], icon: ICONS[key] }))
type NavEntry = (typeof NAV)[number]

// Desktop sidebar collapsed to icons: a per-browser preference, so localStorage is the right place.
const COLLAPSED_KEY = 'ponleu.sidebar-collapsed'
const collapsedListeners = new Set<() => void>()
function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}
function writeCollapsed(collapsed: boolean) {
  try {
    if (collapsed) localStorage.setItem(COLLAPSED_KEY, '1')
    else localStorage.removeItem(COLLAPSED_KEY)
  } catch {
    /* storage unavailable: the toggle still works for this page view */
  }
  collapsedListeners.forEach((listener) => listener())
}
function subscribeCollapsed(listener: () => void) {
  collapsedListeners.add(listener)
  return () => { collapsedListeners.delete(listener) }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { shell } = useAuth()
  const { t } = useI18n()
  // `shell` is the restored profile during a reload too, so the sidebar doesn't blank out.
  const canShow = (permission: Permission) => shell?.permissions.includes(permission) ?? false
  const items = shell ? NAV.filter(({ key }) =>
    (key !== 'myStats' || shell.user.role === 'ADMIN' || shell.user.role === 'SUPER_ADMIN') && canOpenRoute(canShow, key)
  ) : []
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false)
  const [menuOpen, setMenuOpen] = useState(false)
  const home = homePath(canShow)

  return (
    <div className="flex min-h-svh flex-col bg-muted/30">
      {/* Navbar: menu toggle and brand on the left; theme, language and the signed-in user on the right. */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/90 px-2 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-4 md:px-3">
        <div className="flex min-w-0 items-center gap-1">
          {/* Phones: open the navigation drawer. */}
          <IconButton label={t.nav.openMenu} className="md:hidden" onClick={() => setMenuOpen(true)}>
            <Menu />
          </IconButton>
          {/* Desktop: collapse the sidebar to icons. */}
          <IconButton
            label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            className="hidden md:grid"
            aria-pressed={collapsed}
            onClick={() => writeCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </IconButton>
          <Brand href={home} />
        </div>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <ThemeMenu />
          <LanguageMenu />
          <Separator orientation="vertical" className="mx-1 hidden h-6 data-vertical:self-center sm:block" />
          <UserMenu />
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar: sticks under the navbar; full width or icons only. */}
        <aside
          className={cn(
            'sticky top-14 hidden h-[calc(100svh-3.5rem)] shrink-0 overflow-x-hidden overflow-y-auto border-r bg-background transition-[width] duration-200 md:block',
            collapsed ? 'w-16' : 'w-60',
          )}
        >
          <NavList items={items} collapsed={collapsed} />
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-8">
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<Skeleton className="h-96" />}>
              <RouteErrorBoundary>{children}</RouteErrorBoundary>
            </Suspense>
          </div>
        </main>
      </div>

      {/* Phones: the same navigation in a drawer from the left. */}
      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 duration-200 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 md:hidden" />
          <DialogPrimitive.Popup
            aria-label={t.nav.menu}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-background shadow-xl outline-none duration-200 data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left md:hidden"
          >
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
              <Brand href={home} onNavigate={() => setMenuOpen(false)} />
              <DialogPrimitive.Close
                aria-label={t.nav.closeMenu}
                className="grid size-9 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-5"
              >
                <X />
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <NavList items={items} collapsed={false} onNavigate={() => setMenuOpen(false)} />
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  )
}

function Brand({ href, onNavigate }: { href: string; onNavigate?: () => void }) {
  const { t } = useI18n()
  return (
    <Link href={href} onNavigate={onNavigate} className="flex min-w-0 items-center gap-2 rounded-md px-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <BrandMark size={32} priority />
      <div className="min-w-0 leading-tight">
        <div className="font-semibold">Ponleu</div>
        <div className="hidden truncate text-xs text-muted-foreground sm:block">
          <span className="font-khmer">ពន្លឺ</span> · {t.brand.tagline}
        </div>
      </div>
    </Link>
  )
}

function IconButton({ label, className, children, ...props }: { label: string } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-5',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

function NavList({ items, collapsed, onNavigate }: { items: NavEntry[]; collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useI18n()
  return (
    <nav className={cn('flex flex-col gap-1 p-3', collapsed && 'items-center px-2')}>
      {items.map((item, i) => (
        <Fragment key={item.key}>
          {item.section === 'admin' && items[i - 1]?.section !== 'admin' && (
            collapsed
              ? <Separator className="my-2 w-8" />
              : <div className="px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground">{t.nav.adminSection}</div>
          )}
          {/* The active-state read of the URL suspends while prerendering; the fallback is the plain link. */}
          <Suspense fallback={<NavItem item={item} active={false} collapsed={collapsed} onNavigate={onNavigate} />}>
            <ActiveNavItem item={item} collapsed={collapsed} onNavigate={onNavigate} />
          </Suspense>
        </Fragment>
      ))}
    </nav>
  )
}

/** Same as react-router's NavLink: active on the path and anything under it (/referrals/12). */
const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

type NavItemProps = { item: NavEntry; collapsed: boolean; onNavigate?: () => void }

function ActiveNavItem(props: NavItemProps) {
  return <NavItem {...props} active={isActive(usePathname(), props.item.path)} />
}

function NavItem({ item: { key, path, icon: Icon }, active, collapsed, onNavigate }: NavItemProps & { active: boolean }) {
  const { t } = useI18n()
  const name = t.nav[key]
  return (
    <Link
      href={path}
      onNavigate={onNavigate}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? name : undefined}
      title={collapsed ? name : undefined}
      className={cn(
        'flex items-center rounded-md text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        collapsed ? 'size-10 justify-center' : 'min-h-10 w-full gap-2.5 px-3 py-2',
        active && 'bg-brand-soft font-medium text-brand hover:bg-brand-soft hover:text-brand',
      )}
    >
      <Icon className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{name}</span>}
    </Link>
  )
}

/** Keyed by path: navigating away from a crashed page clears the error. */
function RouteErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary key={usePathname()}>{children}</ErrorBoundary>
}
