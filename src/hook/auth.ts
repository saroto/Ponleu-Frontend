'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import { CancelledError, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { refreshSession, tokens } from '@/lib/api'
import { authService } from '@/service/auth.service'
import type { AuthLoginRequest, ChangePasswordRequest, Permission, SessionProfile } from '@/types/auth'

/** What the navbar and sidebar need to draw themselves: never used to authorise anything. */
export interface ShellProfile {
  user: Pick<SessionProfile['user'], 'fullName' | 'username' | 'role'>
  permissions: SessionProfile['permissions']
}

interface AuthContextValue {
  me: SessionProfile | null
  loading: boolean
  /**
   * The signed-in profile for the app shell. While the session is being restored after a reload it
   * is the last profile seen in this tab, so the sidebar and navbar don't blank out; pages still wait
   * for `me` behind <Guard>, and the backend checks every call.
   */
  shell: ShellProfile | null
  isLoggingIn: boolean
  isChangingPassword: boolean
  can: (permission: Permission) => boolean
  login: (username: string, password: string) => Promise<void>
  changePassword: (payload: ChangePasswordRequest) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

const sessionKey = ['auth-session'] as const

// Kept beside the refresh token (sessionStorage, this tab only) and cleared with the session.
const SHELL_KEY = 'ponleu.shell'
const shellListeners = new Set<() => void>()
function readShell() {
  try {
    return sessionStorage.getItem(SHELL_KEY)
  } catch {
    return null
  }
}
function writeShell(me: SessionProfile | null) {
  try {
    if (me && !me.user.mustChangePassword) {
      const { fullName, username, role } = me.user
      sessionStorage.setItem(SHELL_KEY, JSON.stringify({ user: { fullName, username, role }, permissions: me.permissions }))
    } else {
      sessionStorage.removeItem(SHELL_KEY)
    }
  } catch {
    /* storage unavailable: the shell just waits for the session */
  }
  shellListeners.forEach((listener) => listener())
}
function subscribeShell(listener: () => void) {
  shellListeners.add(listener)
  return () => { shellListeners.delete(listener) }
}
function parseShell(raw: string | null): ShellProfile | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as ShellProfile
    return value?.user && Array.isArray(value.permissions) ? value : null
  } catch {
    return null
  }
}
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
  // The server render has no storage: it draws the empty shell, then hydration fills it in.
  const storedShell = useSyncExternalStore(subscribeShell, readShell, () => null)

  useEffect(() => {
    if (!loading) writeShell(me)
  }, [me, loading])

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

  useEffect(() => tokens.onExpired(clearSession), [clearSession])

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

  const { mutateAsync: savePassword, reset: resetPasswordChange, isPending: isChangingPassword } = useMutation({
    scope: mutationScope,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    mutationFn: authService.changePassword,
    onSuccess: (profile) => queryClient.setQueryData(sessionKey, profile),
  })

  const changePassword = useCallback(async (payload: ChangePasswordRequest) => {
    try {
      await savePassword(payload)
    } finally {
      resetPasswordChange()
    }
  }, [savePassword, resetPasswordChange])

  const { mutateAsync: logout } = useMutation({
    scope: mutationScope,
    networkMode: 'always',
    mutationFn: authService.logout,
    onSettled: clearSession,
  })

  const shell = useMemo<ShellProfile | null>(
    () => (me ? (me.user.mustChangePassword ? null : { user: me.user, permissions: me.permissions }) : loading ? parseShell(storedShell) : null),
    [me, loading, storedShell],
  )

  return useMemo(() => ({
    me,
    loading,
    shell,
    isLoggingIn,
    isChangingPassword,
    can: (permission: Permission) => !!me && !me.user.mustChangePassword && me.permissions.includes(permission),
    login,
    changePassword,
    logout,
  }), [me, loading, shell, isLoggingIn, isChangingPassword, login, changePassword, logout])
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
