import { api, ApiError } from '@/lib/api'
import type { JobStatus, JobView } from '@/types/jobs'
import type { ExchangeLog, OversightDashboard, Submission } from '@/types/oversight'

export interface SubmissionFilters {
  ministry?: Submission['ministry']
  taskId?: string
  /** Failed sends have no sent time (the backend sets it only on success), so only creation order is meaningful. */
  sort: 'newest' | 'oldest'
}

export interface ExchangeFilters {
  direction?: ExchangeLog['direction']
  ministry?: Submission['ministry']
  outcome?: ExchangeLog['outcome']
  transactionId?: string
  recordReference?: string
}

export interface JobFilters {
  status: JobStatus
  type?: JobView['type']
  sort: 'createdAt' | 'completedAt'
}

async function getPage<T>(path: string, query: Record<string, string | undefined>, page: number, size: number) {
  const result = await api.getEnvelope<T[]>(path, { ...query, page: page + 1, per_page: size })
  if (!result || !Array.isArray(result.data)) {
    throw new ApiError(502, 'HTTP_502', 'The backend returned an invalid list')
  }
  return { items: result.data, total: result.meta?.total ?? result.data.length, size: result.meta?.per_page ?? size }
}

export const oversightService = {
  dashboard: () => api.get<OversightDashboard>('/dashboard'),
  submissions: ({ ministry, taskId, sort }: SubmissionFilters, page: number) => getPage<Submission>('/submissions', {
    'filter[status]': 'FAILED',
    'filter[ministry]': ministry,
    'filter[taskId]': taskId,
    sort: sort === 'newest' ? '-createdAt' : 'createdAt',
  }, page, 20),
  resend: (id: number) => api.post(`/submissions/${id}/resend`),
  exchangeLogs: (filters: ExchangeFilters, page: number) => getPage<ExchangeLog>('/exchange-logs', {
    'filter[direction]': filters.direction,
    'filter[ministry]': filters.ministry,
    'filter[outcome]': filters.outcome,
    'filter[transactionId]': filters.transactionId,
    'filter[recordReference]': filters.recordReference,
  }, page, 10),
  jobs: ({ status, type, sort }: JobFilters, page: number) => getPage<JobView>('/jobs', {
    'filter[status]': status,
    'filter[type]': type,
    sort: `-${sort}`,
  }, page, 20),
  retryJob: (id: number) => api.post(`/jobs/${id}/retry`),
}
