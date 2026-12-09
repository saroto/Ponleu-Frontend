// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

// ---- envelope -------------------------------------------------------------
export interface FieldViolation {
  field: string
  message: string
}

export interface ApiEnvelope<T> {
  status: 'SUCCESS' | 'ERROR'
  code: string
  message: string
  data: T
  errors: FieldViolation[]
}

export interface PageResponse<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
}

// ---- auth / identity ------------------------------------------------------
export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'OFFICER'

export type Permission =
  | 'REFERRAL_VIEW'
  | 'REFERRAL_VIEW_ALL'
  | 'PERSON_DATA_VIEW'
  | 'USER_VIEW'
  | 'USER_MANAGE'
  | 'VILLAGE_ASSIGN'
  | 'SOURCE_VIEW'
  | 'SOURCE_SYNC'
  | 'JOB_VIEW'
  | 'JOB_RETRY'
  // Proposed (docs/backend-contract.md): not in Permission.java yet, so the real
  // backend never grants them and the matching UI stays hidden.
  | 'REFERRAL_UPDATE'
  | 'REFERRAL_ASSIGN'
  | 'AUDIT_VIEW'

export interface TokenResponse {
  token_type: string
  access_token: string
  expires_in: number
  refresh_token: string
  refresh_token_expires_in: number
}

export interface UserResponse {
  id: number
  username: string
  fullName: string
  role: Role
  active: boolean
  createdAt: string
}

export interface UserDetailResponse {
  user: UserResponse
  permissions: Permission[]
  villages: VillageLocation[]
}

export interface OfficerSummary {
  id: number
  username: string
  fullName: string
}

export interface CreateUserRequest {
  username: string
  fullName: string
  password: string
  role: Role
}

export interface VillageAssignmentResponse {
  village: VillageArea
  officers: OfficerSummary[]
}

// ---- geography ------------------------------------------------------------
export interface Area {
  code: string
  nameEn: string
  nameKh: string
}

export type VillageValidationStatus = 'VALID' | 'MALFORMED_CODE' | 'DUPLICATE_CODE' | 'PARENT_MISMATCH'

export interface VillageArea extends Area {
  id: number
  status: VillageValidationStatus
}

export interface CommuneLocation {
  province: Area
  district: Area
  commune: Area
}

export interface VillageLocation extends CommuneLocation {
  village: VillageArea
}

// ---- referrals ------------------------------------------------------------
export const REFERRAL_STATUSES = [
  'PENDING_REVIEW',
  'APPROVED',
  'IN_ASSESSMENT',
  'VERIFICATION_REQUIRED',
  'FOLLOW_UP_REQUIRED',
  'RESOLVED',
  'REJECTED',
] as const
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number]

export type ReferralType =
  | 'INITIAL_ASSESSMENT'
  | 'REASSESSMENT'
  | 'ASSISTANCE_REVIEW'
  | 'MANUAL_VERIFICATION'
  | 'DISCREPANCY_REVIEW'

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'

export type HistoryAction =
  | 'CREATED'
  | 'EVENT_LINKED'
  | 'ASSIGNED'
  | 'STATUS_CHANGED'
  | 'NOTIFICATION_QUEUED'
  | 'RECONCILED'
  | 'COMMENTED'
  // Proposed (docs/backend-contract.md)
  | 'EVIDENCE_ADDED'
  | 'EVIDENCE_REMOVED'

export const RESOLUTION_REASONS = [
  'ASSESSMENT_COMPLETED',
  'NO_ASSESSMENT_REQUIRED',
  'ALREADY_COVERED',
  'DUPLICATE_REFERRAL',
  'HOUSEHOLD_NOT_FOUND',
  'OUT_OF_SCOPE',
] as const
export type ResolutionReason = (typeof RESOLUTION_REASONS)[number]

export const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const

export type IngestionChannel = 'SCHEDULED_PULL' | 'CAMDX_PUSH' | 'COMMUNITY_SUBMISSION'
export type EventType = 'MIGRANT_RETURN' | 'JOB_LOSS' | 'COMMUNITY_REFERRAL'
export type EmploymentStatus = 'EMPLOYED' | 'UNEMPLOYED' | 'UNKNOWN'

