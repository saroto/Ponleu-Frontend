import { useId, type ComponentProps, type ReactNode } from 'react'
import { NativeSelect, Textarea } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { COUNTRIES } from '@/constants/countries'
import { useI18n } from '@/i18n'
import { countryName, humanize } from '@/lib/format'
import type { TaskType } from '@/types/tasks'
import {
  DISABILITY_LEVELS, MARITAL_STATUSES, RELATIONSHIPS, RETURN_REASONS, SEXES, SKILL_CODES, SKILL_LEVELS, VISIT_EMPLOYMENT_STATUSES, VISIT_LIMITS, VITAL_STATUSES,
  type JobPreferences, type VisitAddress, type VisitForm, type VisitMember, type VisitSkill,
} from '@/types/visit'

const blankAddress: VisitAddress = { provinceCode: null, districtCode: null, communeCode: null, villageCode: null, line1: null }
const blankMember: VisitMember = {
  fullNameEn: '', fullNameKh: null, nationalId: null, sex: null, dateOfBirth: null,
  relationshipToHead: null, maritalStatus: null, disability: null, vitalStatus: null,
}
const blankSkill: VisitSkill = { code: 'CONSTRUCTION_WORKER', yearsExperience: null, otherText: null, level: null, learnedIn: null, certified: null }
const blankPreferences: JobPreferences = { wantsWorkAs: [], otherOccupation: null, availableFrom: null, maxTravelKm: null }
const countryCodes: readonly string[] = COUNTRIES.map(({ code }) => code)
const khmerCountryNames = new Intl.DisplayNames('km', { type: 'region', fallback: 'none' })
const countryLabels = {
  en: Object.fromEntries(COUNTRIES.map(({ code, label }) => [code, label])),
  km: Object.fromEntries(COUNTRIES.map(({ code, label }) => [code, khmerCountryNames.of(code) ?? label])),
}
const nationalIdPattern = '[A-Za-z0-9._\\-]{1,64}'
const householdPattern = '[A-Za-z0-9._\\-]{1,64}'

