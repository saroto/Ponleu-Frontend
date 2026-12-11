import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n, type Dictionary } from '@/i18n'
import type { PageResponse } from '@/types/api'
import type { AuditEntry, AuditFilters } from '@/types/audit'
import type {
  CreateUserRequest,
  Role,
  UserDetailResponse,
  UserResponse,
  VillageAssignmentResponse,
} from '@/types/auth'
import type { Area, VillageArea } from '@/types/geography'
import type { JobStatus, JobView } from '@/types/jobs'
import type {
  AssignReferralRequest,
  ChangeStatusRequest,
  CommentRequest,
  ReferralFilters,
  ReferralStats,
  StatsFilters,
} from '@/types/referral-workflow'
import { REFERRAL_STATUSES, type ReferralDetail, type ReferralSummary } from '@/types/referrals'
import type { SourceStatus, SyncTriggered } from '@/types/sources'
import { api, ApiError } from './api'
import { classifyError } from './errors'
import { notifyError } from './notify'

// ---- geography (static reference data, cache forever) ----------------------
const forever = { staleTime: Infinity, gcTime: Infinity }

export const useProvinces = () =>
  useQuery({ queryKey: ['geo', 'provinces'], queryFn: () => api.get<Area[]>('/geography/provinces'), ...forever })

export const useDistricts = (provinceCode?: string) =>
  useQuery({
    queryKey: ['geo', 'districts', provinceCode],
    queryFn: () => api.get<Area[]>(`/geography/provinces/${provinceCode}/districts`),
    enabled: !!provinceCode,
    ...forever,
  })

export const useCommunes = (districtCode?: string) =>
  useQuery({
    queryKey: ['geo', 'communes', districtCode],
    queryFn: () => api.get<Area[]>(`/geography/districts/${districtCode}/communes`),
    enabled: !!districtCode,
    ...forever,
  })

export const useVillages = (communeCode?: string) =>
  useQuery({
    queryKey: ['geo', 'villages', communeCode],
    queryFn: () => api.get<VillageArea[]>(`/geography/communes/${communeCode}/villages`),
    enabled: !!communeCode,
    ...forever,
  })

// ---- referrals ----------------------------------------------------------------
export const useReferrals = (filters: ReferralFilters) =>
  useQuery({
    queryKey: ['referrals', filters],
    queryFn: () => api.get<PageResponse<ReferralSummary>>('/referrals', { ...filters }),
    placeholderData: keepPreviousData,
  })

export const useReferral = (id: number, { enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: ['referral', id], queryFn: () => api.get<ReferralDetail>(`/referrals/${id}`), enabled })

/**
 * GET /referrals/stats is proposed, not built. The current backend answers it with
 * 400 (it parses "stats" as a referral id), so on 400/404/405 we fall back to one
 * size=1 list call per status, remember that, and leave the open-only breakdowns null.
 */
let statsEndpointMissing = false

export type DashboardStats =
  | (ReferralStats & { partial: false })
  | (Pick<ReferralStats, 'total' | 'open' | 'byStatus'> & { partial: true })

async function fetchStats(filters: StatsFilters): Promise<DashboardStats> {
  if (!statsEndpointMissing) {
    try {
      return { ...(await api.get<ReferralStats>('/referrals/stats', { ...filters })), partial: false }
    } catch (err) {
      if (!(err instanceof ApiError && [400, 404, 405].includes(err.status))) throw err
      statsEndpointMissing = true
    }
  }
  const pages = await Promise.all(
    REFERRAL_STATUSES.map((status) => api.get<PageResponse<ReferralSummary>>('/referrals', { ...filters, status, size: 1 })),
  )
  const byStatus = Object.fromEntries(REFERRAL_STATUSES.map((s, i) => [s, pages[i].totalItems])) as ReferralStats['byStatus']
  const total = pages.reduce((sum, p) => sum + p.totalItems, 0)
  return { partial: true, total, open: total - byStatus.RESOLVED - byStatus.REJECTED, byStatus }
}

export const useReferralStats = (filters: StatsFilters = {}) =>
  useQuery({
    queryKey: ['referrals', 'stats', filters],
    queryFn: () => fetchStats(filters),
    placeholderData: keepPreviousData,
  })

/** Success toast text, picked when the toast shows so it's in the language active at that moment. */
type ToastText = (t: Dictionary) => string
const notify = (text: ToastText) => toast.success(text(i18n().t))

/** Referral writes return the fresh detail: put it in the cache and refresh lists/stats. */
function useReferralMutation<V>(fn: (vars: V) => Promise<ReferralDetail>, success: ToastText) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (detail) => {
      notify(success)
      qc.setQueryData(['referral', detail.id], detail)
      qc.invalidateQueries({ queryKey: ['referrals'] })
      qc.invalidateQueries({ queryKey: ['audit'] })
    },
    onError: (err) => {
      notifyError(err)
      // A failed write may still have changed something (e.g. 2 of 3 photos uploaded, or someone
      // else moved the referral first): refetch so the page shows what the server has.
      qc.invalidateQueries({ queryKey: ['referral'] })
      qc.invalidateQueries({ queryKey: ['referrals'] })
    },
  })
}

export const useChangeReferralStatus = (id: number) =>
  useReferralMutation(
    (body: ChangeStatusRequest) => api.post<ReferralDetail>(`/referrals/${id}/status`, body),
    (t) => t.toast.statusUpdated,
  )

export const useAssignReferral = (id: number) =>
  useReferralMutation(
    (body: AssignReferralRequest) => api.put<ReferralDetail>(`/referrals/${id}/assignment`, body),
    (t) => t.toast.assignmentUpdated,
  )

