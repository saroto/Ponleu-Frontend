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

  constructor(status: number, code: string, message: string, errors: FieldViolation[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.errors = errors
  }
}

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

async function sendEnvelope<T>(method: string, path: string, body?: unknown, auth = true, query?: Query): Promise<ApiEnvelope<T> | null> {
  const multipart = body instanceof FormData
  const params = buildParams(query)
  let status: number
  let envelope: ApiEnvelope<T> | null = null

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

    const res = await axiosClient.request<ApiEnvelope<T>>({
      method,
      url: path,
      params,
      headers,
      data: multipart ? body : JSON.stringify(body),
      // The API wrapper handles HTTP statuses and backend error codes together.
      validateStatus: () => true,
    })
    status = res.status
    envelope = res.data
  }

  if (status >= 400 || envelope?.status === 'ERROR') {
    throw new ApiError(
      status,
      envelope?.code ?? 'HTTP_' + status,
      envelope?.message ?? 'Request failed',
      envelope?.errors ?? [],
    )
  }
  return envelope
}

async function send<T>(method: string, path: string, body?: unknown, auth = true, query?: Query): Promise<T> {
  return (await sendEnvelope<T>(method, path, body, auth, query))?.data as T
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
    if (await refreshSession()) return sendRequest()
    onSessionExpired()
    throw err
  }
}

/** GET a binary resource (e.g. an evidence photo) with the access token; refreshes once on 401. */
async function fetchBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  return withSession(async () => {
    if (MOCK_API) {
      const { handleBlob } = await import('ponleu-mock')
      const res = await handleBlob(path, accessToken)
      if (res.status >= 400) throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
      return res.blob!
    }
    const res = await axiosClient.get<Blob>(path, {
      responseType: 'blob',
      signal,
      validateStatus: () => true,
    })
    if (res.status < 200 || res.status >= 300) {
      throw new ApiError(res.status, 'HTTP_' + res.status, i18n().t.errors.fileLoad)
    }
    return res.data
  })
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  getEnvelope: <T>(path: string, query?: Query) => withSession(() => sendEnvelope<T>('GET', path, undefined, true, query)),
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
  if (err instanceof TypeError || (isAxiosError(err) && !err.response)) return t.errors.network
  return err instanceof Error ? err.message : t.errors.generic
}
