'use client'

import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRightLeft, CalendarDays, ChevronRight, Fingerprint, KeyRound, Mail, MapPin, MessageSquare, Pencil, ShieldCheck, UserCheck, UserMinus, X, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DocumentTitle, ErrorState } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hook/auth'
import { useChangeOfficer, useOfficer, useResetOfficerPassword, useUserSuspension } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/api'
import { paths } from '@/lib/access'
import { manageableRoles } from '@/lib/roles'
import { cn } from '@/lib/utils'
import type { Area, CommuneLocation } from '@/types/geography'
import { CommuneSelection } from './CommunePicker'
import { ChangeRoleDialog, EditUserDialog, SuspendUserDialog, TransferOfficerDialog } from './UserManagementDialogs'
import { TemporaryPasswordPanel, UserAvatar, UserDialogWarning, UserStatus } from './UserManagementUI'

export function UserDetailPage() {
  const id = Number(useParams<{ id: string }>().id)
  return <OfficerProfile key={id} id={id} />
}

function OfficerProfile({ id }: { id: number }) {
  const { me, can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const { data, isLoading, error } = useOfficer(id)
  const change = useChangeOfficer(id)
  const suspension = useUserSuspension(id)
  const [dialog, setDialog] = useState<'suspend' | 'password' | 'edit' | 'role' | 'transfer' | null>(null)

  if (isLoading) return (
    <div className="space-y-4">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
      </div>
    </div>
  )
  if (!data) return <ErrorState error={error ?? new Error(t.user.notFound)} />

  const { user, permissions, communes } = data
  const canManage = me?.user.id !== id && can('USER_MANAGE') && manageableRoles(me?.user.role).includes(user.role)
  const isOfficer = user.role === 'OFFICER'
  const canChangeRole = canManage && can('ROLE_ASSIGN')
  const canAssign = isOfficer && user.active && (can('COMMUNE_ASSIGN') || can('VILLAGE_ASSIGN')) && manageableRoles(me?.user.role).includes(user.role)

  const busy = change.isPending || suspension.isPending

  return (
    <div className="space-y-4">
      <DocumentTitle title={user.fullName} />
      <Link href={paths.users()} className="inline-flex min-h-8 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft aria-hidden="true" className="size-4" /> {t.user.back}
      </Link>

      <Card className="border-t-2 border-t-brand/70">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 sm:px-6 sm:py-2">
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar name={user.fullName} large />
            <div className="min-w-0 space-y-2">
              <h1 className="text-xl font-semibold tracking-tight wrap-anywhere sm:text-2xl">{user.fullName}</h1>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary">{label(t.role, user.role)}</Badge>
                <UserStatus user={user} />
              </div>
            </div>
          </div>
          {canManage && (
            <Button size="lg" disabled={busy} onClick={() => setDialog('edit')}><Pencil /> {t.user.edit}</Button>
          )}
        </CardContent>
      </Card>

      {canManage && dialog === 'suspend' && (
        <SuspendUserDialog user={user} pending={suspension.isPending} error={suspension.error}
          onClose={() => { if (!suspension.isPending) setDialog(null) }}
          onSuspend={(reason) => suspension.mutate({ suspend: true, reason }, {
            onSuccess: () => setDialog(null),
            onError: (error) => {
              if (error instanceof ApiError && error.code === 'USER_ALREADY_SUSPENDED') setDialog(null)
            },
          })} />
      )}
      {canManage && dialog === 'edit' && <EditUserDialog detail={data} canAssign={isOfficer && user.active && can('COMMUNE_ASSIGN')} onClose={() => setDialog(null)} />}
      {canChangeRole && dialog === 'role' && <ChangeRoleDialog user={user} onClose={() => setDialog(null)}
        onTransfer={isOfficer ? () => setDialog('transfer') : undefined} />}
      {canManage && isOfficer && dialog === 'transfer' && <TransferOfficerDialog user={user} onClose={() => setDialog(null)} />}
      {canManage && dialog === 'password' && <ResetPassword id={id} onClose={() => setDialog(null)} />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <Card>
            <CardHeader className="border-b"><CardTitle><h2>{t.user.accountDetails}</h2></CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <AccountFact icon={Fingerprint} title={t.users.username}><span className="font-mono">{user.username}</span></AccountFact>
                <AccountFact icon={Mail} title={t.user.email}>{user.email || '—'}</AccountFact>
                <AccountFact icon={CalendarDays} title={t.users.col.created}>
                  <time dateTime={user.createdAt}>{dateTime(user.createdAt)}</time>
                </AccountFact>
                {!user.active && user.suspendedAt && (
                  <AccountFact icon={CalendarDays} title={t.user.suspendedAt}>
                    <time dateTime={user.suspendedAt}>{dateTime(user.suspendedAt)}</time>
                  </AccountFact>
                )}
                {!user.active && user.suspensionReason && (
                  <AccountFact icon={MessageSquare} title={t.user.suspensionReason}>{user.suspensionReason}</AccountFact>
                )}
              </dl>
            </CardContent>
          </Card>
          {isOfficer && <AssignedCommunes communes={communes} canAssign={canAssign} change={change} />}
        </div>
        <div className="grid gap-4">
          {canManage && (
            <Card>
              <CardHeader className="border-b"><CardTitle><h2>{t.user.accountActions}</h2></CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {canChangeRole && <AccountAction icon={ShieldCheck} disabled={busy} onClick={() => setDialog('role')}>{t.user.changeRole}</AccountAction>}
                {isOfficer && <AccountAction icon={ArrowRightLeft} disabled={busy} onClick={() => setDialog('transfer')}>{t.user.transfer}</AccountAction>}
                <AccountAction icon={KeyRound} disabled={busy} onClick={() => setDialog('password')}>{t.user.resetPassword}</AccountAction>
                <AccountAction icon={user.active ? UserMinus : UserCheck} danger={user.active} disabled={busy}
                  onClick={() => {
                    if (user.active) {
                      suspension.reset()
                      setDialog('suspend')
                    } else {
                      suspension.mutate({ suspend: false })
                    }
                  }}>
                  {user.active ? t.user.suspend : t.user.unsuspend}
                </AccountAction>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader className="border-b"><CardTitle><h2>{t.user.permissions}</h2></CardTitle></CardHeader>
            <CardContent>
              <ul className="flex flex-wrap gap-2">
                {permissions.map((permission) => (
                  <li key={permission}><Badge variant="outline" className="bg-muted/40 whitespace-normal">{label(t.permission, permission)}</Badge></li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function AccountFact({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon aria-hidden="true" className="size-4 shrink-0" /> {title}
      </dt>
      <dd className="ps-6 font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}

function AccountAction({ icon: Icon, danger, disabled, onClick, children }: {
  icon: LucideIcon
  danger?: boolean
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <Button variant="ghost" disabled={disabled} onClick={onClick}
      className={cn('h-auto min-h-10 w-full justify-start gap-3 px-2 py-2 text-start whitespace-normal', danger && 'text-destructive hover:bg-destructive/10 hover:text-destructive')}>
      <Icon aria-hidden="true" />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight aria-hidden="true" className="text-muted-foreground" />
    </Button>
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
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b">
        <CardTitle><h2>{t.user.assignedCommunes(communes.length)}</h2></CardTitle>
        {canAssign && (
          <Button variant="outline" disabled={change.isPending} onClick={() => setEditing(true)}>{t.user.editCommunes}</Button>
        )}
      </CardHeader>
      <CardContent>
        {communes.length ? (
          <ul className="divide-y">
            {communes.map(({ commune, district, province }) => (
              <li key={commune.code} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <MapPin aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium wrap-anywhere">{area(commune)}</p>
                  <p className="text-xs text-muted-foreground">{area(district)} · {area(province)} · <span className="font-mono">{commune.code}</span></p>
                </div>
                {canAssign && (
                  <Button size="icon-sm" variant="ghost" aria-label={t.user.revoke(area(commune))}
                    disabled={change.isPending} onClick={() => setRevoking(commune)}><X /></Button>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t.user.noCommunes}</p>}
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
      <DialogContent className="gap-5 sm:max-w-xl">
        <DialogIconHeading icon={MapPin} title={t.user.editCommunes} description={t.user.editCommunesHint} />
        <CommuneSelection selected={selected} disabled={change.isPending} onChange={(communes) => {
          setConfirm(false)
          setSelected(communes)
        }} />
        {confirm && <UserDialogWarning>{t.user.removingCommunes(removed.map(area).join(', '))} {t.user.tasksMove}</UserDialogWarning>}
        <DialogFooter>
          <Button size="lg" variant="outline" disabled={change.isPending} onClick={onClose}>{t.common.cancel}</Button>
          <Button size="lg" variant={confirm ? 'destructive' : 'default'} disabled={change.isPending || !(added.length || removed.length)} onClick={save}>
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
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !reset.isPending) onClose() }}>
      <DialogContent className="gap-5 sm:max-w-md">
        {reset.data ? (
          <TemporaryPasswordPanel password={reset.data} onClose={onClose} />
        ) : (
          <>
            <DialogIconHeading icon={KeyRound} title={t.user.resetPassword} description={t.user.resetPasswordHint} />
            {reset.error && <ErrorState error={reset.error} />}
            <DialogFooter>
              <Button size="lg" variant="outline" disabled={reset.isPending} onClick={onClose}>{t.common.cancel}</Button>
              <Button size="lg" disabled={reset.isPending} onClick={() => reset.mutate()}>
                {reset.isPending ? t.common.saving : t.user.generateTemporaryPassword}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
