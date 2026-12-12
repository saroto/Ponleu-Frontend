import { skipToken, useQuery } from '@tanstack/react-query'
import { geographyService } from '@/service/geography.service'

// The console's location filters keep their existing geography endpoints and query keys.
const key = ['geography-directory'] as const
const staleTime = 5 * 60_000

export function useGeographyProvinces() {
  return useQuery({
    queryKey: [...key, 'provinces'],
    queryFn: geographyService.getProvinces,
    staleTime,
  })
}

export function useGeographyDistricts(provinceCode?: string) {
  return useQuery({
    queryKey: [...key, 'districts', provinceCode],
    queryFn: provinceCode ? () => geographyService.getDistricts(provinceCode) : skipToken,
    staleTime,
  })
}

export function useGeographyCommunes(districtCode?: string) {
  return useQuery({
    queryKey: [...key, 'communes', districtCode],
    queryFn: districtCode ? () => geographyService.getCommunes(districtCode) : skipToken,
    staleTime,
  })
}

export function useGeographyVillages(communeCode?: string) {
  return useQuery({
    queryKey: [...key, 'villages', communeCode],
    queryFn: communeCode ? () => geographyService.getVillages(communeCode) : skipToken,
    staleTime,
  })
}
