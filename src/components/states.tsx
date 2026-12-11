'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { UseQueryResult } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Ban,
  Check,
  Copy,
  FileQuestion,
  GitMerge,
  Hourglass,
  LogIn,
  RefreshCw,
  RotateCw,
  ServerCrash,
  ShieldX,
  TimerOff,
  Unplug,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, useNow } from '@/i18n'
import { paths } from '@/lib/access'
import { ApiError, errorMessage, OFFLINE } from '@/lib/api'
import { classifyError, errorReference, isTransient, type ErrorKind } from '@/lib/errors'
import { cn } from '@/lib/utils'

// ---- connectivity ----------------------------------------------------------------

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

/** The browser's connectivity. The server render assumes online, so hydration matches. */
export function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
}

/**
 * Sticky notice while the browser is offline, and a short "Back online" toast when it reconnects
 * (TanStack Query refetches on reconnect, so the page catches up by itself).
 */
export function ConnectivityBanner() {
  const { t } = useI18n()
  const online = useOnline()
  // The browser only fires "online" after having been offline.
  useEffect(() => {
    const onOnline = () => toast.success(t.state.backOnline, { id: 'connectivity' })
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [t])
  if (online) return null
  return (
    <div
      role="status"
      className="sticky top-14 z-40 flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {t.state.offlineBanner}
    </div>
  )
}

// ---- errors ------------------------------------------------------------------------

const KIND_ICON: Record<ErrorKind, LucideIcon> = {
  offline: WifiOff,
  network: Unplug,
  timeout: TimerOff,
  unauthorized: LogIn,
  forbidden: ShieldX,
  notFound: FileQuestion,
  conflict: GitMerge,
  validation: Ban,
  rateLimited: Hourglass,
  unavailable: ServerCrash,
  server: ServerCrash,
  unknown: AlertTriangle,
}

/** Kinds that are the user's or the network's situation rather than a fault: shown in amber, not red. */
const SOFT_KINDS: ReadonlySet<ErrorKind> = new Set(['offline', 'notFound', 'forbidden', 'rateLimited', 'conflict'])

/**
 * The text under the title: the backend's specific, translated message when it sent a known code
 * (e.g. LOCATION_OUT_OF_SCOPE), otherwise the generic explanation for this kind of failure.
 */
function useErrorText(error: unknown) {
  const { t } = useI18n()
  const kind = classifyError(error)
  const specific =
    error instanceof ApiError && !error.code.startsWith('HTTP_') && error.status !== 0 && kind !== 'server'
      ? errorMessage(error)
      : null
  return { kind, title: t.state[kind].title, body: specific ?? t.state[kind].body }
}

/** Seconds left before a rate-limited request may be retried; 0 when it may. */
function useCooldown(error: unknown) {
  const retryAfter = error instanceof ApiError && error.status === 429 ? (error.retryAfter ?? 0) : 0
  const [until] = useState(() => Date.now() + retryAfter * 1000)
  // Tick every second only while counting down.
  const now = useNow(retryAfter > 0 ? 1000 : 3_600_000)
  return Math.max(0, Math.ceil((until - now) / 1000))
}

export function ErrorState({
  error,
  onRetry,
  retrying,
  variant = 'inline',
  action,
  className,
}: {
  error: unknown
  /** Shown only for failures that may succeed on a second try (network, 5xx, timeouts…). */
  onRetry?: () => void
  /** A retry is in flight: the button spins and is disabled. */
  retrying?: boolean
  /** inline: a box in the page flow. page: a centred, full-page message (detail pages, whole-page failures). */
  variant?: 'inline' | 'page'
  /** Extra action, e.g. "Back to referrals" on a 404. */
  action?: ReactNode
  className?: string
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const { kind, title, body } = useErrorText(error)
  const Icon = KIND_ICON[kind]
  const soft = SOFT_KINDS.has(kind)
  const reference = errorReference(error)
  const cooldown = useCooldown(error)
  const canRetry = !!onRetry && (isTransient(error) || kind === 'conflict' || kind === 'unknown')

  const actions = (
    <>
      {kind === 'unauthorized' && (
        <Button render={<Link href={paths.login(pathname)} />} nativeButton={false} size="sm">
          <LogIn /> {t.state.signIn}
        </Button>
      )}
      {canRetry && (
        <Button variant="outline" size="sm" disabled={retrying || cooldown > 0} onClick={onRetry}>
          <RotateCw className={cn(retrying && 'animate-spin')} />
          {retrying ? t.state.retrying : cooldown > 0 ? t.state.retryIn(cooldown) : t.state.retry}
        </Button>
      )}
      {action}
    </>
  )
  const hasActions = kind === 'unauthorized' || canRetry || !!action

  if (variant === 'page')
    return (
      <div role="alert" className={cn('mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center', className)}>
        <span
          className={cn(
            'mb-4 grid size-14 place-items-center rounded-full',
            soft ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-destructive/10 text-destructive',
          )}
        >
          <Icon className="size-7" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{body}</p>
        {hasActions && <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div>}
        {reference && <Reference value={reference} className="mt-6" />}
      </div>
    )

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-start gap-3 rounded-xl border p-4 text-sm',
        soft
          ? 'border-amber-300/70 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
          : 'border-destructive/25 bg-destructive/5',
        className,
      )}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg',
          soft ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300' : 'bg-destructive/10 text-destructive',
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <div className={cn('font-medium', soft ? 'text-amber-900 dark:text-amber-200' : 'text-destructive')}>{title}</div>
        <p className="mt-0.5 text-pretty break-words text-muted-foreground">{body}</p>
        {reference && <Reference value={reference} className="mt-2" />}
      </div>
      {hasActions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** "HTTP 503 · ref 9f2c…" with a copy button: what support needs to find the request in the logs. */
function Reference({ value, className }: { value: string; className?: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])
  return (
    <div className={cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground', className)}>
      <span>{t.state.reference}:</span>
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{value}</code>
      <button
        type="button"
        className="grid size-6 place-items-center rounded-md outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={copied ? t.state.copied : t.state.copy}
        title={copied ? t.state.copied : t.state.copy}
        onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true))}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
}

