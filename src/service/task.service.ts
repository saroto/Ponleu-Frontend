import { api, ApiError } from '@/lib/api'
import type { Priority } from '@/types/referrals'
import type { MatchResult, TaskDetail, TaskDocumentType, TaskListItem, TaskStatus, TaskSummary, TaskType, UnassignedReason } from '@/types/tasks'
import type { VisitForm, VisitHouseholdLookup, VisitResponse, VisitTaskAction } from '@/types/visit'

export interface TaskFilters {
  status: TaskStatus[]
  priority: Priority[]
  type: TaskType[]
  matchResult: MatchResult[]
  unassignedReason: UnassignedReason[]
  assignee?: string
  provinceCode?: string
  districtCode?: string
  communeCode?: string
  taskNumber?: string
}

export interface TaskListOptions {
  filters: TaskFilters
  sort: string
  page: number
  perPage: number
}

export interface TaskAssignment {
  officerId: number
  communeCode: string
}

const taskPath = (id: string) => `/tasks/${encodeURIComponent(id)}`

export const taskService = {
  async list({ filters, sort, page, perPage }: TaskListOptions) {
    const result = await api.getEnvelope<TaskListItem[]>('/tasks', {
      'filter[status]': filters.status.join(','),
      'filter[priority]': filters.priority.join(','),
      'filter[type]': filters.type.join(','),
      'filter[matchResult]': filters.matchResult.join(','),
      'filter[unassignedReason]': filters.unassignedReason.join(','),
      'filter[assignee]': filters.assignee,
      'filter[provinceCode]': filters.provinceCode,
      'filter[districtCode]': filters.districtCode,
      'filter[communeCode]': filters.communeCode,
      'filter[taskNumber]': filters.taskNumber,
      sort,
      page,
      per_page: perPage,
    })
    if (!result || !Array.isArray(result.data)) {
      throw new ApiError(502, 'HTTP_502', 'The backend returned an invalid task list')
    }
    return { items: result.data, total: result.meta?.total ?? result.data.length, perPage: result.meta?.per_page ?? perPage }
  },
  summary: () => api.get<TaskSummary>('/tasks/summary'),
  document: (id: string, type: TaskDocumentType, signal: AbortSignal) =>
    api.blob(`${taskPath(id)}/documents/${type}`, signal),
  detail: (id: string) => api.get<TaskDetail>(taskPath(id)),
  assign: (id: string, assignment: TaskAssignment) =>
    api.put<TaskListItem>(`${taskPath(id)}/assignee`, assignment),
  visit: (id: string) => api.get<VisitResponse>(`${taskPath(id)}/visit`),
  saveVisit: (id: string, form: VisitForm) => api.put<VisitResponse>(`${taskPath(id)}/visit`, form),
  lookupHousehold: (id: string, householdId: string) =>
    api.get<VisitHouseholdLookup>(`${taskPath(id)}/households/${encodeURIComponent(householdId)}`),
  uploadVisitPhoto(id: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return api.upload<VisitResponse>(`${taskPath(id)}/visit/photo`, form)
  },
  visitPhoto: (id: string) => api.blob(`${taskPath(id)}/visit/photo`),
  work(id: string, { action, ...fields }: VisitTaskAction) {
    const body = action === 'start' || action === 'resume' || action === 'complete' ? undefined : fields
    return api.post<TaskListItem>(`${taskPath(id)}/${action}`, body)
  },
}