export const useCommentReferral = (id: number) =>
  useReferralMutation((body: CommentRequest) => api.post<ReferralDetail>(`/referrals/${id}/comments`, body), (t) => t.toast.commentAdded)

/** One request per photo (the endpoint takes a single file), returning the detail after the last. */
export const useUploadEvidence = (id: number) =>
  useReferralMutation(async ({ files, caption }: { files: File[]; caption?: string }) => {
    let detail: ReferralDetail | undefined
    for (const file of files) {
      const form = new FormData()
      form.append('file', file)
      if (caption) form.append('caption', caption)
      detail = await api.upload<ReferralDetail>(`/referrals/${id}/evidence`, form)
    }
    if (!detail) throw new Error(i18n().t.toast.noPhotos)
    return detail
  }, (t) => t.toast.evidenceUploaded)

export const useDeleteEvidence = (id: number) =>
  useReferralMutation(
    (evidenceId: number) => api.delete<ReferralDetail>(`/referrals/${id}/evidence/${evidenceId}`),
    (t) => t.toast.photoRemoved,
  )

/** Evidence files never change once uploaded, so a fetched blob is good until it's evicted. */
export const useEvidenceBlob = (referralId: number, evidenceId: number) =>
  useQuery({
    queryKey: ['evidence-file', referralId, evidenceId],
    queryFn: () => api.blob(`/referrals/${referralId}/evidence/${evidenceId}/file`),
    staleTime: Infinity,
    gcTime: 10 * 60_000,
  })

// ---- users ----------------------------------------------------------------------
export const useUsers = (role?: Role) =>
  useQuery({ queryKey: ['users', role ?? 'all'], queryFn: () => api.get<UserResponse[]>('/admin/users', { role }) })

export const useUser = (id: number, { enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: ['user', id], queryFn: () => api.get<UserDetailResponse>(`/admin/users/${id}`), enabled })

export const useVillageAssignments = (communeCode?: string) =>
  useQuery({
    queryKey: ['village-assignments', communeCode],
    queryFn: () => api.get<VillageAssignmentResponse[]>('/admin/village-assignments', { communeCode }),
    enabled: !!communeCode,
  })

/**
 * Shared mutation plumbing: toast on success/error and refresh the user data.
 * `inlineErrors`: the form shows the error itself (field messages), so no toast.
 */
function useUserMutation<V, R = unknown>(fn: (vars: V) => Promise<R>, success: ToastText, { inlineErrors = false } = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      notify(success)
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['user'] })
      qc.invalidateQueries({ queryKey: ['village-assignments'] })
    },
    onError: (err) => {
      if (!inlineErrors) notifyError(err)
      // 404 (user deleted) or 409 (changed by someone else): reload, so the page shows the truth;
      // on the user detail page a 404 turns into its "Not found" page.
      const kind = classifyError(err)
      if (kind === 'notFound' || kind === 'conflict') {
        qc.invalidateQueries({ queryKey: ['users'] })
        qc.invalidateQueries({ queryKey: ['user'] })
        qc.invalidateQueries({ queryKey: ['village-assignments'] })
      }
    },
  })
}

export const useCreateUser = () =>
  useUserMutation((body: CreateUserRequest) => api.post<UserResponse>('/admin/users', body), (t) => t.toast.userCreated, {
    inlineErrors: true,
  })

export const useSetUserActive = () =>
  useUserMutation(
    ({ id, active }: { id: number; active: boolean }) => api.patch(`/admin/users/${id}/status`, { active }),
    (t) => t.toast.userStatusUpdated,
  )

export const useAssignCommunes = () =>
  useUserMutation(
    ({ id, communeCodes }: { id: number; communeCodes: string[] }) =>
      api.post(`/admin/users/${id}/communes`, { communeCodes }),
    (t) => t.toast.communeAssigned,
  )

export const useReplaceVillages = () =>
  useUserMutation(
    ({ id, communeCode, villageIds }: { id: number; communeCode: string; villageIds: number[] }) =>
      api.put(`/admin/users/${id}/villages`, { villageIds }, { communeCode }),
    (t) => t.toast.villagesUpdated,
  )

export const useRevokeVillage = () =>
  useUserMutation(
    ({ id, villageId }: { id: number; villageId: number }) => api.delete(`/admin/users/${id}/villages/${villageId}`),
    (t) => t.toast.villageRevoked,
  )

// ---- sources & jobs ---------------------------------------------------------------
export const useSources = () =>
  useQuery({ queryKey: ['sources'], queryFn: () => api.get<SourceStatus[]>('/admin/sources'), refetchInterval: 10_000 })

export const useSyncSource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api.post<SyncTriggered>(`/admin/sources/${code}/sync`),
    onSuccess: (data) => {
      notify((t) => t.toast.syncQueued(data.sourceCode, data.jobsQueued))
      qc.invalidateQueries({ queryKey: ['sources'] })
      qc.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: (err) => notifyError(err),
  })
}

export const useJobs = (status: JobStatus, limit = 50) =>
  useQuery({
    queryKey: ['jobs', status, limit],
    queryFn: () => api.get<JobView[]>('/admin/jobs', { status, limit }),
    refetchInterval: 5_000,
  })

export const useRetryJob = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<JobView>(`/admin/jobs/${id}/retry`),
    onSuccess: (job) => {
      notify((t) => t.toast.jobRequeued(job.id))
      qc.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: (err) => notifyError(err),
  })
}

// ---- audit log ---------------------------------------------------------------------
export const useAuditLog = (filters: AuditFilters) =>
  useQuery({
    queryKey: ['audit', filters],
    queryFn: () => api.get<PageResponse<AuditEntry>>('/admin/audit', { ...filters }),
    placeholderData: keepPreviousData,
  })
