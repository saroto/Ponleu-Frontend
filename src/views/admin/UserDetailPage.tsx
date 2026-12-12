'use client'

import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import type { LocationValue } from '@/components/LocationPicker'
import { EmptyState, ErrorState, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useChangeOfficer, useOfficer, useResetOfficerPassword } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { manageableRoles } from '@/lib/roles'
import type { Area, CommuneLocation } from '@/types/geography'
import { CommunePicker } from './CommunePicker'

export function UserDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  return <OfficerProfile key={id} id={id} />
}

function OfficerProfile({ id }: { id: number }) {
  const { me, can } = useAuth()
  const { t, label } = useI18n()
  const { data, isLoading, error } = useOfficer(id)
  const change = useChangeOfficer(id)
  const [dialog, setDialog] = useState<'deactivate' | 'password' | null>(null)

  if (isLoading) return <Skeleton className="h-96" />
  if (error || !data) return <ErrorState error={error ?? new Error(t.user.notFound)} />

  const { user, permissions, communes } = data
  const canManage = can('USER_MANAGE') && manageableRoles(me?.user.role).includes(user.role)
  const isOfficer = user.role === 'OFFICER'
  const canAssign = isOfficer && (can('COMMUNE_ASSIGN') || can('VILLAGE_ASSIGN')) && manageableRoles(me?.user.role).includes(user.role)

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
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={change.isPending} onClick={() => setDialog('password')}>{t.user.resetPassword}</Button>
            <Button
              variant={user.active ? 'outline' : 'default'}
              disabled={change.isPending}
              onClick={() => user.active ? setDialog('deactivate') : change.mutate({ action: 'active', active: true })}
            >
              {user.active ? t.user.deactivate : t.user.activate}
            </Button>
          </div>
        )}
      />

      {canManage && dialog === 'deactivate' && (
        <ConfirmDialog
          title={t.user.deactivateTitle(user.fullName)}
          confirmLabel={t.user.deactivate}
          pending={change.isPending}
          onClose={() => { if (!change.isPending) setDialog(null) }}
          onConfirm={() => change.mutate({ action: 'active', active: false }, { onSuccess: () => setDialog(null) })}
        >
          <p>{t.user.deactivateBody}</p>
          {isOfficer && <p>{t.user.tasksMove}</p>}
        </ConfirmDialog>
      )}
      {canManage && dialog === 'password' && <ResetPassword id={id} onClose={() => setDialog(null)} />}

      <div className="grid gap-4 lg:grid-cols-2">
        {isOfficer && (
          <AssignedCommunes
            communes={communes}
            canAssign={canAssign}
            change={change}
          />
        )}
        <Card>
          <CardHeader><CardTitle>{t.user.permissions}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {permissions.map((permission) => <Badge key={permission} variant="secondary">{label(t.permission, permission)}</Badge>)}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function AssignedCommunes({ communes, canAssign, change }: {
  communes: CommuneLocation[]
  canAssign: boolean
  change: ReturnType<typeof useChangeOfficer>
}) {
  const { t, area } = useI18n()
  const [revoking, setRevoking] = useState<Area | null>(null)
  const [editing, setEditing] = useState(false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.user.assignedCommunes(communes.length)}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {communes.length ? (
          <ul className="divide-y rounded-lg border px-3">
            {communes.map(({ commune, district, province }) => (
              <li key={commune.code} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">{area(commune)}</p>
                  <p className="text-xs text-muted-foreground">{area(district)}, {area(province)} · {commune.code}</p>
                </div>
                {canAssign && (
                  <Button size="icon-sm" variant="ghost" aria-label={t.user.revoke(area(commune))}
                    disabled={change.isPending} onClick={() => setRevoking(commune)}><X /></Button>
                )}
              </li>
            ))}
          </ul>
        ) : <EmptyState>{t.user.noCommunes}</EmptyState>}
        {canAssign && (
          <Button variant="outline" disabled={change.isPending} onClick={() => setEditing(true)}>{t.user.editCommunes}</Button>
        )}
      </CardContent>
      {canAssign && revoking && (
        <ConfirmDialog
          title={t.user.removeTitle(area(revoking))}
          confirmLabel={t.user.removeCommune}
          pending={change.isPending}
          onClose={() => { if (!change.isPending) setRevoking(null) }}
          onConfirm={() => change.mutate({ action: 'remove', code: revoking.code }, { onSuccess: () => setRevoking(null) })}
        >
          <p>{t.user.tasksMove}</p>
        </ConfirmDialog>
      )}
      {canAssign && editing && (
        <EditCommunes
          current={communes.map(({ commune }) => commune)}
          change={change}
          onClose={() => setEditing(false)}
        />
      )}
    </Card>
  )
}

