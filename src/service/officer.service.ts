import { api, ApiError } from '@/lib/api'
import type { CreateUserRequest, OfficerTransfer, Role, RoleOption, UpdateUserRequest, UserCredentialsResponse, UserDetail, UserResponse, UserSuspensionResponse } from '@/types/auth'
import type { CommuneCoverage } from '@/types/user'

export type OfficerSort = 'username' | 'fullName' | 'role' | 'createdAt'

export interface OfficerFilters {
    role?: Role
    active?: boolean
    sort: OfficerSort
    page: number
}

export const officerService = {
    async list({ role, active, sort, page }: OfficerFilters) {
        const result = await api.getEnvelope<UserResponse[]>('/users', {
            'filter[role]': role,
            'filter[active]': active,
            sort,
            per_page: 100,
            page,
        })
        if (!result || !Array.isArray(result.data)) {
            throw new ApiError(502, 'HTTP_502', 'The backend returned an invalid user list')
        }
        return { users: result.data, lastPage: Math.max(1, result.meta?.last_page ?? 1) }
    },
    async activeOfficers() {
        const filters = { role: 'OFFICER', active: true, sort: 'fullName' } as const
        const first = await officerService.list({ ...filters, page: 1 })
        const remaining = await Promise.all(Array.from({ length: first.lastPage - 1 }, (_, index) =>
            officerService.list({ ...filters, page: index + 2 })))
        return first.users.concat(...remaining.map(({ users }) => users))
    },
    roles: () => api.get<RoleOption[]>('/roles'),
    update: (id: number, body: UpdateUserRequest) => api.patch<UserDetail>(`/users/${id}`, body),
    transfer: (id: number, toOfficerId: number) => api.post<OfficerTransfer>(`/users/${id}/transfer`, { toOfficerId }),
    create: (body: CreateUserRequest) => api.post<UserCredentialsResponse>('/users', body),
    detail: (id: number) => api.get<UserDetail>(`/users/${id}`),
    replaceCommunes: (id: number, communeCodes: string[]) =>
        api.put<UserDetail>(`/users/${id}/communes`, { communeCodes }),
    addCommunes: (id: number, communeCodes: string[]) =>
        api.post<UserDetail>(`/users/${id}/communes`, { communeCodes }),
    removeCommune: (id: number, code: string) =>
        api.delete<UserDetail>(`/users/${id}/communes/${encodeURIComponent(code)}`),
    coverage: (provinceCode: string, districtCode?: string) =>
        api.get<CommuneCoverage[]>('/commune-assignments', {
            'filter[provinceCode]': provinceCode,
            'filter[districtCode]': districtCode,
            per_page: districtCode ? 100 : undefined,
        }),
    suspend: (id: number, reason?: string) => api.post<UserSuspensionResponse>(`/users/${id}/suspend`, reason ? { reason } : {}),
    unsuspend: (id: number) => api.post<UserSuspensionResponse>(`/users/${id}/unsuspend`),

    resetPassword: (id: number) => api.put<UserCredentialsResponse>(`/users/${id}/password`),
}
