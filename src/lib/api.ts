import axios, { isAxiosError } from 'axios'
import type { ApiEnvelope, FieldViolation } from '@/types/api'
import type { TokenResponse } from '@/types/auth'
import { i18n } from '@/i18n'

const axiosClient = axios.create({
  baseURL: '/api/v1',
  allowAbsoluteUrls: false,
  timeout: 15000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

/** true when started with `pnpm dev:mock`: requests go to src/mock/server.ts instead of Spring. */
export const MOCK_API = process.env.NEXT_PUBLIC_MOCK === 'true'

/** Error carrying the backend's ErrorCode (e.g. INVALID_CREDENTIALS, LOCATION_OUT_OF_SCOPE). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly errors: FieldViolation[]
  /** Seconds the server asked us to wait (Retry-After on 429/503), when it said. */
  readonly retryAfter?: number
  /** Correlation id from the backend (X-Request-Id), for support tickets and log lookups. */
  readonly requestId?: string

  constructor(
    status: number,
    code: string,
    message: string,
    errors: FieldViolation[] = [],
    meta: { retryAfter?: number; requestId?: string } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
    this.retryAfter = meta.retryAfter
    this.requestId = meta.requestId
  }
}

/** Client-side failure codes (status 0: no HTTP response at all). */
export const NETWORK_ERROR = 'NETWORK_ERROR'
export const TIMEOUT = 'TIMEOUT'
export const OFFLINE = 'OFFLINE'

/** Retry-After is either delay-seconds or an HTTP date. */
function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, Math.round((date - Date.now()) / 1000))
}

/** Responses are only trusted as the API envelope when they look like one (proxies can send HTML error pages). */
const isEnvelope = (body: unknown): body is ApiEnvelope<unknown> =>
  typeof body === 'object' && body !== null && 'status' in body && typeof (body as { status: unknown }).status === 'string'

// ---- browser-only mock session ----------------------------------------------
const REFRESH_KEY = 'ponleu.refresh'
let accessToken: string | null = null
let onSessionExpired: () => void = () => { }

