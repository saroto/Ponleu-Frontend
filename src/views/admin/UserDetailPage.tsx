'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, KeyRound, MapPinned, Power, PowerOff, X } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ActiveLabel, BiName, DocumentTitle, EmptyState, ErrorState, InitialsAvatar } from '@/components/common'
import { CardGridSkeleton, ListSkeleton, Loading, OFFLINE_ERROR, StaleBanner } from '@/components/states'
import { ApiError } from '@/lib/api'
import { isGone } from '@/lib/errors'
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
import { cn } from '@/lib/utils'

export function UserDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  const { me, can } = useAuth()
  const { t, label } = useI18n()
  const validId = Number.isSafeInteger(id) && id > 0
  const query = useUser(id, { enabled: validId })
  const { data } = query
  const setActive = useSetUserActive()
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)
  const back = (
    <Button render={<Link href={paths.users()} />} nativeButton={false} variant="outline" size="sm">
      <ArrowLeft /> {t.user.back}
    </Button>
  )

  if (!validId) return <ErrorState variant="page" error={new ApiError(404, 'USER_NOT_FOUND', t.user.notFound)} action={back} />
  if (!data || (query.isError && isGone(query.error))) {
    if (query.isError || query.fetchStatus === 'paused')
      return (
        <>
          <DocumentTitle title={t.user.notFound} />
          <ErrorState
            variant="page"
            error={query.isError ? query.error : OFFLINE_ERROR}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
            action={back}
          />
        </>
      )
    return (
      <Loading className="space-y-6">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-28 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-2">
          <CardGridSkeleton count={1} className="lg:grid-cols-1" cardClassName="h-72" />
          <CardGridSkeleton count={1} className="lg:grid-cols-1" cardClassName="h-72" />
        </div>
      </Loading>
    )
  }

  const { user } = data
  const canManage = can('USER_MANAGE') && manageableRoles(me?.user.role).includes(user.role)

  return (
    <>
      <DocumentTitle title={user.fullName} />
      {query.isError && (
        <StaleBanner error={query.error} updatedAt={query.dataUpdatedAt} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      )}
      <Link
        href={paths.users()}
        className="touch-target mb-4 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" /> {t.user.back}
      </Link>

      {/* Profile header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs">
        <div className="flex min-w-0 items-center gap-4">
          <InitialsAvatar name={user.fullName} className={cn('size-14 text-lg', !user.active && 'opacity-60')} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight md:text-2xl">{user.fullName}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="font-mono">{user.username}</span>
              <span aria-hidden>·</span>
              <span>{label(t.role, user.role)}</span>
              <span aria-hidden>·</span>
              <ActiveLabel active={user.active} />
            </div>
          </div>
        </div>
        {canManage && (
          <Button
            variant={user.active ? 'outline' : 'default'}
            className={cn(user.active && 'text-destructive hover:bg-destructive/10 hover:text-destructive')}
            disabled={setActive.isPending}
            onClick={() => (user.active ? setConfirmDeactivate(true) : setActive.mutate({ id, active: true }))}
          >
            {user.active ? <PowerOff /> : <Power />}
            {user.active ? t.user.deactivate : t.user.activate}
          </Button>
        )}
      </div>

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
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 font-semibold">
              <KeyRound className="size-4 text-brand" aria-hidden />
              {t.user.permissions}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {data.permissions.length === 0 && <p className="text-sm text-muted-foreground">—</p>}
            {data.permissions.map((p) => (
              <Badge key={p} variant="outline" className="h-6 bg-muted/40 px-2.5 font-normal">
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
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 font-semibold">
          <MapPinned className="size-4 text-brand" aria-hidden />
          {t.user.assigned(villages.length)}
        </CardTitle>
        <CardDescription>{t.user.assignedDesc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {villages.length === 0 && <EmptyState icon={MapPinned}>{t.user.noVillages}</EmptyState>}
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
                <Badge key={v.village.id} variant="outline" className="h-6 gap-1 bg-brand-soft/60 pr-1 pl-2.5 font-normal text-foreground">
                  {area(v.village)}
                  <button
                    type="button"
                    aria-label={t.user.revoke(area(v.village))}
                    className="touch-target rounded-full p-0.5 text-muted-foreground outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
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
      <CardHeader className="border-b">
        <CardTitle className="font-semibold">{t.user.assignTitle}</CardTitle>
        <CardDescription>{t.user.assignDesc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <LocationPicker value={location} onChange={setLocation} className="grid gap-2 sm:grid-cols-3" />

        {!communeCode ? (
          <EmptyState icon={MapPinned}>{t.user.chooseLocation}</EmptyState>
        ) : assignments.isError ? (
          <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} retrying={assignments.isFetching} />
        ) : !assignments.data ? (
          <ListSkeleton rows={5} className="rounded-lg border p-3" />
        ) : assignments.data.length === 0 ? (
          <EmptyState icon={MapPinned}>{t.geography.empty}</EmptyState>
        ) : (
          // Keyed so the checklist resets whenever the commune or saved assignment changes.
          <VillageChecklist
            key={`${communeCode}:${current.join(',')}`}
            userId={userId}
            communeCode={communeCode}
            current={current}
            rows={assignments.data}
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
      <div className="scrollbar-thin max-h-80 space-y-0.5 overflow-y-auto rounded-lg border bg-background p-1.5">
        {rows.map(({ village, officers }) => {
          const others = officers.filter((o) => o.id !== userId)
          return (
            <label
              key={village.id}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md px-2.5 py-2 transition-colors hover:bg-muted/60',
                selected.has(village.id) && 'bg-brand-soft/60 hover:bg-brand-soft',
              )}
            >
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
