import { skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { ApiError, errorMessage } from '@/lib/api'
import { prepareImage } from '@/lib/images'
import { oversightService } from '@/service/oversight.service'
import { taskService, type TaskAssignment, type TaskListOptions } from '@/service/task.service'
import { VISIT_LIMITS, VISIT_PHOTO_TYPES, type VisitForm, type VisitResponse, type VisitTaskAction } from '@/types/visit'

const listKey = ['tasks', 'list'] as const
const detailKey = (id: string) => ['tasks', 'detail', id] as const
const visitKey = (id: string) => ['tasks', 'visit', id] as const
const photoKey = (id: string) => ['tasks', 'visit-photo', id] as const

export function useTasks(options: TaskListOptions) {
  return useQuery({ queryKey: [...listKey, options], queryFn: () => taskService.list(options) })
}

/** The internal id of the task with this number (TSK-00000012), or null when there is none. */
export function useTaskIdByNumber(taskNumber: string | undefined) {
  return useQuery({
    queryKey: [...listKey, 'by-number', taskNumber],
    queryFn: taskNumber
      ? async () => {
          const { items } = await taskService.list({
            filters: { status: [], priority: [], type: [], matchResult: [], unassignedReason: [], taskNumber },
            sort: 'taskNumber',
            page: 1,
            perPage: 1,
          })
          return items[0]?.id ?? null
        }
      : skipToken,
    staleTime: Infinity, // a task's number never changes
  })
}

export function useTask(id: string, watchSubmissions = false) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: /^[1-9][0-9]{0,18}$/.test(id) ? () => taskService.detail(id) : skipToken,
    refetchInterval: (query) => watchSubmissions && query.state.data?.submissions.some(({ status }) => status === 'PENDING') ? 5000 : false,
  })
}

export function useAssignTask(id: string) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `task-assignee-${id}` },
    mutationFn: (assignment: TaskAssignment) => taskService.assign(id, assignment),
    onSuccess: async () => {
      toast.success(i18n().t.tasks.assigned)
      await Promise.all([
        client.invalidateQueries({ queryKey: listKey }),
        client.invalidateQueries({ queryKey: detailKey(id) }),
        client.invalidateQueries({ queryKey: ['commune-coverage'] }),
        client.invalidateQueries({ queryKey: ['oversight-dashboard'] }),
      ])
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && error.status === 409) {
        await Promise.all([
          client.invalidateQueries({ queryKey: detailKey(id) }),
          client.invalidateQueries({ queryKey: ['commune-coverage'] }),
        ])
      }
    },
  })
}

export function useVisit(id: string) {
  return useQuery({ queryKey: visitKey(id), queryFn: () => taskService.visit(id), gcTime: 0 })
}

export function useVisitHousehold(id: string, householdId: string | null) {
  return useQuery({
    queryKey: ['tasks', 'visit-household', id, householdId],
    queryFn: householdId ? () => taskService.lookupHousehold(id, householdId) : skipToken,
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
  })
}

export function useVisitPhoto(id: string, enabled: boolean) {
  return useQuery({
    queryKey: photoKey(id), queryFn: enabled ? () => taskService.visitPhoto(id) : skipToken,
    gcTime: 0, staleTime: Infinity, retry: false,
  })
}

export function useWriteVisit(id: string) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `task-work-${id}` },
    gcTime: 0,
    mutationFn: async (change: { form: VisitForm } | { photo: File }) => {
      if ('form' in change) return taskService.saveVisit(id, change.form)
      const photo = await prepareImage(change.photo)
      if (!VISIT_PHOTO_TYPES.some((type) => type === photo.type) || photo.size === 0 || photo.size > VISIT_LIMITS.photoBytes) {
        throw new Error(i18n().t.visit.invalidPhoto)
      }
      return taskService.uploadVisitPhoto(id, photo)
    },
    onSuccess: async (data, change) => {
      await client.cancelQueries({ queryKey: visitKey(id) })
      client.setQueryData<VisitResponse>(visitKey(id), (previous) =>
        'photo' in change ? { ...data, warnings: previous?.warnings ?? data.warnings } : data)
      await Promise.all([
        client.invalidateQueries({ queryKey: detailKey(id) }),
        ...('photo' in change ? [client.invalidateQueries({ queryKey: photoKey(id) })] : []),
      ])
    },
  })
}

function refreshTask(client: QueryClient, id: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: detailKey(id) }),
    client.invalidateQueries({ queryKey: listKey }),
    client.invalidateQueries({ queryKey: ['oversight-dashboard'] }),
    client.invalidateQueries({ queryKey: ['commune-coverage'] }),
  ])
}

export function useWorkTask(id: string) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `task-work-${id}` },
    mutationFn: (change: VisitTaskAction) => taskService.work(id, change),
    onSuccess: async (_, { action }) => {
      toast.success(i18n().t.visit.actionSuccess[action])
      await refreshTask(client, id)
      if (action === 'complete') await client.invalidateQueries({ queryKey: visitKey(id) })
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) await refreshTask(client, id)
    },
  })
}

export function useResendTaskSubmission(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: oversightService.resend,
    onSuccess: async () => {
      toast.success(i18n().t.oversight.resent)
      await Promise.all([
        client.invalidateQueries({ queryKey: detailKey(id) }),
        client.invalidateQueries({ queryKey: ['submissions'] }),
        client.invalidateQueries({ queryKey: ['jobs'] }),
      ])
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && error.status === 409) await client.invalidateQueries({ queryKey: detailKey(id) })
    },
  })
}
