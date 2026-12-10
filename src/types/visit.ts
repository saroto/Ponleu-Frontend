import type { EmploymentStatus } from './referrals'

export const HOLD_REASONS = ['CANNOT_CONTACT', 'NOT_AT_ADDRESS', 'NEEDS_ANOTHER_VISIT', 'OTHER'] as const
export const CLOSE_OUTCOMES = ['NOT_FOUND', 'MOVED_AWAY', 'DECEASED', 'REFUSED', 'DUPLICATE', 'NO_VISIT_NEEDED'] as const
export const SEXES = ['M', 'F'] as const
export const RELATIONSHIPS = ['HEAD', 'SPOUSE', 'CHILD', 'CHILD_IN_LAW', 'PARENT', 'SIBLING', 'GRANDCHILD', 'OTHER_RELATIVE', 'NON_RELATIVE'] as const
export const MARITAL_STATUSES = ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'] as const
export const DISABILITY_LEVELS = ['NONE', 'MODERATE', 'SEVERE'] as const
export const VITAL_STATUSES = ['ALIVE', 'DECEASED'] as const
export const SKILL_CODES = [
  'CONSTRUCTION_WORKER', 'ELECTRICIAN', 'PLUMBER', 'MECHANIC', 'DRIVER', 'FACTORY_WORKER', 'TAILOR',
  'COOK', 'HAIRDRESSER', 'SECURITY_GUARD', 'DOMESTIC_WORKER', 'FARM_WORKER', 'FISHER', 'OTHER',
] as const

export const VISIT_LIMITS = { members: 30, skills: 10, photoBytes: 5 * 1024 * 1024 } as const
export const VISIT_PHOTO_TYPES = ['image/jpeg', 'image/png'] as const

export interface VisitAddress {
  provinceCode: string | null
  districtCode: string | null
  communeCode: string | null
  villageCode: string | null
  addressText: string | null
}

export interface VisitMember {
  nationalId: string | null
  fullNameKh: string | null
  fullNameEn: string
  sex: (typeof SEXES)[number] | null
  dateOfBirth: string | null
  relationshipToHead: (typeof RELATIONSHIPS)[number] | null
  maritalStatus: (typeof MARITAL_STATUSES)[number] | null
  disability: (typeof DISABILITY_LEVELS)[number] | null
  vitalStatus: (typeof VITAL_STATUSES)[number] | null
}

export interface VisitSkill {
  code: (typeof SKILL_CODES)[number]
  otherText: string | null
  yearsExperience: number | null
}

export interface VisitForm {
  returnee: {
    nationalId: string | null
    employmentStatus: EmploymentStatus | null
    phone: string | null
    address: VisitAddress | null
  }
  household: { householdId: string | null; members: VisitMember[] }
  skills: VisitSkill[]
  notes: string | null
}

export interface VisitResponse {
  form: VisitForm
  idpoorDataFound: boolean
  savedAt: string | null
  submittedAt: string | null
  hasPhoto: boolean
  warnings: string[]
}

export interface VisitHouseholdLookup {
  household: VisitForm['household']
  communeCode: string | null
}

export type VisitTaskAction =
  | { action: 'start' | 'resume' | 'complete' }
  | { action: 'hold'; holdReason: (typeof HOLD_REASONS)[number]; remarks: string }
  | { action: 'close'; outcome: (typeof CLOSE_OUTCOMES)[number]; remarks: string; duplicateOfTaskNumber: string | null }
  | { action: 'hand-back'; remarks: string }
