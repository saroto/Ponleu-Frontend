import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { ApiError, errorMessage } from '@/lib/api'
import { officerService, type OfficerFilters } from '@/service/officer.service'
import type { CreateUserRequest, UserDetail } from '@/types/auth'

const listKey = ['officers'] as const
const coverageKey = ['commune-coverage'] as const
const detailKey = (id: number) => ['officer', id] as const

export function useOfficers(filters: OfficerFilters) {
  return useQuery({ queryKey: [...listKey, filters], queryFn: () => officerService.list(filters) })
}

export function useOfficer(id: number) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: Number.isSafeInteger(id) && id > 0 ? () => officerService.detail(id) : skipToken,
  })
}

export function useCommuneCoverage(provinceCode?: string, districtCode?: string) {
  return useQuery({
    queryKey: [...coverageKey, provinceCode, districtCode],
    queryFn: provinceCode ? () => officerService.coverage(provinceCode, districtCode) : skipToken,
  })
}

export function useCreateOfficer() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateUserRequest) => officerService.create(body),
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n().t.toast.userCreated)
      void client.invalidateQueries({ queryKey: ['users'] })
      return client.invalidateQueries({ queryKey: listKey })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}

type OfficerChange =
  | { action: 'active'; active: boolean }
  | { action: 'add' | 'replace'; codes: string[] }
  | { action: 'remove'; code: string }

export function useChangeOfficer(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: OfficerChange): Promise<UserDetail> => {
      switch (change.action) {
        case 'active': return officerService.setActive(id, change.active)
        case 'add': return officerService.addCommunes(id, change.codes)
        case 'replace': return officerService.replaceCommunes(id, change.codes)
        case 'remove': return officerService.removeCommune(id, change.code)
      }
    },
    scope: { id: `officer-${id}` },
    onSuccess: async (detail, change) => {
      const { toast: messages } = i18n().t
      const success = {
        active: messages.userStatusUpdated,
        add: messages.communeAssigned,
        replace: messages.communesReplaced,
        remove: messages.communeRemoved,
      }
      toast.success(success[change.action])
      await client.cancelQueries({ queryKey: detailKey(id) })
      client.setQueryData(detailKey(id), detail)
      await Promise.all([
        client.invalidateQueries({ queryKey: coverageKey }),
        client.invalidateQueries({ queryKey: ['referrals'] }),
        client.invalidateQueries({ queryKey: ['village-assignments'] }),
        ...(change.action === 'active' ? [
          client.invalidateQueries({ queryKey: listKey }),
          client.invalidateQueries({ queryKey: ['users'] }),
        ] : []),
      ])
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}

export function useResetOfficerPassword(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const result = await officerService.resetPassword(id)
      if (typeof result?.temporaryPassword !== 'string' || !result.temporaryPassword) {
        throw new ApiError(502, 'HTTP_502', 'The backend did not return a temporary password')
      }
      return result.temporaryPassword
    },
    scope: { id: `officer-${id}` },
    gcTime: 0,
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: detailKey(id) })
      void client.invalidateQueries({ queryKey: listKey })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}
