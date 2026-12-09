// Mirrors the Java records/enums in ponleu-backend. Keep in sync by hand.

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

export interface ApiResponse<T> {
    data: T;
    message: string;
    status: number;
    error?: any;
}
