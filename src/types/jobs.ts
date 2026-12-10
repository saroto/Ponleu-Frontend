// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

export const JOB_STATUSES = ['FAILED', 'QUEUED', 'RUNNING', 'SUCCEEDED'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]
export const OVERSIGHT_JOB_TYPES = ['MATCH_RETURNEE', 'SEND_SUBMISSION'] as const
export type JobType = (typeof OVERSIGHT_JOB_TYPES)[number] | 'SYNC_SOURCE' | 'VERIFY_EVENT' | 'EVALUATE_EVENT' | 'RECONCILE_REFERRAL' | 'DELIVER_NOTIFICATION'
export type JobTarget = 'RETURNEE' | 'SUBMISSION' | 'CHECKPOINT' | 'EVENT' | 'REFERRAL' | 'NOTIFICATION'

export interface JobView {
  id: number
  type: JobType
  targetType: JobTarget
  targetId: number | null
  status: JobStatus
  attempts: number
  maxAttempts: number
  nextRunAt: string
  lastError: string | null
  createdAt: string
  completedAt: string | null
}
