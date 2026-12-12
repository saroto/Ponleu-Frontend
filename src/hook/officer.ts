import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { ApiError, errorMessage } from '@/lib/api'
import { officerService, type OfficerFilters } from '@/service/officer.service'
import type { CreateUserRequest, UpdateUserRequest, UserDetail } from '@/types/auth'

const listKey = ['officers'] as const
const coverageKey = ['commune-coverage'] as const
const detailKey = (id: number) => ['officer', id] as const

export function useOfficers(filters: OfficerFilters) {
  return useQuery({ queryKey: [...listKey, filters], queryFn: () => officerService.list(filters) })
}

export function useActiveOfficers() {
  return useQuery({ queryKey: [...listKey, 'active-officers'], queryFn: officerService.activeOfficers })
}

export function useAssignableRoles() {
  return useQuery({ queryKey: ['officer-roles'], queryFn: officerService.roles })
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
  })
}

type OfficerChange =
  | { action: 'add' | 'replace'; codes: string[] }
  | { action: 'remove'; code: string }

export function useChangeOfficer(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: OfficerChange): Promise<UserDetail> => {
      switch (change.action) {
        case 'add': return officerService.addCommunes(id, change.codes)
        case 'replace': return officerService.replaceCommunes(id, change.codes)
        case 'remove': return officerService.removeCommune(id, change.code)
      }
    },
    scope: { id: `officer-${id}` },
    onSuccess: async (detail, change) => {
      const { toast: messages } = i18n().t
      const success = {
        add: messages.communeAssigned,
        replace: messages.communesReplaced,
        remove: messages.communeRemoved,
      }
      toast.success(success[change.action])
      await client.cancelQueries({ queryKey: detailKey(id) })
      client.setQueryData(detailKey(id), detail)
      await Promise.all([
        client.invalidateQueries({ queryKey: coverageKey }),
        ...invalidateTaskAssignments(client),
        client.invalidateQueries({ queryKey: ['referrals'] }),
        client.invalidateQueries({ queryKey: ['village-assignments'] }),
      ])
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.code === 'NOT_AN_OFFICER') {
        toast.error(i18n().t.user.unsuspendFirst)
        await client.invalidateQueries({ queryKey: detailKey(id) })
      } else {
        toast.error(errorMessage(error))
      }
    },
  })
}

function invalidateTaskAssignments(client: ReturnType<typeof useQueryClient>) {
  return [
    client.invalidateQueries({ queryKey: ['tasks', 'list'] }),
    client.invalidateQueries({ queryKey: ['tasks', 'detail'] }),
    client.invalidateQueries({ queryKey: ['tasks', 'summary'] }),
    client.invalidateQueries({ queryKey: ['oversight-dashboard'] }),
    client.invalidateQueries({ queryKey: ['my-stats'] }),
  ]
}

export function useUserSuspension(id: number) {
  const client = useQueryClient()
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: listKey }),
    client.invalidateQueries({ queryKey: ['users'] }),
    client.invalidateQueries({ queryKey: coverageKey }),
    ...invalidateTaskAssignments(client),
  ])

  return useMutation({
    scope: { id: `officer-${id}` },
    retry: false,
    mutationFn: (change: { suspend: true; reason?: string } | { suspend: false }) =>
      change.suspend ? officerService.suspend(id, change.reason) : officerService.unsuspend(id),
    onSuccess: async (result, change) => {
      await client.cancelQueries({ queryKey: detailKey(id) })
      client.setQueryData(detailKey(id), result.user)
      const { t, locale } = i18n()
      const format = new Intl.NumberFormat(locale)
      if (change.suspend) {
        toast.success(t.user.suspendedWork(format.format(result.tasksReassigned), format.format(result.tasksWaiting)))
      } else {
        toast.success(result.tasksPickedUp > 0 ? t.user.pickedUpWork(format.format(result.tasksPickedUp)) : t.user.unsuspended)
      }
      await refresh()
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && ['USER_ALREADY_SUSPENDED', 'USER_NOT_SUSPENDED'].includes(error.code)) {
        await Promise.all([client.invalidateQueries({ queryKey: detailKey(id) }), refresh()])
      }
    },
  })
}

export function useUpdateOfficer(id: number) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `officer-${id}` },
    mutationFn: (body: UpdateUserRequest) => officerService.update(id, body),
    onSuccess: async (detail, body) => {
      await client.cancelQueries({ queryKey: detailKey(id) })
      client.setQueryData(detailKey(id), detail)
      toast.success(i18n().t.user.updated)
      await Promise.all([
        client.invalidateQueries({ queryKey: listKey }),
        client.invalidateQueries({ queryKey: coverageKey }),
        ...(body.fullName || body.communeCodes || body.role ? invalidateTaskAssignments(client) : []),
      ])
    },
  })
}

export function useTransferOfficer(id: number) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `officer-${id}` },
    mutationFn: (toOfficerId: number) => officerService.transfer(id, toOfficerId),
    onSuccess: async ({ from, to }) => {
      await client.cancelQueries({ queryKey: detailKey(id) })
      client.setQueryData<UserDetail>(detailKey(id), (detail) => detail && { ...detail, user: from, communes: [] })
      await Promise.all([
        client.invalidateQueries({ queryKey: detailKey(id) }),
        client.invalidateQueries({ queryKey: detailKey(to.id) }),
        client.invalidateQueries({ queryKey: listKey }),
        client.invalidateQueries({ queryKey: coverageKey }),
        ...invalidateTaskAssignments(client),
      ])
    },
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
