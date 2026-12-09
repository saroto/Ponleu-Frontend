// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

export type SourceKind = 'EVENT_PROVIDER' | 'VERIFICATION_PROVIDER' | 'REFERENCE_PROVIDER' | 'COMMUNITY'
export type IngestionMode = 'PULL' | 'PUSH' | 'PULL_AND_PUSH' | 'ON_DEMAND' | 'MANUAL'

export interface CheckpointStatus {
  id: number
  serviceName: string
  lastCursor: string | null
  lastSuccessfulSync: string | null
  lastAttemptAt: string | null
  consecutiveFailures: number
  lastError: string | null
}

export interface SourceStatus {
  code: string
  name: string
  kind: SourceKind
  mode: IngestionMode
  syncIntervalMinutes: number | null
  active: boolean
  checkpoints: CheckpointStatus[]
}

export interface SyncTriggered {
  sourceCode: string
  jobsQueued: number
}
