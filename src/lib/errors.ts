import { ApiError, NETWORK_ERROR, OFFLINE, TIMEOUT } from '@/lib/api'

/**
 * What kind of failure an error is, from the user's point of view. Drives the error UI (icon,
 * title, which actions make sense) and the retry policy. One place, so every page agrees.
 */
export type ErrorKind =
  | 'offline' //      the browser has no connection
  | 'network' //      no response: server unreachable, DNS, refused
  | 'timeout' //      no response in time
  | 'unauthorized' // 401: session gone (api.ts already tried a refresh)
  | 'forbidden' //    403: signed in, but not allowed (or location out of scope)
  | 'notFound' //     404 / *_NOT_FOUND
  | 'conflict' //     409: someone else changed it first
  | 'validation' //   400 / 422 with field errors
  | 'rateLimited' //  429
  | 'unavailable' //  502 / 503 / 504: gateway or backend down, usually temporary
  | 'server' //       other 5xx
  | 'unknown' //      a thrown non-API error (bug in the client)

export function classifyError(err: unknown): ErrorKind {
  if (!(err instanceof ApiError)) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
    // fetch() rejects with TypeError when there is no response.
    return err instanceof TypeError ? 'network' : 'unknown'
  }
  if (err.code === OFFLINE) return 'offline'
  if (err.code === TIMEOUT) return 'timeout'
  if (err.code === NETWORK_ERROR || err.status === 0) return 'network'
  if (err.status === 401) return 'unauthorized'
  if (err.status === 403) return 'forbidden'
  if (err.status === 404 || err.code.endsWith('_NOT_FOUND')) return 'notFound'
  if (err.status === 409) return 'conflict'
  if (err.status === 429) return 'rateLimited'
  if (err.status === 502 || err.status === 503 || err.status === 504) return 'unavailable'
  if (err.status >= 500) return 'server'
  if (err.status === 400 || err.status === 422) return 'validation'
  return 'unknown'
}

/** Failures that may succeed if the same request is simply sent again. */
const TRANSIENT: ReadonlySet<ErrorKind> = new Set(['offline', 'network', 'timeout', 'rateLimited', 'unavailable', 'server'])

export const isTransient = (err: unknown) => TRANSIENT.has(classifyError(err))

/**
 * TanStack Query retry policy for reads: retry transient failures up to twice, never client errors
 * (retrying a 403 or 404 only delays the message). Offline requests are paused and resumed by
 * TanStack's onlineManager, so they don't burn retries.
 */
export function shouldRetryQuery(failureCount: number, err: unknown) {
  const kind = classifyError(err)
  // A 429 is shown at once with a countdown on the Retry button (ErrorState) instead of the page
  // silently waiting out Retry-After behind a skeleton.
  if (kind === 'rateLimited') return false
  return TRANSIENT.has(kind) && failureCount < 2
}

/** Exponential backoff (1 s, 2 s, 4 s … capped at 15 s), or the server's Retry-After when it sent one. */
export function retryDelay(attempt: number, err: unknown) {
  if (err instanceof ApiError && err.retryAfter !== undefined) return Math.min(err.retryAfter, 60) * 1000
  return Math.min(1000 * 2 ** attempt, 15_000)
}

/**
 * The resource itself is no longer available to this user (deleted, or access revoked). A detail page
 * must then show its "Not found" / "No access" page even if an older copy is cached: a stale copy of
 * something that's gone is misleading.
 */
export function isGone(err: unknown) {
  const kind = classifyError(err)
  return kind === 'notFound' || kind === 'forbidden'
}

/** Short technical reference shown under error messages: lets support match a report to the logs. */
export function errorReference(err: unknown): string | null {
  if (!(err instanceof ApiError)) return null
  const parts = [err.status ? `HTTP ${err.status}` : null, err.code.startsWith('HTTP_') ? null : err.code, err.requestId ? `ref ${err.requestId}` : null]
  const text = parts.filter(Boolean).join(' · ')
  return text || null
}

/** Field errors keyed by field name, for showing next to form inputs. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError)) return {}
  return Object.fromEntries(err.errors.map((e) => [e.field, e.message]))
}
