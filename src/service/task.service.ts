import { api, ApiError } from '@/lib/api'
import type { Priority } from '@/types/referrals'
import type { MatchResult, TaskDetail, TaskListItem, TaskStatus, TaskSummary, TaskType, UnassignedReason } from '@/types/tasks'
import { VISIT_LIMITS, type JobPreferences, type VisitAddress, type VisitForm, type VisitResponse, type VisitTaskAction } from '@/types/visit'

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

type VisitPayload = Omit<VisitForm, 'jobPreferences'> & {
  jobPreferences: Omit<JobPreferences, 'otherOccupation'> | null
}
type VisitApiResponse = Omit<VisitResponse, 'form'> & { form: VisitPayload }

// Visit notes carry the occupation description because the preferences API stores skill codes.
const otherOccupationNote = 'Preferred occupation (other): '
const noteSeparator = '\n\n'

function normalizeVisit(visit: VisitApiResponse): VisitResponse {
  const { form } = visit
  const { returnee, jobPreferences, notes } = form
  const address: (VisitAddress & { addressText?: string | null }) | null = returnee.address
  const [occupationNote, ...remainingNotes] = notes?.split(noteSeparator) ?? []
  const otherOccupation = jobPreferences?.wantsWorkAs?.includes('OTHER')
    && occupationNote?.startsWith(otherOccupationNote) && !occupationNote.includes('\n')
    ? occupationNote.slice(otherOccupationNote.length).trim() || null : null
  return {
    ...visit,
    form: {
      ...form,
      returnee: {
        ...returnee,
        employmentStatus: returnee.employmentStatus === 'EMPLOYED' || returnee.employmentStatus === 'UNEMPLOYED'
          ? returnee.employmentStatus : null,
        address: address ? {
          provinceCode: address.provinceCode,
          districtCode: address.districtCode,
          communeCode: address.communeCode,
          villageCode: address.villageCode,
          line1: address.line1 === undefined ? address.addressText ?? null : address.line1,
        } : null,
        returnFrom: returnee.returnFrom ?? null,
        returnReason: returnee.returnReason ?? null,
        lastJob: returnee.lastJob ?? null,
      },
      skills: form.skills.map((skill) => ({
        ...skill,
        level: skill.level ?? null,
        learnedIn: skill.learnedIn ?? null,
        certified: skill.certified ?? null,
      })),
      jobPreferences: jobPreferences ? { ...jobPreferences, otherOccupation } : null,
      idpoorReferral: form.idpoorReferral ?? null,
      notes: otherOccupation ? remainingNotes.join(noteSeparator) || null : notes,
    },
  }
}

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
  detail: (id: string) => api.get<TaskDetail>(taskPath(id)),
  assign: (id: string, assignment: TaskAssignment) =>
    api.put<TaskListItem>(`${taskPath(id)}/assignee`, assignment),
  visit: (id: string) => api.get<VisitApiResponse>(`${taskPath(id)}/visit`).then(normalizeVisit),
  async saveVisit(id: string, form: VisitForm) {
    const { jobPreferences, notes } = form
    let payload: VisitPayload = { ...form, jobPreferences: null }
    if (jobPreferences) {
      const { otherOccupation, ...preferences } = jobPreferences
      const occupation = preferences.wantsWorkAs.includes('OTHER') ? otherOccupation?.trim() : null
      const savedNotes = occupation ? [`${otherOccupationNote}${occupation}`, notes].filter(Boolean).join(noteSeparator) : notes
      if (occupation && savedNotes && savedNotes.length > VISIT_LIMITS.notes) {
        throw new ApiError(400, 'VISIT_OTHER_OCCUPATION_NOTES_LIMIT', 'Shorten the visit notes or the other occupation to save the assessment.')
      }
      payload = { ...form, jobPreferences: preferences, notes: savedNotes }
    }
    return normalizeVisit(await api.put<VisitApiResponse>(`${taskPath(id)}/visit`, payload))
  },
  uploadVisitPhoto(id: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return api.upload<VisitApiResponse>(`${taskPath(id)}/visit/photo`, form).then(normalizeVisit)
  },
  visitPhoto: (id: string) => api.blob(`${taskPath(id)}/visit/photo`),
  work(id: string, { action, ...fields }: VisitTaskAction) {
    const body = action === 'start' || action === 'resume' || action === 'complete' ? undefined : fields
    return api.post<TaskListItem>(`${taskPath(id)}/${action}`, body)
  },
}
