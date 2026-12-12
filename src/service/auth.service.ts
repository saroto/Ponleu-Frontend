import { api, endSession, MOCK_API, tokens } from '@/lib/api'
import type { AuthLoginRequest, ChangePasswordRequest, LoginResponse, SessionProfile, UserDetail, UserDetailResponse } from '@/types/auth'

export const authService = {
  async login(payload: AuthLoginRequest) {
    if (MOCK_API) {
      const session = await api.public<LoginResponse>('POST', '/auth/login', payload)
      tokens.set(session)
    } else {
      await api.public('POST', '/auth/login', payload)
    }
  },

  async getProfile(): Promise<SessionProfile> {
    const profile = await api.get<UserDetailResponse | UserDetail>('/auth/me')
    return 'villages' in profile ? profile : { ...profile, villages: [] }
  },

  async changePassword(payload: ChangePasswordRequest): Promise<SessionProfile> {
    if (MOCK_API) {
      const session = await api.post<LoginResponse>('/auth/password', payload)
      tokens.set(session)
      return authService.getProfile()
    }
    const profile = await api.post<UserDetail>('/auth/password', payload)
    return { ...profile, villages: [] }
  },

  logout: endSession,
}
