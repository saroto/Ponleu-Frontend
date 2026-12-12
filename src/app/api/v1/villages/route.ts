import type { NextRequest } from 'next/server'
import villageSeed from '@/data/villages-by-commune.json'
import type { ApiEnvelope } from '@/types/api'
import type { Area } from '@/types/geography'

// Valid village records from the backend's geography seed.
const villagesByCommune: Partial<Record<string, Area[]>> = villageSeed

export function GET(request: NextRequest) {
  const communeCode = request.nextUrl.searchParams.get('filter[communeCode]')
  if (!communeCode || !/^\d{6}$/.test(communeCode)) {
    return Response.json({
      status: 'ERROR',
      code: 'VALIDATION_FAILED',
      message: 'A valid commune code is required.',
      data: null,
      errors: [],
    } satisfies ApiEnvelope<null>, { status: 400 })
  }

  return Response.json({
    status: 'SUCCESS',
    code: 'OK',
    message: 'Success',
    data: villagesByCommune[communeCode] ?? [],
    errors: [],
  } satisfies ApiEnvelope<Area[]>)
}
