// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

import type { CommuneLocation, VillageArea, VillageLocation } from './geography'

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'OFFICER'

export type Permission =
  | 'REFERRAL_VIEW'
  | 'REFERRAL_VIEW_ALL'
  | 'PERSON_DATA_VIEW'
  | 'USER_VIEW'
  | 'USER_MANAGE'
  | 'ROLE_ASSIGN'
  | 'OWN_STATS_VIEW'
  | 'VILLAGE_ASSIGN'
  | 'COMMUNE_ASSIGN'
  | 'TASK_VIEW_ALL'
  | 'TASK_VIEW'
  | 'TASK_WORK'
  | 'TASK_ASSIGN'
  | 'DASHBOARD_VIEW'
  | 'EXCHANGE_LOG_VIEW'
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
  email?: string | null
  role: Role
  active: boolean
  suspendedAt?: string | null
  suspensionReason?: string | null
  mustChangePassword?: boolean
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
  email: string
  role: Role
}

export interface VillageAssignmentResponse {
  village: VillageArea
  officers: OfficerSummary[]
}

export interface AuthLoginRequest {
  username: string
  password: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface UpdateUserRequest {
  fullName?: string
  email?: string
  role?: Role
  communeCodes?: string[]
}

export interface RoleOption {
  role: Role
  permissions: Permission[]
  assignable: boolean
}

export interface OfficerTransfer {
  from: UserResponse
  to: UserResponse
  communeCodes: string[]
  tasksTransferred: number
}

export type LoginPermission =
  | 'ROLE_ASSIGN'
  | 'OWN_STATS_VIEW'
  | 'TASK_VIEW'
  | 'TASK_VIEW_ALL'
  | 'TASK_WORK'
  | 'TASK_ASSIGN'
  | 'PERSON_DATA_VIEW'
  | 'DASHBOARD_VIEW'
  | 'EXCHANGE_LOG_VIEW'
  | 'USER_VIEW'
  | 'USER_MANAGE'
  | 'COMMUNE_ASSIGN'
  | 'JOB_VIEW'
  | 'JOB_RETRY'

export interface UserDetail {
  user: UserResponse
  permissions: LoginPermission[]
  communes: CommuneLocation[]
}

export interface UserSuspensionResponse {
  user: UserDetail
  tasksReassigned: number
  tasksWaiting: number
  tasksPickedUp: number
}

export interface UserCredentialsResponse {
  account: UserDetail
  temporaryPassword: string
}

export interface SessionProfile extends Omit<UserDetailResponse, 'permissions'> {
  permissions: (Permission | LoginPermission)[]
  communes?: CommuneLocation[]
}

export interface LoginResponse extends TokenResponse {
  token_type: 'Bearer'
  profile: UserDetail
}
