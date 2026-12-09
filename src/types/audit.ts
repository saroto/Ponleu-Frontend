// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.
// Proposed endpoint. See docs/backend-contract.md.

import type { OfficerSummary } from './auth'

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
