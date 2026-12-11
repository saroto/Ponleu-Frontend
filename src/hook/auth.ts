'use client'

import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import { CancelledError, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { refreshSession, tokens } from '@/lib/api'
import { authService } from '@/service/auth.service'
import type { AuthLoginRequest, Permission, UserDetailResponse } from '@/types/auth'

interface AuthContextValue {
  me: UserDetailResponse | null
  loading: boolean
  isLoggingIn: boolean
  can: (permission: Permission) => boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

const sessionKey = ['auth-session'] as const
const mutationScope = { id: sessionKey[0] }

const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ signal }) => {
    try {
      if (await refreshSession() && !signal.aborted) return await authService.getProfile()
    } catch {
      if (!signal.aborted) tokens.clear()
    }
    return null
  },
  staleTime: Infinity,
  networkMode: 'always',
  retry: false,
})

export function useAuthSession(): AuthContextValue {
  const queryClient = useQueryClient()
  const { data: me = null, isPending: loading } = useQuery(sessionQuery)

  const clearSession = useCallback(() => {
    tokens.clear()
    void queryClient.cancelQueries()
    queryClient.setQueryData(sessionKey, null)
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] })
    const mutations = queryClient.getMutationCache()
    for (const mutation of mutations.getAll()) {
      if (mutation.options.scope?.id === mutationScope.id && mutation.state.status === 'pending') continue
      mutations.remove(mutation)
    }
  }, [queryClient])

  // A request got 401 and the refresh failed: the session is over. Say so (once, however many
  // requests were in flight), then clear it; AuthRedirect sends the user to /login?from=here.
  useEffect(
    () =>
      tokens.onExpired(() => {
        toast.warning(i18n().t.state.sessionExpired, { id: 'session-expired' })
        clearSession()
      }),
    [clearSession],
  )

  const { mutateAsync: signIn, reset: resetLogin, isPending: isLoggingIn } = useMutation({
    scope: mutationScope,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    mutationFn: async (credentials: AuthLoginRequest) => {
      // Finish a pending session restore before sign-in can replace its cookies.
      try {
        await queryClient.fetchQuery(sessionQuery)
      } catch (error) {
        if (!(error instanceof CancelledError)) throw error
      }
      await authService.login(credentials)
      return authService.getProfile()
    },
    onSuccess: (profile) => queryClient.setQueryData(sessionKey, profile),
  })

  const login = useCallback(async (username: string, password: string) => {
    try {
      await signIn({ username, password })
    } finally {
      // Release the mutation state containing the submitted credentials.
      resetLogin()
    }
  }, [signIn, resetLogin])

  const { mutateAsync: logout } = useMutation({
    scope: mutationScope,
    networkMode: 'always',
    mutationFn: authService.logout,
    onSettled: clearSession,
  })

  return useMemo(() => ({
    me,
    loading,
    isLoggingIn,
    can: (permission: Permission) => me?.permissions.includes(permission) ?? false,
    login,
    logout,
  }), [me, loading, isLoggingIn, login, logout])
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
