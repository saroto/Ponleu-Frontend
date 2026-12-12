import { NextResponse, type NextRequest } from 'next/server'
import { ACCESS_COOKIE, clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '@/lib/cookies'
import type { ApiEnvelope } from '@/types/api'
import type { LoginResponse } from '@/types/auth'

type Context = { params: Promise<{ path: string[] }> }

function backendUrl(path: string[], search: string) {
  const backend =
    process.env.API_URL?.trim() ||
    process.env.NEXT_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.API_TARGET?.trim()

  if (!backend || !URL.canParse(backend)) return null
  const url = new URL(backend)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  const base = url.pathname.replace(/\/+$/, '')
  const apiBase = base.endsWith('/api/v1') ? base : `${base}/api/v1`
  url.pathname = `${apiBase}/${path.map((part) => encodeURIComponent(part)).join('/')}`
  url.search = search
  return url
}

function apiError(status: number, code: string, message: string) {
  return NextResponse.json(
    { status: 'ERROR', code, message, data: null, errors: [] },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

function forwardResponse(upstream: Response) {
  const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  for (const name of ['content-type', 'content-disposition', 'content-security-policy', 'retry-after']) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers })
}

async function handle(request: NextRequest, { params }: Context) {
  const { path } = await params
  if (path.some((part) => part === '.' || part === '..' || /[/\\]/.test(part))) {
    return apiError(400, 'HTTP_400', 'Invalid API path')
  }

  const endpoint = path.join('/')
  const login = endpoint === 'auth/login'
  const refresh = endpoint === 'auth/refresh'
  const logout = endpoint === 'auth/logout'
  const changePassword = endpoint === 'auth/password'
  const sessionEndpoint = login || refresh || logout
  const readOnly = request.method === 'GET' || request.method === 'HEAD'
  if ((sessionEndpoint || changePassword) && request.method !== 'POST') {
    return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } })
  }
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  const sameOrigin = origin === request.nextUrl.origin || (host && (origin === `https://${host}` || origin === `http://${host}`))
  if (!readOnly && origin && !sameOrigin) {
    return apiError(403, 'FORBIDDEN', 'Cross-origin request denied')
  }

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value
  if ((refresh || logout) && !refreshToken) {
    const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
    clearAuthCookies(response)
    return response
  }

  const headers = new Headers()
  for (const name of ['accept', 'content-type']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value
  if (!sessionEndpoint && accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  try {
    const options: RequestInit & { duplex?: 'half' } = {
      method: request.method,
      headers,
      cache: 'no-store',
      redirect: 'error',
    }
    if (refresh || logout) {
      headers.set('Content-Type', 'application/json')
      options.body = JSON.stringify({ refresh_token: refreshToken })
    } else if (!readOnly && request.body) {
      options.body = request.body
      options.duplex = 'half'
    }

    const url = backendUrl(path, request.nextUrl.search)
    if (!url) {
      const response = apiError(502, 'HTTP_502', 'Backend URL is missing or invalid. Set API_URL to an absolute HTTP or HTTPS URL.')
      if (logout) clearAuthCookies(response)
      return response
    }
    const upstream = await fetch(url, options)

    if ((login || refresh || changePassword) && upstream.ok) {
      const envelope: ApiEnvelope<LoginResponse> = await upstream.json()
      if (envelope.status === 'ERROR') {
        const response = NextResponse.json({ ...envelope, data: null }, {
          status: upstream.status,
          headers: { 'Cache-Control': 'no-store' },
        })
        if (refresh) clearAuthCookies(response)
        return response
      }
      const session = envelope.data
      if (!session?.access_token || !session.refresh_token || (changePassword && !session.profile?.user)) {
        return apiError(502, 'HTTP_502', 'Backend returned an invalid session')
      }
      const response = NextResponse.json({ ...envelope, data: changePassword ? session.profile : true }, {
        status: upstream.status,
        headers: { 'Cache-Control': 'no-store' },
      })
      setAuthCookies(response, session)
      return response
    }

    const response = forwardResponse(upstream)
    if (logout || (refresh && (upstream.status === 400 || upstream.status === 401 || upstream.status === 403))) {
      clearAuthCookies(response)
    }
    return response
  } catch {
    const response = apiError(502, 'HTTP_502', 'Backend request failed')
    if (logout) clearAuthCookies(response)
    return response
  }
}

export { handle as GET, handle as HEAD, handle as POST, handle as PUT, handle as PATCH, handle as DELETE }
