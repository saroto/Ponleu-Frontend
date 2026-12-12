import { api, ApiError } from '@/lib/api'
import type { Area } from '@/types/geography'

async function getAreas(path: string, filters?: Record<string, string>) {
  const data = await api.get<Area[] | { items: Area[] }>(path, {
    ...filters,
    per_page: 100,
  })
  const areas = Array.isArray(data) ? data : data?.items
  if (!Array.isArray(areas)) {
    throw new ApiError(502, 'HTTP_502', 'The backend returned an invalid geography list')
  }
  return areas
}

export const geographyService = {
  getProvinces: () => getAreas('/provinces'),
  getDistricts: (provinceCode: string) => getAreas('/districts', { 'filter[provinceCode]': provinceCode }),
  getCommunes: (districtCode: string) => getAreas('/communes', { 'filter[districtCode]': districtCode }),
  getVillages: (communeCode: string) => getAreas('/villages', { 'filter[communeCode]': communeCode }),
}
