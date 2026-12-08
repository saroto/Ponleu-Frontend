import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, refreshSession, tokens } from './api'
import type { Permission, TokenResponse, UserDetailResponse } from './types'

interface AuthContextValue {
  me: UserDetailResponse | null
  loading: boolean
  can: (permission: Permission) => boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [me, setMe] = useState<UserDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async () => {
    setMe(await api.get<UserDetailResponse>('/auth/me'))
  }, [])

  const clearSession = useCallback(() => {
    tokens.clear()
    setMe(null)
    queryClient.clear()
  }, [queryClient])

  // Restore session from the stored refresh token on first load.
  useEffect(() => {
    tokens.onExpired(clearSession)
    ;(async () => {
      try {
        if (tokens.hasRefresh() && (await refreshSession())) await loadProfile()
      } catch {
        clearSession()
      } finally {
        setLoading(false)
      }
    })()
  }, [clearSession, loadProfile])

  const login = useCallback(
    async (username: string, password: string) => {
      const data = await api.public<TokenResponse>('POST', '/auth/login', { username, password })
      tokens.set(data)
      await loadProfile()
    },
    [loadProfile],
  )

  const logout = useCallback(async () => {
    const refresh = tokens.refreshToken()
    try {
      if (refresh) await api.public('POST', '/auth/logout', { refresh_token: refresh })
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      me,
      loading,
      can: (permission) => me?.permissions.includes(permission) ?? false,
      login,
      logout,
    }),
    [me, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
