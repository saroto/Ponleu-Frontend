import type { ReferralStatus, ResolutionReason } from './types'

/**
 * Referral state machine. The mock server enforces it and the detail page
 * offers only these moves. Proposed for the backend in docs/backend-contract.md.
 *
 *   PENDING_REVIEW ──> APPROVED ──> IN_ASSESSMENT ──> RESOLVED
 *        │                │   ╲          │  ▲  ╲
 *        │                │    ╲         ▼  │   ╲─> FOLLOW_UP_REQUIRED ─> IN_ASSESSMENT | RESOLVED
 *        │                │     ╲─> VERIFICATION_REQUIRED ─> IN_ASSESSMENT | RESOLVED | REJECTED
 *        └────────────────┴──> REJECTED
 *
 * RESOLVED and REJECTED are final: the DB keeps one open referral per
 * household + type, so reopening could collide with a newer one.
 */
export const TRANSITIONS: Record<ReferralStatus, ReferralStatus[]> = {
  PENDING_REVIEW: ['APPROVED', 'REJECTED'],
  APPROVED: ['IN_ASSESSMENT', 'VERIFICATION_REQUIRED', 'REJECTED'],
  IN_ASSESSMENT: ['RESOLVED', 'FOLLOW_UP_REQUIRED', 'VERIFICATION_REQUIRED'],
  VERIFICATION_REQUIRED: ['IN_ASSESSMENT', 'RESOLVED', 'REJECTED'],
  FOLLOW_UP_REQUIRED: ['IN_ASSESSMENT', 'RESOLVED'],
  RESOLVED: [],
  REJECTED: [],
}

export const isClosed = (status: ReferralStatus) => status === 'RESOLVED' || status === 'REJECTED'

export const canTransition = (from: ReferralStatus, to: ReferralStatus) => TRANSITIONS[from].includes(to)

/** Closing needs a reason (DB constraint referrals_closed_reason_chk); each target allows its own set. */
export const RESOLUTION_REASONS_FOR: Partial<Record<ReferralStatus, ResolutionReason[]>> = {
  RESOLVED: ['ASSESSMENT_COMPLETED', 'NO_ASSESSMENT_REQUIRED', 'ALREADY_COVERED'],
  REJECTED: ['DUPLICATE_REFERRAL', 'HOUSEHOLD_NOT_FOUND', 'OUT_OF_SCOPE', 'ALREADY_COVERED'],
}

/** Moves that must explain themselves in remarks. */
export const REMARKS_REQUIRED: ReadonlySet<ReferralStatus> = new Set(['REJECTED', 'VERIFICATION_REQUIRED', 'FOLLOW_UP_REQUIRED'])

export const REMARKS_MAX = 1000

/** Button label for moving *to* a status. */
export const ACTION_LABEL: Record<ReferralStatus, string> = {
  PENDING_REVIEW: 'Back to review',
  APPROVED: 'Approve',
  IN_ASSESSMENT: 'Start assessment',
  VERIFICATION_REQUIRED: 'Needs verification',
  FOLLOW_UP_REQUIRED: 'Needs follow-up',
  RESOLVED: 'Resolve',
  REJECTED: 'Reject',
}

/**
 * Resolving because the assessment was done needs at least one evidence photo on the referral.
 * The other reasons (no assessment needed, already covered) have nothing to photograph.
 */
export const EVIDENCE_REQUIRED_FOR: ReadonlySet<ResolutionReason> = new Set(['ASSESSMENT_COMPLETED'])

/** Evidence limits, shared by the upload form and the mock server. */
export const EVIDENCE = {
  /** Allowed upload types. The browser re-encodes photos to JPEG before upload. */
  contentTypes: ['image/jpeg', 'image/png', 'image/webp'] as readonly string[],
  /** Per file, after client-side downscaling. */
  maxBytes: 5 * 1024 * 1024,
  /** Original file the user picks, before downscaling. */
  maxPickBytes: 25 * 1024 * 1024,
  maxPerReferral: 20,
  captionMax: 200,
}

/** Evidence can be added or removed only while the referral is open; once closed it is the record. */
export const canEditEvidence = (status: ReferralStatus) => !isClosed(status)
