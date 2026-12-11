import { AlertTriangle, RotateCw } from 'lucide-react'
import { NativeSelect } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/api'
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
  // The first level that failed (lower levels depend on it). Its options stay empty, so say why.
  const failed = [provinces, districts, communes].find((q) => q.isError && !q.data)
  // "Loading…" in place of "All …" while a level's options are on their way.
  const loadingLabel = (q: { isFetching: boolean; data?: unknown }, idle: string) => (q.isFetching && !q.data ? t.state.loading : idle)

  return (
    <div className={className ?? 'flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap'}>
      <NativeSelect
        aria-label={t.location.province}
        value={value.provinceCode ?? ''}
        onChange={(e) => onChange({ provinceCode: e.target.value || undefined })}
      >
        <option value="">{loadingLabel(provinces, t.location.allProvinces)}</option>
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
        <option value="">{loadingLabel(districts, t.location.allDistricts)}</option>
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
          <option value="">{loadingLabel(communes, t.location.allCommunes)}</option>
          {communes.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {areaBoth(c)}
            </option>
          ))}
        </NativeSelect>
      )}

      {failed && (
        <p role="alert" className="col-span-full flex basis-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span>{errorMessage(failed.error)}</span>
          <Button variant="ghost" size="xs" disabled={failed.isFetching} onClick={() => void failed.refetch()}>
            <RotateCw className={failed.isFetching ? 'animate-spin' : undefined} /> {t.state.retry}
          </Button>
        </p>
      )}
    </div>
  )
}
