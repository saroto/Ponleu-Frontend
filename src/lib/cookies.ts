import 'server-only'
import type { NextResponse } from 'next/server'
import type { TokenResponse } from '@/types/auth'

export const ACCESS_COOKIE = 'access_token'
export const REFRESH_COOKIE = 'refresh_token'

const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
}
const accessOptions = { ...options, path: '/api/v1' }
const refreshOptions = { ...options, path: '/api/v1/auth' }

export function setAuthCookies(response: NextResponse, session: TokenResponse) {
  response.cookies.set(ACCESS_COOKIE, session.access_token, {
    ...accessOptions,
    maxAge: session.expires_in,
  })
  response.cookies.set(REFRESH_COOKIE, session.refresh_token, {
    ...refreshOptions,
    maxAge: session.refresh_token_expires_in,
  })
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, '', { ...accessOptions, maxAge: 0 })
  response.cookies.set(REFRESH_COOKIE, '', { ...refreshOptions, maxAge: 0 })
}
