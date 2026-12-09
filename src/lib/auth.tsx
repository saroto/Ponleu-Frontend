import type { ReactNode } from 'react'
import { AuthContext, useAuthSession } from '@/hook/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthSession()
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
