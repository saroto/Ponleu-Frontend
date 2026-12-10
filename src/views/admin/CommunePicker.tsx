import { ErrorState, NativeSelect } from '@/components/common'
import type { LocationValue } from '@/components/LocationPicker'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces } from '@/hook/geography'
import { useI18n } from '@/i18n'
import type { Area } from '@/types/geography'

export function CommunePicker({ value, onChange, includeCommune = false }: {
  value: LocationValue
  onChange: (value: LocationValue, commune?: Area) => void
  includeCommune?: boolean
}) {
  const { t, areaBoth } = useI18n()
  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(value.provinceCode)
  const communes = useGeographyCommunes(includeCommune ? value.districtCode : undefined)
  const error = provinces.error ?? districts.error ?? communes.error

  return (
    <div className="space-y-2">
      <div className={`grid gap-2 ${includeCommune ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <NativeSelect aria-label={t.location.province} value={value.provinceCode ?? ''} disabled={provinces.isLoading}
          onChange={(e) => onChange({ provinceCode: e.target.value || undefined })}>
          <option value="">{provinces.isLoading ? t.geography.loading : t.location.allProvinces}</option>
          {provinces.data?.map((item) => <option key={item.code} value={item.code}>{areaBoth(item)}</option>)}
        </NativeSelect>
        <NativeSelect aria-label={t.location.district} value={value.districtCode ?? ''} disabled={!value.provinceCode || districts.isLoading}
          onChange={(e) => onChange({ provinceCode: value.provinceCode, districtCode: e.target.value || undefined })}>
          <option value="">{districts.isLoading ? t.geography.loading : t.location.allDistricts}</option>
          {districts.data?.map((item) => <option key={item.code} value={item.code}>{areaBoth(item)}</option>)}
        </NativeSelect>
        {includeCommune && (
          <NativeSelect aria-label={t.location.commune} value={value.communeCode ?? ''} disabled={!value.districtCode || communes.isLoading}
            onChange={(e) => {
              const code = e.target.value
              onChange({ ...value, communeCode: code || undefined }, communes.data?.find((item) => item.code === code))
            }}>
            <option value="">{communes.isLoading ? t.geography.loading : t.location.allCommunes}</option>
            {communes.data?.map((item) => <option key={item.code} value={item.code}>{areaBoth(item)}</option>)}
          </NativeSelect>
        )}
      </div>
      {error && <ErrorState error={error} />}
    </div>
  )
}