export interface ReferralSummary {
  id: number
  referralNumber: string
  type: ReferralType
  priority: Priority
  status: ReferralStatus
  householdReference: string | null
  location: CommuneLocation
  village: VillageArea | null
  assignedOfficer: OfficerSummary | null
  createdAt: string
}

export interface LinkedEvent {
  sourceCode: string
  sourceReference: string
  transactionId: string | null
  channel: IngestionChannel
  type: EventType
  employmentStatus: EmploymentStatus
  eventDate: string
  personReference: string | null
  personNameEn: string | null
  personNameKh: string | null
}

export interface HistoryEntry {
  action: HistoryAction
  previousStatus: ReferralStatus | null
  newStatus: ReferralStatus | null
  remarks: string | null
  performedBy: OfficerSummary | null
  createdAt: string
}

export interface ReferralDetail extends ReferralSummary {
  reason: string
  recommendedAction: string
  ruleId: string
  ruleVersion: number
  baselineAssessmentReference: string | null
  baselineAssessmentDate: string | null
  resolutionReason: ResolutionReason | null
  updatedAt: string
  resolvedAt: string | null
  personDataMasked: boolean
  events: LinkedEvent[]
  history: HistoryEntry[]
  /** Proposed: today's backend omits it, so read it as `evidence ?? []`. */
  evidence?: EvidenceAttachment[]
}

/** A photo an officer attached to a referral, e.g. proof of the household visit. */
export interface EvidenceAttachment {
  id: number
  fileName: string
  contentType: string
  sizeBytes: number
  caption: string | null
  uploadedBy: OfficerSummary | null
  uploadedAt: string
}

// ---- referral workflow (proposed endpoints, see docs/backend-contract.md) ----
export interface ChangeStatusRequest {
  status: ReferralStatus
  remarks?: string
  resolutionReason?: ResolutionReason
}

export interface AssignReferralRequest {
  /** null unassigns. */
  officerId: number | null
  remarks?: string
}

export interface CommentRequest {
  remarks: string
}

export interface ReferralStats {
  total: number
  /** Not RESOLVED or REJECTED. */
  open: number
  /** Open and without an assigned officer. */
  unassigned: number
  byStatus: Record<ReferralStatus, number>
  /** Open referrals only. */
  byPriority: Record<Priority, number>
  /** Open referrals only. */
  byType: Record<ReferralType, number>
}

export interface StatsFilters {
  communeCode?: string
  districtCode?: string
}

export interface ReferralFilters {
  status?: ReferralStatus
  communeCode?: string
  districtCode?: string
  page?: number
  size?: number
}

// ---- sources / jobs -------------------------------------------------------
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

export const JOB_STATUSES = ['FAILED', 'QUEUED', 'RUNNING', 'SUCCEEDED'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]
export type JobType = 'SYNC_SOURCE' | 'VERIFY_EVENT' | 'EVALUATE_EVENT' | 'RECONCILE_REFERRAL' | 'DELIVER_NOTIFICATION'
export type JobTarget = 'CHECKPOINT' | 'EVENT' | 'REFERRAL' | 'NOTIFICATION'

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

// ---- audit log (proposed endpoint, see docs/backend-contract.md) ----------
export const AUDIT_ACTIONS = ['LOGIN', 'REFRESH', 'LOGOUT', 'VIEW', 'LIST', 'CREATE', 'UPDATE', 'ASSIGN', 'REVOKE', 'RETRY'] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]
export const AUDIT_RESOURCES = ['SESSION', 'USER', 'VILLAGE_ASSIGNMENT', 'REFERRAL', 'JOB', 'SOURCE'] as const
export type AuditResource = (typeof AUDIT_RESOURCES)[number]
export const AUDIT_OUTCOMES = ['ALLOWED', 'DENIED', 'FAILED'] as const
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number]

export interface AuditEntry {
  id: number
  actor: OfficerSummary | null
  action: AuditAction
  resource: AuditResource
  resourceId: string | null
  communeCode: string | null
  villageId: number | null
  outcome: AuditOutcome
  createdAt: string
}

export interface AuditFilters {
  action?: AuditAction
  resource?: AuditResource
  outcome?: AuditOutcome
  userId?: number
  page?: number
  size?: number
}