export function VisitFields({ form, setForm, editable, taskType, nationalIdLocked, householdFound, referralAllowed, referralReasonError }: {
  form: VisitForm
  setForm: (form: VisitForm) => void
  editable: boolean
  taskType: TaskType
  nationalIdLocked: boolean
  householdFound: boolean
  referralAllowed: boolean
  referralReasonError?: string
}) {
  const { t } = useI18n()
  const { returnee, household, skills, notes, idpoorReferral } = form
  const address = returnee.address ?? blankAddress
  const preferences = form.jobPreferences ?? blankPreferences
  const wantsWorkAs = preferences.wantsWorkAs ?? []
  const updatePreferences = (changes: Partial<JobPreferences>) => setForm({ ...form, jobPreferences: { ...preferences, ...changes } })
  const returnReasons: readonly string[] = returnee.returnReason && !RETURN_REASONS.some((reason) => reason === returnee.returnReason)
    ? [...RETURN_REASONS, returnee.returnReason] : RETURN_REASONS
  const updateReturnee = (changes: Partial<VisitForm['returnee']>) => setForm({ ...form, returnee: { ...returnee, ...changes } })
  const updateAddress = (key: keyof VisitAddress, value: string | null) => updateReturnee({ address: { ...address, [key]: value } })
  const updateHousehold = (value: VisitForm['household']) => setForm({ ...form, household: value })
  const updateMember = (index: number, changes: Partial<VisitMember>) => updateHousehold({
    ...household, members: household.members.map((member, row) => row === index ? { ...member, ...changes } : member),
  })
  const updateSkill = (index: number, changes: Partial<VisitSkill>) => setForm({
    ...form, skills: skills.map((skill, row) => row === index ? { ...skill, ...changes } : skill),
  })

  return (
    <>
      <VisitSection title={t.visit.returnee}>
        {taskType === 'DATA_VERIFICATION' && editable && (
          <p className="rounded-lg border border-brand/20 bg-brand-soft/50 p-3 text-sm">{t.visit.verifyIdentity}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField title={t.tasks.nationalId} value={returnee.nationalId} readOnly={nationalIdLocked} required={editable && taskType === 'DATA_VERIFICATION'} pattern={nationalIdPattern} maxLength={64} onValue={(nationalId) => updateReturnee({ nationalId })} />
          <TextField title={t.tasks.phone} value={returnee.phone} type="tel" pattern={'\\+?[0-9]{8,15}'} maxLength={16} onValue={(phone) => updateReturnee({ phone })} />
          <Choice title={t.tasks.employment} value={returnee.employmentStatus} options={VISIT_EMPLOYMENT_STATUSES} labels={t.employment} onValue={(employmentStatus) => updateReturnee({ employmentStatus })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <CountryField title={t.visit.returnCountry} value={returnee.returnFrom}
            onValue={(returnFrom) => updateReturnee({ returnFrom })} />
          <Choice title={t.tasks.returnReason} value={returnee.returnReason ?? null} options={returnReasons} labels={t.visit.returnReasons}
            onValue={(returnReason) => updateReturnee({ returnReason })} />
          <Choice title={t.visit.lastJob} value={returnee.lastJob ?? null} options={SKILL_CODES} labels={t.visit.values}
            onValue={(lastJob) => updateReturnee({ lastJob })} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <TextField title={t.visit.provinceCode} value={address.provinceCode} inputMode="numeric" pattern="[0-9]{2}" maxLength={2} onValue={(value) => updateAddress('provinceCode', value)} />
          <TextField title={t.visit.districtCode} value={address.districtCode} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} onValue={(value) => updateAddress('districtCode', value)} />
          <TextField title={t.visit.communeCode} value={address.communeCode} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} onValue={(value) => updateAddress('communeCode', value)} />
          <TextField title={t.visit.villageCode} value={address.villageCode} inputMode="numeric" pattern="[0-9]{8}" maxLength={8} onValue={(value) => updateAddress('villageCode', value)} />
        </div>
        <TextField title={t.visit.address} value={address.line1} maxLength={500} onValue={(value) => updateAddress('line1', value)} />
      </VisitSection>

      <VisitSection title={t.tasks.household}>
        {editable && <p className="text-sm text-muted-foreground">{householdFound ? t.visit.reviewMembers : t.visit.addAllMembers}</p>}
        <TextField title={t.tasks.householdId} value={household.householdId} pattern={householdPattern} maxLength={64}
          onValue={(householdId) => updateHousehold({ ...household, householdId })} />
        {household.members.map((member, index) => (
          <fieldset key={index} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">{t.visit.memberNumber(index + 1)}</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <TextField title={t.visit.nameEn} value={member.fullNameEn} required maxLength={200} onValue={(value) => updateMember(index, { fullNameEn: value ?? '' })} />
              <TextField title={t.visit.nameKh} value={member.fullNameKh} maxLength={200} onValue={(fullNameKh) => updateMember(index, { fullNameKh })} />
              <TextField title={t.tasks.nationalId} value={member.nationalId} pattern={nationalIdPattern} maxLength={64} onValue={(nationalId) => updateMember(index, { nationalId })} />
              <Choice title={t.tasks.sex} value={member.sex} options={SEXES} labels={t.visit.sexes} onValue={(sex) => updateMember(index, { sex })} />
              <TextField title={t.visit.birthDate} type="date" value={member.dateOfBirth} onValue={(dateOfBirth) => updateMember(index, { dateOfBirth })} />
              <Choice title={t.visit.relationship} value={member.relationshipToHead} options={RELATIONSHIPS} labels={t.visit.values} onValue={(relationshipToHead) => updateMember(index, { relationshipToHead })} />
              <Choice title={t.visit.marital} value={member.maritalStatus} options={MARITAL_STATUSES} labels={t.visit.values} onValue={(maritalStatus) => updateMember(index, { maritalStatus })} />
              <Choice title={t.visit.disability} value={member.disability} options={DISABILITY_LEVELS} labels={t.visit.values} onValue={(disability) => updateMember(index, { disability })} />
              <Choice title={t.visit.vitalStatus} value={member.vitalStatus} options={VITAL_STATUSES} labels={t.visit.values} onValue={(vitalStatus) => updateMember(index, { vitalStatus })} />
            </div>
            {editable && <Button variant="ghost" type="button" onClick={() => updateHousehold({ ...household, members: household.members.filter((_, row) => row !== index) })}>{t.visit.removeMember}</Button>}
          </fieldset>
        ))}
        {editable && <Button type="button" variant="outline" disabled={household.members.length >= VISIT_LIMITS.members} onClick={() => updateHousehold({ ...household, members: [...household.members, blankMember] })}>{t.visit.addMember}</Button>}
      </VisitSection>

      {editable && referralAllowed && (
        <VisitSection title={t.visit.idpoorReferral}>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-brand" checked={!!idpoorReferral}
              onChange={(event) => setForm({ ...form, idpoorReferral: event.target.checked ? { reason: '' } : null })} />
            {t.visit.referHousehold}
          </label>
          {idpoorReferral && (
            <div className="space-y-1.5">
              <Label htmlFor="idpoor-referral-reason">{t.visit.referralReason}</Label>
              <Textarea id="idpoor-referral-reason" required maxLength={VISIT_LIMITS.referralReason} value={idpoorReferral.reason}
                aria-invalid={referralReasonError ? true : undefined}
                aria-describedby={referralReasonError ? 'idpoor-referral-error' : undefined}
                onChange={(event) => setForm({ ...form, idpoorReferral: { reason: event.target.value } })} />
              {referralReasonError && <p id="idpoor-referral-error" role="alert" className="text-sm text-destructive">{referralReasonError}</p>}
            </div>
          )}
        </VisitSection>
      )}
      {!editable && idpoorReferral && (
        <VisitSection title={t.visit.idpoorReferral}>
          <p className="text-sm whitespace-pre-wrap wrap-anywhere">{idpoorReferral.reason}</p>
        </VisitSection>
      )}

      <VisitSection title={t.visit.skillsTitle}>
        {skills.map((skill, index) => (
          <fieldset key={index} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">{t.visit.skillNumber(index + 1)}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice title={t.visit.skill} required value={skill.code} options={SKILL_CODES} labels={t.visit.values} onValue={(code) => {
                if (code) updateSkill(index, { code, otherText: code === 'OTHER' ? skill.otherText : null })
              }} />
              <TextField title={t.visit.years} value={skill.yearsExperience?.toString() ?? null} type="number" min={0} max={60} step={1}
                onValue={(value) => updateSkill(index, { yearsExperience: value === null ? null : Number(value) })} />
              <Choice title={t.visit.skillLevel} value={skill.level ?? null} options={SKILL_LEVELS} labels={t.visit.skillLevels}
                onValue={(level) => updateSkill(index, { level })} />
              <CountryField title={t.visit.learnedIn} value={skill.learnedIn}
                onValue={(learnedIn) => updateSkill(index, { learnedIn })} />
              <Choice title={t.visit.certified} value={skill.certified == null ? null : skill.certified ? 'true' : 'false'}
                options={['true', 'false']} labels={t.visit.certification}
                onValue={(value) => updateSkill(index, { certified: value == null ? null : value === 'true' })} />
            </div>
            {skill.code === 'OTHER' && <TextField title={t.visit.otherSkill} required value={skill.otherText} maxLength={100} onValue={(otherText) => updateSkill(index, { otherText })} />}
            {editable && <Button variant="ghost" type="button" onClick={() => setForm({ ...form, skills: skills.filter((_, row) => row !== index) })}>{t.visit.removeSkill}</Button>}
          </fieldset>
        ))}
        {editable && <Button type="button" variant="outline" disabled={skills.length >= VISIT_LIMITS.skills} onClick={() => setForm({ ...form, skills: [...skills, blankSkill] })}>{t.visit.addSkill}</Button>}
      </VisitSection>

      <VisitSection title={t.visit.jobPreferences}>
        <fieldset className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 font-medium">{t.visit.wantsWorkAs}</legend>
          <p className="text-xs text-muted-foreground">{t.visit.preferencesLimit}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SKILL_CODES.map((code) => {
              const checked = wantsWorkAs.includes(code)
              return (
                <label key={code} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                  <input type="checkbox" checked={checked} disabled={!checked && wantsWorkAs.length >= VISIT_LIMITS.preferences}
                    className="accent-brand"
                    onChange={(event) => {
                      const next = event.target.checked ? [...wantsWorkAs, code] : wantsWorkAs.filter((value) => value !== code)
                      updatePreferences({ wantsWorkAs: next, otherOccupation: next.includes('OTHER') ? preferences.otherOccupation : null })
                    }} />
                  {t.visit.values[code]}
                </label>
              )
            })}
          </div>
          {wantsWorkAs.includes('OTHER') && (
            <TextField title={t.visit.otherOccupation} value={preferences.otherOccupation} maxLength={100}
              onValue={(otherOccupation) => updatePreferences({ otherOccupation })} />
          )}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField title={t.visit.availableFrom} type="date" value={preferences.availableFrom ?? null}
            onValue={(availableFrom) => updatePreferences({ availableFrom })} />
        </div>
      </VisitSection>

      <VisitSection title={t.visit.notes}>
        <div className="space-y-1.5">
          <Label htmlFor="visit-notes" className="sr-only">{t.visit.notes}</Label>
          <Textarea id="visit-notes" value={notes ?? ''} maxLength={VISIT_LIMITS.notes} onChange={(event) => setForm({ ...form, notes: event.target.value || null })} />
        </div>
      </VisitSection>
    </>
  )
}

