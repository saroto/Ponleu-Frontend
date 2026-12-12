import type { OfficerSummary } from './auth'
import type { Area } from './geography'

export type { UserDetail } from './auth'

export interface CreateOfficerDto {
    username: string
    fullName: string
    password: string
    role: Role
}
export enum Role {
    ADMIN = 'ADMIN',
    OFFICER = 'OFFICER',
    SUPER_ADMIN = 'SUPER_ADMIN',
}
export type UpdateOfficerDto = Partial<CreateOfficerDto>

export interface CommuneCoverage {
  commune: Area
  openTasks: number
  officers: (OfficerSummary & { openTasks: number; active?: boolean })[]
}

export interface ResponseOfficerDto {
    id: number
    username: string
    fullName: string
    role: Role
    active: boolean
    createdAt: string
}
