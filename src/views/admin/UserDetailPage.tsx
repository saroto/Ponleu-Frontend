'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BiName, EmptyState, ErrorState, PageHeader } from '@/components/common'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LocationPicker, type LocationValue } from '@/components/LocationPicker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import {
  useAssignCommunes,
  useReplaceVillages,
  useRevokeVillage,
  useSetUserActive,
  useUser,
  useVillageAssignments,
} from '@/lib/queries'
import type { OfficerSummary, UserDetailResponse } from '@/types/auth'
import type { VillageArea, VillageLocation } from '@/types/geography'
import { manageableRoles } from '@/lib/roles'

export function UserDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  const { me, can } = useAuth()
  const { t, label } = useI18n()
  const { data, isLoading, error } = useUser(id)
  const setActive = useSetUserActive()
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)

  if (isLoading) return <Skeleton className="h-96" />
  if (error || !data) return <ErrorState error={error ?? new Error(t.user.notFound)} />

  const { user } = data
  const canManage = can('USER_MANAGE') && manageableRoles(me?.user.role).includes(user.role)

  return (
    <>
      <Link href={paths.users()} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t.user.back}
      </Link>
      <PageHeader
        title={user.fullName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{user.username}</span> · {label(t.role, user.role)} ·
            <Badge variant={user.active ? 'secondary' : 'outline'}>{user.active ? t.common.active : t.common.inactive}</Badge>
          </span>
        }
        actions={
          canManage && (
            <Button
              variant={user.active ? 'outline' : 'default'}
              disabled={setActive.isPending}
              onClick={() => (user.active ? setConfirmDeactivate(true) : setActive.mutate({ id, active: true }))}
            >
              {user.active ? t.user.deactivate : t.user.activate}
            </Button>
          )
        }
      />

      {confirmDeactivate && (
        <ConfirmDialog
          title={t.user.deactivateTitle(user.fullName)}
          confirmLabel={t.user.deactivate}
          pending={setActive.isPending}
          onClose={() => setConfirmDeactivate(false)}
          onConfirm={() => setActive.mutate({ id, active: false }, { onSuccess: () => setConfirmDeactivate(false) })}
        >
          <p>{t.user.deactivateBody}</p>
          {user.role === 'OFFICER' && <p>{t.user.deactivateOfficer()}</p>}
        </ConfirmDialog>
      )}

      {user.role === 'OFFICER' && can('VILLAGE_ASSIGN') ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <AssignedVillages userId={id} villages={data.villages} />
          <AssignVillages officer={data} />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t.user.permissions}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {data.permissions.map((p) => (
              <Badge key={p} variant="secondary">
                {label(t.permission, p)}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}

/** What the backend does when an officer loses a village (FK ON DELETE SET NULL, no history row). */
function UnassignWarning({ count }: { count: number }) {
  const { t } = useI18n()
  return <p>{t.user.unassignWarning(count)}</p>
}

function AssignedVillages({ userId, villages }: { userId: number; villages: VillageLocation[] }) {
  const { t, area } = useI18n()
  const revoke = useRevokeVillage()
  const [revoking, setRevoking] = useState<VillageLocation | null>(null)
  const byCommune = useMemo(() => {
    const groups = new Map<string, VillageLocation[]>()
    villages.forEach((v) => groups.set(v.commune.code, [...(groups.get(v.commune.code) ?? []), v]))
    return [...groups.values()]
  }, [villages])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.user.assigned(villages.length)}</CardTitle>
        <CardDescription>{t.user.assignedDesc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {villages.length === 0 && <EmptyState>{t.user.noVillages}</EmptyState>}
        {byCommune.map((group) => (
          <div key={group[0].commune.code}>
            <div className="mb-1.5 text-sm font-medium">
              {area(group[0].commune)}{' '}
              <span className="font-normal text-muted-foreground">
                · {area(group[0].district)}, {area(group[0].province)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.map((v) => (
                <Badge key={v.village.id} variant="secondary" className="gap-1 pr-1">
                  {area(v.village)}
                  <button
                    type="button"
                    aria-label={t.user.revoke(area(v.village))}
                    className="rounded-sm p-0.5 hover:bg-foreground/10"
                    disabled={revoke.isPending}
                    onClick={() => setRevoking(v)}
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
      {revoking && (
        <ConfirmDialog
          title={t.user.removeTitle(area(revoking.village))}
          confirmLabel={t.user.removeVillage}
          pending={revoke.isPending}
          onClose={() => setRevoking(null)}
          onConfirm={() =>
            revoke.mutate({ id: userId, villageId: revoking.village.id }, { onSuccess: () => setRevoking(null) })
          }
        >
          <p>{t.user.stopsSeeing(area(revoking.village), area(revoking.commune))}</p>
          <UnassignWarning count={1} />
        </ConfirmDialog>
      )}
    </Card>
  )
}

function AssignVillages({ officer }: { officer: UserDetailResponse }) {
  const { t } = useI18n()
  const userId = officer.user.id
  const [location, setLocation] = useState<LocationValue>({})
  const communeCode = location.communeCode
  const assignments = useVillageAssignments(communeCode)

  // Villages this officer already has in the chosen commune.
  const current = officer.villages.filter((v) => v.commune.code === communeCode).map((v) => v.village.id)

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.user.assignTitle}</CardTitle>
        <CardDescription>{t.user.assignDesc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <LocationPicker value={location} onChange={setLocation} className="grid gap-2 sm:grid-cols-3" />

        {!communeCode ? (
          <EmptyState>{t.user.chooseLocation}</EmptyState>
        ) : assignments.isLoading ? (
          <Skeleton className="h-40" />
        ) : assignments.error ? (
          <ErrorState error={assignments.error} />
        ) : (
          // Keyed so the checklist resets whenever the commune or saved assignment changes.
          <VillageChecklist
            key={`${communeCode}:${current.join(',')}`}
            userId={userId}
            communeCode={communeCode}
            current={current}
            rows={assignments.data ?? []}
          />
        )}
      </CardContent>
    </Card>
  )
}

function VillageChecklist({
  userId,
  communeCode,
  current,
  rows,
}: {
  userId: number
  communeCode: string
  current: number[]
  rows: { village: VillageArea; officers: OfficerSummary[] }[]
}) {
  const { t, area } = useI18n()
  const replace = useReplaceVillages()
  const assignCommune = useAssignCommunes()
  const [selected, setSelected] = useState(() => new Set(current))
  const [confirming, setConfirming] = useState(false)
  const removed = current.filter((id) => !selected.has(id))
  const dirty = selected.size !== current.length || removed.length > 0
  const save = () =>
    replace.mutate({ id: userId, communeCode, villageIds: [...selected] }, { onSuccess: () => setConfirming(false) })

  function toggle(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  return (
    <>
      <div className="max-h-80 space-y-1 overflow-y-auto rounded-md border p-2">
        {rows.map(({ village, officers }) => {
          const others = officers.filter((o) => o.id !== userId)
          return (
            <label key={village.id} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60">
              <Checkbox
                className="mt-1"
                checked={selected.has(village.id)}
                onCheckedChange={(checked) => toggle(village.id, checked === true)}
              />
              <span className="flex-1 text-sm">
                <BiName en={village.nameEn} kh={village.nameKh} />
              </span>
              {others.length > 0 && (
                <span className="text-xs text-muted-foreground">{t.user.also(others.map((o) => o.fullName).join(', '))}</span>
              )}
            </label>
          )
        })}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          disabled={assignCommune.isPending}
          onClick={() => assignCommune.mutate({ id: userId, communeCodes: [communeCode] })}
        >
          {t.user.assignWhole}
        </Button>
        <Button
          disabled={!dirty || replace.isPending}
          onClick={() => (removed.length > 0 ? setConfirming(true) : save())}
        >
          {replace.isPending ? t.common.saving : t.user.saveN(selected.size)}
        </Button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={t.user.removeN(removed.length)}
          confirmLabel={t.user.saveAndRemove}
          pending={replace.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={save}
        >
          <p>
            {t.user.unticked(
              removed
                .map((id) => {
                  const village = rows.find((r) => r.village.id === id)?.village
                  return village ? area(village) : `#${id}`
                })
                .join(', '),
            )}
          </p>
          <UnassignWarning count={removed.length} />
        </ConfirmDialog>
      )}
    </>
  )
}
