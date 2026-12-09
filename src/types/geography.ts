// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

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