function readRefresh(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

function writeRefresh(token: string | null) {
  try {
    if (token) sessionStorage.setItem(REFRESH_KEY, token)
    else sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    /* storage unavailable: session just won't survive reload */
  }
}

export const tokens = {
  set(response: TokenResponse) {
    accessToken = response.access_token
    writeRefresh(response.refresh_token)
  },
  clear() {
    accessToken = null
    writeRefresh(null)
  },
  hasRefresh: () => readRefresh() !== null,
  onExpired(handler: () => void) {
    onSessionExpired = handler
    return () => {
      if (onSessionExpired === handler) onSessionExpired = () => {}
    }
  },
}

// ---- refresh (single-flight so parallel 401s share one refresh) -------------
let refreshing: Promise<boolean> | null = null
let signingOut: Promise<void> | null = null

export function refreshSession(): Promise<boolean> {
  if (signingOut) return Promise.resolve(false)
  const refresh = MOCK_API ? readRefresh() : null
  if (MOCK_API && !refresh) return Promise.resolve(false)
  refreshing ??= (async () => {
    try {
      if (MOCK_API) {
        const data = await send<TokenResponse>('POST', '/auth/refresh', { refresh_token: refresh }, false)
        tokens.set(data)
        return true
      }
      return (await send<boolean>('POST', '/auth/refresh', undefined, false)) === true
    } catch {
      if (MOCK_API) tokens.clear()
      return false
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

export function endSession(): Promise<void> {
  signingOut ??= (async () => {
    try {
      await refreshing
      const refresh = MOCK_API ? readRefresh() : null
      if (MOCK_API && !refresh) return
      await send('POST', '/auth/logout', MOCK_API ? { refresh_token: refresh } : undefined, false)
    } finally {
      signingOut = null
    }
  })()
  return signingOut
}

// ---- core request ------------------------------------------------------------
type Query = Record<string, string | number | boolean | null | undefined>

function buildParams(query?: Query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  return params
}

async function send<T>(method: string, path: string, body?: unknown, auth = true, query?: Query): Promise<T> {
  const multipart = body instanceof FormData
  const params = buildParams(query)
  let status: number
  let envelope: ApiEnvelope<T> | null = null
  let meta: { retryAfter?: number; requestId?: string } = {}

  if (MOCK_API) {
    // In-browser fake backend (npm run dev:mock). Lazy-loaded so it never ships in real builds.
    const { handle } = await import('ponleu-mock')
    const mockBody = multipart ? Object.fromEntries(body.entries()) : (body as Record<string, unknown> | undefined)
    const res = await handle(method, path, Object.fromEntries(params), mockBody, auth ? accessToken : null)
    status = res.status
    envelope = res.body as ApiEnvelope<T>
  } else {
    const headers: Record<string, string> = {}
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json'

    // Fail fast when the browser knows there's no connection, instead of waiting for the timeout.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new ApiError(0, OFFLINE, 'You are offline')
    }

    let res
    try {
      res = await axiosClient.request<unknown>({
        method,
        url: path,
        params,
        headers,
        data: multipart ? body : JSON.stringify(body),
        // The API wrapper handles HTTP statuses and backend error codes together.
        validateStatus: () => true,
      })
    } catch (err) {
      // No HTTP response: DNS, refused connection, CORS, abort or timeout. Normalise to ApiError so
      // every caller (and the retry policy) handles one error type.
      if (isAxiosError(err)) {
        const timedOut = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT'
        throw new ApiError(0, timedOut ? TIMEOUT : NETWORK_ERROR, err.message)
      }
      throw err
    }
    status = res.status
    envelope = isEnvelope(res.data) ? (res.data as ApiEnvelope<T>) : null
    meta = {
      retryAfter: parseRetryAfter(res.headers['retry-after']),
      requestId: typeof res.headers['x-request-id'] === 'string' ? res.headers['x-request-id'] : undefined,
    }
  }

  if (status >= 400 || envelope?.status === 'ERROR') {
    throw new ApiError(
      status,
      envelope?.code || 'HTTP_' + status,
      envelope?.message || 'Request failed',
      envelope?.errors ?? [],
      meta,
    )
  }
  return envelope?.data as T
}

/** Authenticated request: on 401 it refreshes once and retries. */
async function request<T>(method: string, path: string, opts: { body?: unknown; query?: Query } = {}): Promise<T> {
  return withSession(() => send<T>(method, path, opts.body, true, opts.query))
}

async function withSession<T>(sendRequest: () => Promise<T>): Promise<T> {
  if (MOCK_API && !accessToken && tokens.hasRefresh()) await refreshSession()
  try {
    return await sendRequest()
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err
    if (await refreshSession()) {
      try {
        return await sendRequest()
      } catch (retryErr) {
        // Fresh tokens and still 401: the account was disabled or the session revoked server-side.
        // Treat it as the end of the session rather than failing silently (401s show no toast).
        if (retryErr instanceof ApiError && retryErr.status === 401) onSessionExpired()
        throw retryErr
      }
    }
    onSessionExpired()
    throw err
  }
}

/** GET a binary resource (e.g. an evidence photo) with the access token; refreshes once on 401. */
async function fetchBlob(path: string): Promise<Blob> {
  return withSession(async () => {
    if (MOCK_API) {
      const { handleBlob } = await import('ponleu-mock')
      const res = await handleBlob(path, accessToken)
      if (res.status >= 400) throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
      return res.blob!
    }
    let res
    try {
      res = await axiosClient.get<Blob>(path, { responseType: 'blob', validateStatus: () => true })
    } catch (err) {
      if (isAxiosError(err)) throw new ApiError(0, err.code === 'ECONNABORTED' ? TIMEOUT : NETWORK_ERROR, err.message)
      throw err
    }
    if (res.status < 200 || res.status >= 300) {
      throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
    }
    return res.data
  })
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, { body, query }),
  put: <T>(path: string, body?: unknown, query?: Query) => request<T>('PUT', path, { body, query }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T>(path: string) => request<T>('DELETE', path),
  /** multipart/form-data POST (file uploads). */
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, { body: form }),
  blob: fetchBlob,
  /** Unauthenticated calls (login/logout). */
  public: <T>(method: string, path: string, body?: unknown) => send<T>(method, path, body, false),
}

/**
 * User-facing text for an error, in the active language. API errors are translated by their
 * code; codes the dictionary doesn't know yet show the server's (English) message. Field
 * violations come from the server's validator and stay as sent.
 */
export function errorMessage(err: unknown): string {
  const { t } = i18n()
  if (err instanceof ApiError) {
    if (err.code === OFFLINE) return t.errors.offline
    if (err.code === TIMEOUT) return t.errors.timeout
    if (err.code === NETWORK_ERROR) return t.errors.network
    const message =
      t.errors[err.code] ??
      (err.code.startsWith('HTTP_')
        ? err.status === 429
          ? t.errors.rateLimited
          : err.status >= 500
            ? t.errors.generic
            : err.message
        : err.message)
    const fields = err.errors.map((e) => `${e.field}: ${e.message}`).join(', ')
    return fields ? `${message} (${fields})` : message
  }
  if (err instanceof TypeError || (isAxiosError(err) && !err.response)) return t.errors.network
  return err instanceof Error ? err.message : t.errors.generic
}