/**
 * Data is on screen but the latest refresh failed (polling pages, back navigation, a flaky
 * connection). Keep showing what we have and say how old it is, instead of replacing the page
 * with an error.
 */
export function StaleBanner({
  error,
  updatedAt,
  onRetry,
  retrying,
}: {
  error: unknown
  updatedAt: number
  onRetry: () => void
  retrying?: boolean
}) {
  const { t, dateTime } = useI18n()
  const { title } = useErrorText(error)
  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3.5 py-2 text-sm dark:border-amber-900 dark:bg-amber-950/30"
    >
      <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium text-amber-900 dark:text-amber-200">
          {t.state.staleTitle}: {title.toLowerCase()}.
        </span>{' '}
        <span className="text-muted-foreground">{t.state.staleBody(dateTime(new Date(updatedAt).toISOString()))}</span>
      </p>
      <Button variant="ghost" size="sm" disabled={retrying} onClick={onRetry} className="h-7">
        <RefreshCw className={cn(retrying && 'animate-spin')} /> {t.state.retry}
      </Button>
    </div>
  )
}

/** Thin indeterminate bar along the top edge of a list while new results load over the old ones. */
export function FetchingBar({ active, className }: { active: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn('relative h-0.5 overflow-hidden', className)}>
      <div
        className={cn(
          'absolute inset-y-0 w-1/3 rounded-full bg-brand transition-opacity duration-300',
          active ? 'animate-[progress-slide_1.1s_ease-in-out_infinite] opacity-100' : 'opacity-0',
        )}
      />
    </div>
  )
}

// ---- loading -----------------------------------------------------------------------

/** Wraps a skeleton so assistive tech hears "Loading…" once instead of nothing. */
export function Loading({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  const { t } = useI18n()
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={cn('animate-in fade-in duration-500', className)}>
      <span className="sr-only">{label ?? t.state.loading}</span>
      {children}
    </div>
  )
}

