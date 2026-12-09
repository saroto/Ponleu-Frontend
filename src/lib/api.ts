import type { ApiEnvelope, FieldViolation, TokenResponse } from './types'
import { i18n } from '@/i18n'

const BASE = '/api/v1'

/** true when started with `pnpm dev:mock`: requests go to src/mock/server.ts instead of Spring. */
export const MOCK_API = process.env.NEXT_PUBLIC_MOCK === 'true'

/** Error carrying the backend's ErrorCode (e.g. INVALID_CREDENTIALS, LOCATION_OUT_OF_SCOPE). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly errors: FieldViolation[]

  constructor(status: number, code: string, message: string, errors: FieldViolation[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.errors = errors
  }
}

// ---- token storage ---------------------------------------------------------
// Access token lives in memory only. Refresh token in sessionStorage so a page
// reload keeps you logged in (hackathon trade-off; an httpOnly cookie is better).
const REFRESH_KEY = 'ponleu.refresh'
let accessToken: string | null = null
let onSessionExpired: () => void = () => {}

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
  refreshToken: readRefresh,
  onExpired(handler: () => void) {
    onSessionExpired = handler
  },
}

// ---- refresh (single-flight so parallel 401s share one refresh) -------------
let refreshing: Promise<boolean> | null = null

export function refreshSession(): Promise<boolean> {
  const refresh = readRefresh()
  if (!refresh) return Promise.resolve(false)
  refreshing ??= (async () => {
    try {
      const data = await send<TokenResponse>('POST', '/auth/refresh', { refresh_token: refresh }, false)
      tokens.set(data)
      return true
    } catch {
      tokens.clear()
      return false
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

// ---- core request ------------------------------------------------------------
type Query = Record<string, string | number | boolean | null | undefined>

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `${BASE}${path}${qs ? `?${qs}` : ''}`
}

async function send<T>(method: string, path: string, body?: unknown, auth = true, query?: Query): Promise<T> {
  const multipart = body instanceof FormData
  const headers: Record<string, string> = { Accept: 'application/json' }
  // FormData sets its own multipart Content-Type with the boundary.
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json'
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`

  const url = buildUrl(path, query)
  let status: number
  let envelope: ApiEnvelope<T> | null = null

  if (MOCK_API) {
    // In-browser fake backend (npm run dev:mock). Lazy-loaded so it never ships in real builds.
    const { handle } = await import('ponleu-mock')
    const params = Object.fromEntries(new URL(url, window.location.origin).searchParams)
    const mockBody = multipart ? Object.fromEntries(body.entries()) : (body as Record<string, unknown> | undefined)
    const res = await handle(method, path, params, mockBody, auth ? accessToken : null)
    status = res.status
    envelope = res.body as ApiEnvelope<T>
  } else {
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
    })
    status = res.status
    try {
      envelope = (await res.json()) as ApiEnvelope<T>
    } catch {
      /* empty or non-JSON body */
    }
  }

  if (status >= 400 || envelope?.status === 'ERROR') {
    throw new ApiError(
      status,
      envelope?.code ?? 'HTTP_' + status,
      envelope?.message ?? 'Request failed',
      envelope?.errors ?? [],
    )
  }
  return envelope?.data as T
}

/** Authenticated request: on 401 it refreshes once and retries. */
async function request<T>(method: string, path: string, opts: { body?: unknown; query?: Query } = {}): Promise<T> {
  if (!accessToken && tokens.hasRefresh()) await refreshSession()
  try {
    return await send<T>(method, path, opts.body, true, opts.query)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && (await refreshSession())) {
      return send<T>(method, path, opts.body, true, opts.query)
    }
    if (err instanceof ApiError && err.status === 401) onSessionExpired()
    throw err
  }
}

/** GET a binary resource (e.g. an evidence photo) with the access token; refreshes once on 401. */
async function fetchBlob(path: string): Promise<Blob> {
  const once = async () => {
    if (MOCK_API) {
      const { handleBlob } = await import('ponleu-mock')
      const res = await handleBlob(path, accessToken)
      if (res.status >= 400) throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
      return res.blob!
    }
    const res = await fetch(buildUrl(path), { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
    if (!res.ok) throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
    return res.blob()
  }
  if (!accessToken && tokens.hasRefresh()) await refreshSession()
  try {
    return await once()
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && (await refreshSession())) return once()
    throw err
  }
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
    const message = t.errors[err.code] ?? (err.code.startsWith('HTTP_') && err.status >= 500 ? t.errors.generic : err.message)
    const fields = err.errors.map((e) => `${e.field}: ${e.message}`).join(', ')
    return fields ? `${message} (${fields})` : message
  }
  // fetch() rejects with a TypeError when the server can't be reached at all.
  if (err instanceof TypeError) return t.errors.network
  return err instanceof Error ? err.message : t.errors.generic
}
