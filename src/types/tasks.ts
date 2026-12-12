import type { OfficerSummary } from './auth'
import type { Area, CommuneLocation } from './geography'
import type { Submission } from './oversight'
import type { EmploymentStatus, Priority } from './referrals'

export const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'] as const
export const TASK_TYPES = ['INITIAL_ASSESSMENT', 'REASSESSMENT', 'DATA_VERIFICATION'] as const
export const MATCH_RESULTS = ['MATCHED', 'DETAILS_DIFFER', 'NO_IDPOOR_DATA', 'NOT_CHECKED'] as const
export const UNASSIGNED_REASONS = ['MISSING_NATIONAL_ID', 'MISSING_LOCATION', 'UNKNOWN_COMMUNE', 'NO_OFFICER_FOR_COMMUNE', 'RETURNED_BY_OFFICER'] as const

export const TASK_DOCUMENT_TYPES = ['PHOTO', 'NATIONAL_ID_FRONT', 'NATIONAL_ID_BACK'] as const
export type TaskDocumentType = (typeof TASK_DOCUMENT_TYPES)[number]

export type TaskStatus = (typeof TASK_STATUSES)[number]
export type TaskSummary = Record<TaskStatus, number> & { unassigned: number }
export type TaskType = (typeof TASK_TYPES)[number]
export type MatchResult = (typeof MATCH_RESULTS)[number]
export type UnassignedReason = (typeof UNASSIGNED_REASONS)[number]

interface PersonName {
  fullNameEn: string | null
  fullNameKh: string | null
}

interface TaskPerson extends PersonName {
  nationalId: string | null
  age: number | null
  sex: string | null
}

export interface TaskListItem {
  id: number
  taskNumber: string
  type: TaskType
  priority: Priority
  status: TaskStatus
  matchResult: MatchResult
  representative: PersonName & { mlvtRecordId: string }
  location: CommuneLocation | null
  assignedOfficer: OfficerSummary | null
  unassignedReason: UnassignedReason | null
  createdAt: string
}

interface TaskLocation {
  province: Area | null
  district: Area | null
  commune: Area | null
  village: Area | null
  reportedCommuneCode: string | null
  addressText: string | null
}

interface TaskHousehold {
  householdId: string
  registrationStatus: string | null
  registrationUnit: string | null
  equityCard: { status: string | null; level: string | null; expiresOn: string | null } | null
  assessment: { status: string | null; reference: string | null; lastAssessedOn: string | null } | null
  size: number
  flags: string[]
  members: (TaskPerson & {
    relationshipToHead: string | null
    maritalStatus: string | null
    disability: string | null
    vitalStatus: string | null
    isRepresentative: boolean
  })[]
}

export interface TaskDetail extends Omit<TaskListItem, 'representative' | 'location'> {
  holdReason: string | null
  outcome: string | null
  allowedActions: string[]
  ruleCode: string | null
  reason: string | null
  recommendedAction: string | null
  differingFields: string[]
  matchEvidence: { field: string; result: string }[]
  personDataMasked: boolean
  representative: TaskPerson & { dateOfBirth: string | null; phone: string | null; documents: string[] }
  return: {
    mlvtRecordId: string
    returnDate: string | null
    returnFrom: string | null
    returnReason: string | null
    employmentStatus: EmploymentStatus | null
  }
  location: TaskLocation | null
  household: TaskHousehold | null
  linkedRecordIds: string[]
  previousTaskNumber: string | null
  updatedAt: string
  finishedAt: string | null
  visit: { savedAt: string | null; submittedAt: string | null; hasPhoto: boolean } | null
  submissions: Submission[]
  activities: {
    action: string
    fromStatus: TaskStatus | null
    toStatus: TaskStatus | null
    remarks: string | null
    performedBy: OfficerSummary | null
    createdAt: string
  }[]
}
