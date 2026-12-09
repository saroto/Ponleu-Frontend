import { api, endSession, MOCK_API, tokens } from '@/lib/api'
import type { AuthLoginRequest, LoginResponse, UserDetailResponse } from '@/types/auth'

export const authService = {
  async login(payload: AuthLoginRequest) {
    if (MOCK_API) {
      const session = await api.public<LoginResponse>('POST', '/auth/login', payload)
      tokens.set(session)
    } else {
      await api.public('POST', '/auth/login', payload)
    }
  },

  getProfile() {
    return api.get<UserDetailResponse>('/auth/me')
  },

  logout: endSession,
}
