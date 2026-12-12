import { useState } from 'react'
import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ErrorState, NativeSelect } from '@/components/common'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces } from '@/hook/geography'
import { useI18n } from '@/i18n'
import type { Area } from '@/types/geography'

export interface LocationValue {
  provinceCode?: string
  districtCode?: string
  communeCode?: string
}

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

export function CommuneSelection({ selected, onChange, disabled }: {
  selected: Area[]
  onChange: (communes: Area[]) => void
  disabled: boolean
}) {
  const { t, area } = useI18n()
  const [location, setLocation] = useState<LocationValue>({})

  return (
    <fieldset disabled={disabled} className="space-y-2">
      <CommunePicker includeCommune value={location} onChange={(value, commune) => {
        setLocation({ ...value, communeCode: undefined })
        if (commune && !selected.some(({ code }) => code === commune.code)) onChange([...selected, commune])
      }} />
      {!!selected.length && (
        <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
          {selected.map((commune) => (
            <Badge key={commune.code} variant="secondary">
              {area(commune)} · {commune.code}
              <button type="button" aria-label={t.user.revoke(area(commune))} className="rounded-sm p-0.5 hover:bg-foreground/10"
                onClick={() => onChange(selected.filter(({ code }) => code !== commune.code))}>
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </fieldset>
  )
}