function EditCommunes({ current, change, onClose }: {
  current: Area[]
  change: ReturnType<typeof useChangeOfficer>
  onClose: () => void
}) {
  const { t, area } = useI18n()
  const [location, setLocation] = useState<LocationValue>({})
  const [selected, setSelected] = useState<Area[]>(current)
  const [confirm, setConfirm] = useState(false)
  const added = selected.filter(({ code }) => !current.some((commune) => commune.code === code))
  const removed = current.filter(({ code }) => !selected.some((commune) => commune.code === code))

  function save() {
    if (removed.length && !confirm) {
      setConfirm(true)
      return
    }
    const update = removed.length
      ? { action: 'replace' as const, codes: selected.map(({ code }) => code) }
      : { action: 'add' as const, codes: added.map(({ code }) => code) }
    change.mutate(update, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !change.isPending) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.user.editCommunes}</DialogTitle>
          <DialogDescription>{t.user.editCommunesHint}</DialogDescription>
        </DialogHeader>
        <CommunePicker includeCommune value={location} onChange={(value, commune) => {
          setLocation({ ...value, communeCode: undefined })
          setConfirm(false)
          if (commune && !selected.some(({ code }) => code === commune.code)) setSelected([...selected, commune])
        }} />
        {!!selected.length && (
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {selected.map((commune) => (
              <Badge key={commune.code} variant="secondary">
                {area(commune)} · {commune.code}
                <button type="button" aria-label={t.user.revoke(area(commune))} className="rounded-sm p-0.5 hover:bg-foreground/10"
                  disabled={change.isPending}
                  onClick={() => {
                    setConfirm(false)
                    setSelected(selected.filter(({ code }) => code !== commune.code))
                  }}>
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        {confirm && <p role="alert" className="text-sm">{t.user.removingCommunes(removed.map(area).join(', '))} {t.user.tasksMove}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={change.isPending} onClick={onClose}>{t.common.cancel}</Button>
          <Button variant={confirm ? 'destructive' : 'default'} disabled={change.isPending || !(added.length || removed.length)} onClick={save}>
            {change.isPending ? t.common.saving : confirm ? t.user.saveAndRemove : t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ResetPassword({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = useI18n()
  const reset = useResetOfficerPassword(id)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null)
  const temporaryPassword = reset.data

  async function copyPassword() {
    if (!temporaryPassword) return
    try {
      await navigator.clipboard.writeText(temporaryPassword)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !reset.isPending) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{temporaryPassword ? t.user.temporaryPassword : t.user.resetPassword}</DialogTitle>
          <DialogDescription>
            {temporaryPassword ? t.user.temporaryPasswordHint : t.user.resetPasswordHint}
          </DialogDescription>
        </DialogHeader>
        {temporaryPassword ? (
          <>
            <div role="status" className={copyStatus === 'failed' ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
              {copyStatus === 'copied' && t.user.passwordCopied}
              {copyStatus === 'failed' && t.user.copyPasswordFailed}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>{t.common.done}</Button>
              <Button onClick={copyPassword}>{t.user.copyPassword}</Button>
            </DialogFooter>
          </>
        ) : (
          <DialogFooter>
            <Button variant="outline" disabled={reset.isPending} onClick={onClose}>{t.common.cancel}</Button>
            <Button disabled={reset.isPending} onClick={() => reset.mutate()}>
              {reset.isPending ? t.common.saving : t.user.generateTemporaryPassword}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
