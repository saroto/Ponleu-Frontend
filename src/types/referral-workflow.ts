// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.
// Some endpoints are proposed. See docs/backend-contract.md.

import type { Priority, ReferralStatus, ReferralType, ResolutionReason } from './referrals'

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