function TextField({ title, value, onValue, ...props }: Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  title: string; value: string | null; onValue: (value: string | null) => void
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{title}</Label>
      <Input {...props} id={id} value={value ?? ''} onChange={(event) => onValue(event.target.value || null)} />
    </div>
  )
}

function CountryField({ title, value, onValue }: {
  title: string; value: string | null; onValue: (value: string | null) => void
}) {
  const { locale } = useI18n()
  const code = value?.toUpperCase() || null
  const labels = countryLabels[locale]
  const savedCountryOutsideList = code && !countryCodes.includes(code)
  return (
    <Choice title={title} value={code} onValue={onValue}
      options={savedCountryOutsideList ? [...countryCodes, code] : countryCodes}
      labels={savedCountryOutsideList ? { ...labels, [code]: countryName(code, locale) } : labels} />
  )
}

function Choice<T extends string>({ title, value, options, labels, onValue, required = false }: {
  title: string; value: T | null; options: readonly T[]; labels: Readonly<Record<string, string>>;
  onValue: (value: T | null) => void; required?: boolean
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{title}</Label>
      <NativeSelect id={id} className="w-full" required={required} value={value ?? ''} onChange={(event) => onValue(options.find((option) => option === event.target.value) ?? null)}>
        {!required && <option value="">—</option>}
        {options.map((option) => <option key={option} value={option}>{labels[option] ?? humanize(option)}</option>)}
      </NativeSelect>
    </div>
  )
}

export function VisitSection({ title, children }: { title: string; children: ReactNode }) {
  return <Card><CardHeader className="border-b"><CardTitle><h2>{title}</h2></CardTitle></CardHeader><CardContent className="space-y-4">{children}</CardContent></Card>
}
