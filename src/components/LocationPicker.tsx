import { NativeSelect } from '@/components/common'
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
  const provinces = useProvinces()
  const districts = useDistricts(value.provinceCode)
  const communes = useCommunes(depth === 'commune' ? value.districtCode : undefined)

  return (
    <div className={className ?? 'flex flex-wrap gap-2'}>
      <NativeSelect
        aria-label="Province"
        value={value.provinceCode ?? ''}
        onChange={(e) => onChange({ provinceCode: e.target.value || undefined })}
      >
        <option value="">All provinces</option>
        {provinces.data?.map((p) => (
          <option key={p.code} value={p.code}>
            {p.nameEn} · {p.nameKh}
          </option>
        ))}
      </NativeSelect>

      <NativeSelect
        aria-label="District"
        disabled={!value.provinceCode}
        value={value.districtCode ?? ''}
        onChange={(e) => onChange({ provinceCode: value.provinceCode, districtCode: e.target.value || undefined })}
      >
        <option value="">All districts</option>
        {districts.data?.map((d) => (
          <option key={d.code} value={d.code}>
            {d.nameEn} · {d.nameKh}
          </option>
        ))}
      </NativeSelect>

      {depth === 'commune' && (
        <NativeSelect
          aria-label="Commune"
          disabled={!value.districtCode}
          value={value.communeCode ?? ''}
          onChange={(e) => onChange({ ...value, communeCode: e.target.value || undefined })}
        >
          <option value="">All communes</option>
          {communes.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {c.nameEn} · {c.nameKh}
            </option>
          ))}
        </NativeSelect>
      )}
    </div>
  )
}
