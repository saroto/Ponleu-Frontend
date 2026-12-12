import type { Permission } from '@/types/auth'

/**
 * Who may open which page: the one place that maps routes to permissions.
 *
 * Used by
 *  - each route's page.tsx, through `<Guard route="...">` (hides the page without the permission),
 *  - the sidebar (shows only the sections the user can open),
 *  - in-page links (`canVisit`), so nobody is linked to a page that would only say "no access".
 *
 * The folders under src/app/(console)/ follow the `section`s here. Adding a page means adding it here
 * and in that folder. This is a UI convenience: the backend checks the same permissions on every API
 * call, and that is the real enforcement.
 *
 * Permissions, not roles: the backend grants each role a set of permissions (Permission.java),
 * and new roles or proposed permissions (REFERRAL_UPDATE, AUDIT_VIEW) then work without UI changes.
 */
export const ROUTES = {
  profile: { path: '/profile', permission: null, section: 'account' },
  // (referrals): referral work and shared geographic reference data.
  dashboard: { path: '/dashboard', permission: 'REFERRAL_VIEW', section: 'referrals' },
  referrals: { path: '/referrals', permission: 'REFERRAL_VIEW', section: 'referrals' },
  myTasks: { path: '/my-tasks', permission: 'TASK_WORK', section: 'referrals' },
  geography: { path: '/geography', permission: null, section: 'referrals' },
  // (admin): back-office consoles, each with its own permission.
  tasks: { path: '/tasks', permission: 'TASK_VIEW_ALL', section: 'admin' },
  users: { path: '/users', permission: 'USER_VIEW', section: 'admin' },
  sources: { path: '/sources', permission: 'SOURCE_VIEW', section: 'admin' },
  submissions: { path: '/submissions', permission: 'JOB_VIEW', section: 'admin' },
  exchangeLogs: { path: '/exchange-logs', permission: 'EXCHANGE_LOG_VIEW', section: 'admin' },
  jobs: { path: '/jobs', permission: 'JOB_VIEW', section: 'admin' },
  audit: { path: '/audit', permission: 'AUDIT_VIEW', section: 'admin' },
} as const satisfies Record<string, { path: `/${string}`; permission: Permission | null; section: 'account' | 'referrals' | 'admin' }>

export type RouteKey = keyof typeof ROUTES
export const ROUTE_KEYS = Object.keys(ROUTES) as RouteKey[]

/** Where to send someone after sign-in when they didn't ask for a page. */
export const HOME_PATH = ROUTES.dashboard.path

/** Typed links, so a renamed route is a compile error rather than a 404. */
export const paths = {
  profile: () => ROUTES.profile.path,
  dashboard: () => ROUTES.dashboard.path,
  myTasks: () => ROUTES.myTasks.path,
  myTask: (id: number | string) => `${ROUTES.myTasks.path}/${id}`,
  referrals: (query?: string) => (query ? `${ROUTES.referrals.path}?${query}` : ROUTES.referrals.path),
  referral: (id: number | string) => `${ROUTES.referrals.path}/${id}`,
  tasks: (query?: string) => query ? `${ROUTES.tasks.path}?${query}` : ROUTES.tasks.path,
  task: (id: number | string, listQuery?: string) => {
    const path = `${ROUTES.tasks.path}/${id}`
    return listQuery ? `${path}?${new URLSearchParams({ from: listQuery })}` : path
  },
  users: () => ROUTES.users.path,
  user: (id: number | string) => `${ROUTES.users.path}/${id}`,
  sources: () => ROUTES.sources.path,
  jobs: () => ROUTES.jobs.path,
  submissions: () => ROUTES.submissions.path,
  exchangeLogs: () => ROUTES.exchangeLogs.path,
  audit: () => ROUTES.audit.path,
  login: (from?: string) => (from ? `/login?from=${encodeURIComponent(from)}` : '/login'),
}

/** The route a path belongs to: /users/12 -> users. */
export function routeOf(pathname: string): RouteKey | undefined {
  const path = pathname.split(/[?#]/)[0]
  return ROUTE_KEYS.find((key) => path === ROUTES[key].path || path.startsWith(`${ROUTES[key].path}/`))
}

/** Route permissions for an authenticated user. A null permission only requires sign-in. */
export function canOpenRoute(can: (permission: Permission) => boolean, route: RouteKey) {
  if (route === 'dashboard' && can('DASHBOARD_VIEW')) return true
  if (route === 'myTasks') return can('TASK_WORK') && can('TASK_VIEW')
  const { permission } = ROUTES[route]
  return permission === null || can(permission)
}

export function homePath(can: (permission: Permission) => boolean) {
  return !canOpenRoute(can, 'dashboard') && canOpenRoute(can, 'myTasks') ? paths.myTasks() : HOME_PATH
}

/** Whether a user with `can` may open `pathname`. Paths outside the map (e.g. /login) are open. */
export function canVisit(can: (permission: Permission) => boolean, pathname: string) {
  const key = routeOf(pathname)
  return !key || canOpenRoute(can, key)
}
