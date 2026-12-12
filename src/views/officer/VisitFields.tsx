import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { ErrorState, NativeSelect, Textarea } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useVisitHousehold } from '@/hook/task'
import { useI18n } from '@/i18n'
import { humanize } from '@/lib/format'
import {
  DISABILITY_LEVELS, MARITAL_STATUSES, RELATIONSHIPS, SEXES, SKILL_CODES, VISIT_LIMITS, VITAL_STATUSES,
  type VisitAddress, type VisitForm, type VisitMember, type VisitSkill,
} from '@/types/visit'

const blankAddress: VisitAddress = { provinceCode: null, districtCode: null, communeCode: null, villageCode: null, addressText: null }
const blankMember: VisitMember = {
  fullNameEn: '', fullNameKh: null, nationalId: null, sex: null, dateOfBirth: null,
  relationshipToHead: null, maritalStatus: null, disability: null, vitalStatus: null,
}
const blankSkill: VisitSkill = { code: 'CONSTRUCTION_WORKER', yearsExperience: null, otherText: null }
const householdPattern = '[A-Za-z0-9._\\-]{1,64}'

export function VisitFields({ id, form, setForm, editable, nationalIdLocked, idpoorDataFound }: {
  id: string
  form: VisitForm
  setForm: (form: VisitForm) => void
  editable: boolean
  nationalIdLocked: boolean
  idpoorDataFound: boolean
}) {
  const { t } = useI18n()
  const { returnee, household, skills, notes } = form
  const address = returnee.address ?? blankAddress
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
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField title={t.tasks.nationalId} value={returnee.nationalId} readOnly={nationalIdLocked} inputMode="numeric" pattern="[0-9]{9,12}" maxLength={12} onValue={(nationalId) => updateReturnee({ nationalId })} />
          <TextField title={t.tasks.phone} value={returnee.phone} type="tel" pattern={'\\+?[0-9]{8,15}'} maxLength={16} onValue={(phone) => updateReturnee({ phone })} />
          <Choice title={t.tasks.employment} value={returnee.employmentStatus} options={['EMPLOYED', 'UNEMPLOYED', 'UNKNOWN']} labels={t.employment} onValue={(employmentStatus) => updateReturnee({ employmentStatus })} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <TextField title={t.visit.provinceCode} value={address.provinceCode} inputMode="numeric" pattern="[0-9]{2}" maxLength={2} onValue={(value) => updateAddress('provinceCode', value)} />
          <TextField title={t.visit.districtCode} value={address.districtCode} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} onValue={(value) => updateAddress('districtCode', value)} />
          <TextField title={t.visit.communeCode} value={address.communeCode} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} onValue={(value) => updateAddress('communeCode', value)} />
          <TextField title={t.visit.villageCode} value={address.villageCode} inputMode="numeric" pattern="[0-9]{8}" maxLength={8} onValue={(value) => updateAddress('villageCode', value)} />
        </div>
        <TextField title={t.visit.address} value={address.addressText} maxLength={500} onValue={(value) => updateAddress('addressText', value)} />
      </VisitSection>

      <VisitSection title={t.tasks.household}>
        <HouseholdLookup id={id} household={household} editable={editable} onChange={updateHousehold} />
        {editable && !idpoorDataFound && <p className="text-sm text-muted-foreground">{t.visit.noIdpoor}</p>}
        {household.members.map((member, index) => (
          <fieldset key={index} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">{t.visit.memberNumber(index + 1)}</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <TextField title={t.visit.nameEn} value={member.fullNameEn} required maxLength={200} onValue={(value) => updateMember(index, { fullNameEn: value ?? '' })} />
              <TextField title={t.visit.nameKh} value={member.fullNameKh} maxLength={200} onValue={(fullNameKh) => updateMember(index, { fullNameKh })} />
              <TextField title={t.tasks.nationalId} value={member.nationalId} pattern={'[0-9A-Za-z \\-]{6,20}'} maxLength={20} onValue={(nationalId) => updateMember(index, { nationalId })} />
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

      <VisitSection title={t.visit.skillsNotes}>
        {skills.map((skill, index) => (
          <fieldset key={index} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">{t.visit.skillNumber(index + 1)}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice title={t.visit.skill} required value={skill.code} options={SKILL_CODES} labels={t.visit.values} onValue={(code) => {
                if (code) updateSkill(index, { code, otherText: code === 'OTHER' ? skill.otherText : null })
              }} />
              <TextField title={t.visit.years} value={skill.yearsExperience?.toString() ?? null} type="number" min={0} max={60} step={1}
                onValue={(value) => updateSkill(index, { yearsExperience: value === null ? null : Number(value) })} />
            </div>
            {skill.code === 'OTHER' && <TextField title={t.visit.otherSkill} required value={skill.otherText} maxLength={100} onValue={(otherText) => updateSkill(index, { otherText })} />}
            {editable && <Button variant="ghost" type="button" onClick={() => setForm({ ...form, skills: skills.filter((_, row) => row !== index) })}>{t.visit.removeSkill}</Button>}
          </fieldset>
        ))}
        {editable && <Button type="button" variant="outline" disabled={skills.length >= VISIT_LIMITS.skills} onClick={() => setForm({ ...form, skills: [...skills, blankSkill] })}>{t.visit.addSkill}</Button>}
        <div className="space-y-1.5">
          <Label htmlFor="visit-notes">{t.visit.notes}</Label>
          <Textarea id="visit-notes" value={notes ?? ''} maxLength={2000} onChange={(event) => setForm({ ...form, notes: event.target.value || null })} />
        </div>
      </VisitSection>
    </>
  )
}

function HouseholdLookup({ id, household, editable, onChange }: {
  id: string; household: VisitForm['household']; editable: boolean; onChange: (value: VisitForm['household']) => void
}) {
  const { t } = useI18n()
  const [lookupId, setLookupId] = useState<string | null>(null)
  const lookup = useVisitHousehold(id, lookupId)
  const valid = new RegExp('^' + householdPattern + '$').test(household.householdId ?? '')
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <TextField title={t.tasks.householdId} value={household.householdId} pattern={householdPattern} maxLength={64} onValue={(householdId) => {
          setLookupId(null)
          onChange({ ...household, householdId })
        }} />
        {editable && <Button type="button" size="lg" variant="outline" disabled={!valid || lookup.isFetching} onClick={() => {
          if (household.householdId === lookupId) void lookup.refetch()
          else setLookupId(household.householdId)
        }}>{lookup.isFetching ? t.common.working : t.visit.lookup}</Button>}
      </div>
      {lookup.error && <ErrorState error={lookup.error} />}
      {lookup.data && (
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
          <p className="font-medium">{t.visit.householdFound(lookup.data.household.householdId ?? '', lookup.data.household.members.length)}</p>
          {lookup.data.communeCode && <p className="text-muted-foreground">{t.visit.communeCode} · {lookup.data.communeCode}</p>}
          <Button type="button" variant="secondary" onClick={() => {
            if (lookup.data) onChange(lookup.data.household)
            setLookupId(null)
          }}>{t.visit.useMembers}</Button>
        </div>
      )}
    </div>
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
