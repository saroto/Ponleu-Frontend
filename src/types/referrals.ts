// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

import type { OfficerSummary } from './auth'
import type { CommuneLocation, VillageArea } from './geography'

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
