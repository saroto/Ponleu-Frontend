import { NativeSelect } from '@/components/common'
import { useI18n } from '@/i18n'
import { useCommunes, useDistricts, useProvinces } from '@/lib/queries'

export interface LocationValue {
  provinceCode?: string
  districtCode?: string
  communeCode?: string
}

/**
 * Cascading Province -> District -> Commune selects.
 * Changing a level clears the levels below it.
 */
export function LocationPicker({
  value,
  onChange,
  depth = 'commune',
  className,
}: {
  value: LocationValue
  onChange: (value: LocationValue) => void
  depth?: 'district' | 'commune'
  className?: string
}) {
  const { t, areaBoth } = useI18n()
  const provinces = useProvinces()
  const districts = useDistricts(value.provinceCode)
  const communes = useCommunes(depth === 'commune' ? value.districtCode : undefined)

  return (
    <div className={className ?? 'flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap'}>
      <NativeSelect
        aria-label={t.location.province}
        value={value.provinceCode ?? ''}
        onChange={(e) => onChange({ provinceCode: e.target.value || undefined })}
      >
        <option value="">{t.location.allProvinces}</option>
        {provinces.data?.map((p) => (
          <option key={p.code} value={p.code}>
            {areaBoth(p)}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        aria-label={t.location.district}
        disabled={!value.provinceCode}
        value={value.districtCode ?? ''}
        onChange={(e) => onChange({ provinceCode: value.provinceCode, districtCode: e.target.value || undefined })}
      >
        <option value="">{t.location.allDistricts}</option>
        {districts.data?.map((d) => (
          <option key={d.code} value={d.code}>
            {areaBoth(d)}
          </option>
        ))}
      </NativeSelect>

      {depth === 'commune' && (
        <NativeSelect
          aria-label={t.location.commune}
          disabled={!value.districtCode}
          value={value.communeCode ?? ''}
          onChange={(e) => onChange({ ...value, communeCode: e.target.value || undefined })}
        >
          <option value="">{t.location.allCommunes}</option>
          {communes.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {areaBoth(c)}
            </option>
          ))}
        </NativeSelect>
      )}
    </div>
  )
}
