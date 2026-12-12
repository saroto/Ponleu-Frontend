import { useId } from 'react'
import { ErrorState, NativeSelect } from '@/components/common'
import { Label } from '@/components/ui/label'
import { useGeographyCommunes, useGeographyDistricts, useGeographyProvinces, useGeographyVillages } from '@/hook/geography'
import { useI18n } from '@/i18n'
import type { Area } from '@/types/geography'
import type { TaskDetail } from '@/types/tasks'
import type { VisitAddress } from '@/types/visit'

export function VisitLocationFields({ address, taskLocation, onChange }: {
  address: VisitAddress
  taskLocation: TaskDetail['location']
  onChange: (address: VisitAddress) => void
}) {
  const { t } = useI18n()
  const provinces = useGeographyProvinces()
  const districts = useGeographyDistricts(address.provinceCode ?? undefined)
  const communes = useGeographyCommunes(address.districtCode ?? undefined)
  const villages = useGeographyVillages(address.communeCode ?? undefined)
  const error = provinces.error ?? districts.error ?? communes.error ?? villages.error

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <LocationSelect title={t.location.province} value={address.provinceCode} query={provinces} savedArea={taskLocation?.province}
          onChange={(provinceCode) => onChange({ ...address, provinceCode, districtCode: null, communeCode: null, villageCode: null })} />
        <LocationSelect title={t.location.district} value={address.districtCode} query={districts} savedArea={taskLocation?.district}
          disabled={!address.provinceCode}
          onChange={(districtCode) => onChange({ ...address, districtCode, communeCode: null, villageCode: null })} />
        <LocationSelect title={t.location.commune} value={address.communeCode} query={communes} savedArea={taskLocation?.commune}
          disabled={!address.districtCode}
          onChange={(communeCode) => onChange({ ...address, communeCode, villageCode: null })} />
        <LocationSelect title={t.location.village} value={address.villageCode} query={villages} savedArea={taskLocation?.village}
          disabled={!address.communeCode}
          onChange={(villageCode) => onChange({ ...address, villageCode })} />
      </div>
      {error && <ErrorState error={error} />}
    </div>
  )
}

function LocationSelect({ title, value, query, savedArea, disabled, onChange }: {
  title: string
  value: string | null
  query: { data?: Area[]; isLoading: boolean }
  savedArea?: Area | null
  disabled?: boolean
  onChange: (code: string | null) => void
}) {
  const { t, area } = useI18n()
  const id = useId()
  const options = query.data ?? []
  const hasSavedOption = options.some(({ code }) => code === value)

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{title}</Label>
      <NativeSelect id={id} className="w-full" disabled={disabled || query.isLoading} value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}>
        <option value="">{query.isLoading ? t.geography.loading : '—'}</option>
        {value && !hasSavedOption && <option value={value}>{savedArea && savedArea.code === value ? area(savedArea) : value}</option>}
        {options.map((item) => <option key={item.code} value={item.code}>{area(item)}</option>)}
      </NativeSelect>
    </div>
  )
}