/** Placeholder for a table: header strip plus rows of cells, so the layout doesn't jump when data arrives. */
export function TableSkeleton({ rows = 6, columns = 5, avatar }: { rows?: number; columns?: number; avatar?: boolean }) {
  return (
    <Loading>
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <div className="flex items-center gap-6 border-b bg-muted/40 px-4 py-3">
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} className={cn('h-3', i === 0 ? 'w-28' : 'w-16', i > 2 && 'hidden sm:block')} />
          ))}
        </div>
        <div className="divide-y">
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className="flex items-center gap-6 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {avatar && <Skeleton className="size-8 shrink-0 rounded-full" />}
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5" style={{ width: `${8 + ((r * 3) % 5)}rem` }} />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              {Array.from({ length: columns - 1 }, (_, c) => (
                <Skeleton key={c} className={cn('h-3.5 w-16', c > 1 && 'hidden sm:block')} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </Loading>
  )
}

/** Placeholder for a grid of cards (data sources, KPI tiles). */
export function CardGridSkeleton({ count = 4, className, cardClassName }: { count?: number; className?: string; cardClassName?: string }) {
  return (
    <Loading className={cn('grid gap-4 lg:grid-cols-2', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn('space-y-4 rounded-xl border bg-card p-4 shadow-xs', cardClassName)}>
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      ))}
    </Loading>
  )
}

/** Placeholder for a vertical list inside a card. */
export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <Loading className={cn('space-y-3', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5" style={{ width: `${45 + ((i * 17) % 35)}%` }} />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </Loading>
  )
}

/** Placeholder for a detail page: back link, title, a wide main column and a side column. */
export function DetailSkeleton() {
  return (
    <Loading className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-24 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </Loading>
  )
}

function RetryingNotice({ reason }: { reason: unknown }) {
  const { t } = useI18n()
  const { title } = useErrorText(reason)
  return (
    <p role="status" className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
      <RotateCw className="size-3.5 animate-spin" aria-hidden />
      {title}. {t.state.retrying}
    </p>
  )
}

// ---- the whole lifecycle -------------------------------------------------------------

/** Stand-in error for a request TanStack paused because the browser is offline. */
export const OFFLINE_ERROR = new ApiError(0, OFFLINE, 'You are offline')

/**
 * One query's loading → error → empty → data sequence, the same on every page:
 *
 * - no data yet, loading           → `loading` (a skeleton shaped like the content)
 * - no data yet, offline (paused)  → offline message; TanStack resumes the request on reconnect
 * - no data, failed                → ErrorState with Retry when retrying can help
 * - data, but the refresh failed   → StaleBanner above the data (never throw away what we have)
 * - data, empty                    → `empty`
 * - data, new filter still loading → previous data, dimmed, with a progress bar
 */
export function QueryState<T>({
  query,
  loading,
  empty,
  isEmpty,
  errorVariant = 'inline',
  errorAction,
  children,
}: {
  query: UseQueryResult<T>
  loading: ReactNode
  empty?: ReactNode
  isEmpty?: (data: T) => boolean
  errorVariant?: 'inline' | 'page'
  errorAction?: ReactNode
  children: (data: T) => ReactNode
}) {
  const { data, error, isError, isFetching, isPlaceholderData, fetchStatus, dataUpdatedAt, refetch, failureCount, failureReason } = query
  const retry = () => void refetch()

  if (data === undefined) {
    if (isError) return <ErrorState error={error} onRetry={retry} retrying={isFetching} variant={errorVariant} action={errorAction} />
    if (fetchStatus === 'paused') return <ErrorState error={OFFLINE_ERROR} variant={errorVariant} action={errorAction} />
    return (
      <>
        {/* An attempt failed and an automatic retry is pending: say so rather than an unexplained wait. */}
        {failureCount > 0 && <RetryingNotice reason={failureReason} />}
        {loading}
      </>
    )
  }

  const refreshing = isPlaceholderData && isFetching
  return (
    <>
      {isError && <StaleBanner error={error} updatedAt={dataUpdatedAt} onRetry={retry} retrying={isFetching} />}
      <FetchingBar active={refreshing} className="-mt-0.5 mb-0" />
      <div aria-busy={refreshing || undefined} className={cn('transition-opacity', refreshing && 'pointer-events-none opacity-60')}>
        {empty !== undefined && isEmpty?.(data) ? empty : children(data)}
      </div>
    </>
  )
}
