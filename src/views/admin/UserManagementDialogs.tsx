import { useState, type FormEvent } from 'react'
import { ArrowRightLeft, CircleCheck, MapPin, Pencil, ShieldCheck, UserMinus } from 'lucide-react'
import { ErrorState, NativeSelect, Textarea } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hook/auth'
import { useActiveOfficers, useAssignableRoles, useTransferOfficer, useUpdateOfficer } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/api'
import type { UpdateUserRequest, UserDetail, UserResponse } from '@/types/auth'
import type { Area } from '@/types/geography'
import { CommuneSelection } from './CommunePicker'
import { UserDialogWarning } from './UserManagementUI'

export function EditUserDialog({ detail, canAssign, onClose }: {
  detail: UserDetail
  canAssign: boolean
  onClose: () => void
}) {
  const { t, area } = useI18n()
  const { user, communes } = detail
  const update = useUpdateOfficer(user.id)
  const [fullName, setFullName] = useState(user.fullName)
  const [email, setEmail] = useState(user.email ?? '')
  const [selected, setSelected] = useState(() => communes.map(({ commune }) => commune))
  const [confirmed, setConfirmed] = useState(false)
  const current = new Set(communes.map(({ commune }) => commune.code))
  const selectedCodes = new Set(selected.map(({ code }) => code))
  const removed = communes.filter(({ commune }) => !selectedCodes.has(commune.code))
  const body: UpdateUserRequest = {}
  if (fullName.trim() !== user.fullName) body.fullName = fullName.trim()
  if (email.trim() !== (user.email ?? '')) body.email = email.trim()
  if (canAssign && (removed.length || selected.some(({ code }) => !current.has(code)))) {
    body.communeCodes = [...selectedCodes]
  }

  const apiError = update.error instanceof ApiError ? update.error : undefined
  const nameError = apiError?.errors.find(({ field }) => field === 'fullName')?.message
  const emailError = apiError?.code === 'EMAIL_TAKEN' ? t.errors.EMAIL_TAKEN : apiError?.errors.find(({ field }) => field === 'email')?.message
  const otherError = !!update.error && (!nameError && !emailError || apiError?.errors.some(({ field }) => field !== 'fullName' && field !== 'email'))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (update.isPending || !Object.keys(body).length || !fullName.trim()) return
    if (body.communeCodes && removed.length && !confirmed) {
      setConfirmed(true)
      return
    }
    update.mutate(body, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !update.isPending) onClose() }}>
      <DialogContent className="gap-5 sm:max-w-xl">
        <DialogIconHeading icon={Pencil} title={t.user.edit} description={user.fullName} />
        <form className="space-y-4" onSubmit={submit}>
          <fieldset disabled={update.isPending} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-full-name">{t.users.fullName}</Label>
              <Input id="edit-full-name" value={fullName} required maxLength={120} aria-invalid={!!nameError}
                aria-describedby={nameError ? 'edit-full-name-error' : undefined}
                onChange={(event) => { setFullName(event.target.value); update.reset() }} />
              {nameError && <p id="edit-full-name-error" role="alert" className="text-sm text-destructive">{nameError}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-email">{t.user.email}</Label>
              <Input id="edit-email" type="email" value={email} required={!!user.email || !!body.email} maxLength={254}
                aria-invalid={!!emailError} aria-describedby={emailError ? 'edit-email-error' : undefined}
                onChange={(event) => { setEmail(event.target.value); update.reset() }} />
              {emailError && <p id="edit-email-error" role="alert" className="text-sm text-destructive">{emailError}</p>}
            </div>
            {canAssign && (
              <div className="space-y-3 rounded-xl border bg-muted/40 p-3 sm:col-span-2">
                <p className="flex items-center gap-2 font-medium"><MapPin aria-hidden="true" className="size-4 text-brand" />{t.user.assignedCommunes(selected.length)}</p>
                <CommuneSelection selected={selected} disabled={update.isPending} onChange={(communes) => {
                  setSelected(communes)
                  setConfirmed(false)
                  update.reset()
                }} />
              </div>
            )}
          </fieldset>
          {otherError && <ErrorState error={update.error} />}
          {confirmed && <UserDialogWarning>{t.user.removingCommunes(removed.map(({ commune }) => area(commune)).join(', '))} {t.user.tasksMove}</UserDialogWarning>}
          <DialogFooter>
            <Button size="lg" type="button" variant="outline" disabled={update.isPending} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="lg" type="submit" variant={confirmed ? 'destructive' : 'default'}
              disabled={update.isPending || !Object.keys(body).length || !fullName.trim()}>
              {update.isPending ? t.common.saving : confirmed ? t.user.saveAndRemove : t.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function SuspendUserDialog({ user, pending, error, onClose, onSuspend }: {
  user: UserResponse
  pending: boolean
  error: unknown
  onClose: () => void
  onSuspend: (reason?: string) => void
}) {
  const { t } = useI18n()
  const [reason, setReason] = useState('')

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !pending) onClose() }}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogIconHeading icon={UserMinus} title={t.user.suspendTitle(user.fullName)} description={t.user.deactivateBody} />
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault()
          if (!pending && user.active) onSuspend(reason.trim() || undefined)
        }}>
          {user.role === 'OFFICER' && <UserDialogWarning>{t.user.tasksMove}</UserDialogWarning>}
          <div className="space-y-1.5">
            <Label htmlFor="suspend-reason">{t.user.suspensionReason} {t.common.optional}</Label>
            <Textarea id="suspend-reason" maxLength={500} disabled={pending}
              value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          {error != null && <ErrorState error={error} />}
          <DialogFooter>
            <Button size="lg" type="button" variant="outline" disabled={pending} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="lg" type="submit" variant="destructive" disabled={pending || !user.active}>
              {pending ? t.common.working : t.user.suspend}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ChangeRoleDialog({ user, onClose, onTransfer }: {
  user: UserResponse
  onClose: () => void
  onTransfer?: () => void
}) {
  const { t, label } = useI18n()
  const { can } = useAuth()
  const roles = useAssignableRoles()
  const update = useUpdateOfficer(user.id)
  const [role, setRole] = useState('')
  const [communes, setCommunes] = useState<Area[]>([])
  const choices = roles.data?.filter((item) => item.assignable && item.role !== 'SUPER_ADMIN' && item.role !== user.role) ?? []
  const selected = choices.find((item) => item.role === role)
  const canSetCommunes = selected?.role === 'OFFICER' && user.role === 'ADMIN' && user.active && can('COMMUNE_ASSIGN')
  const hasOpenTasks = update.error instanceof ApiError && update.error.code === 'OFFICER_HAS_OPEN_TASKS'

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !update.isPending) onClose() }}>
      <DialogContent className={canSetCommunes ? "gap-5 sm:max-w-xl" : "gap-5 sm:max-w-md"}>
        <DialogIconHeading icon={ShieldCheck} title={t.user.changeRole} description={<>{user.fullName} · {label(t.role, user.role)}</>} />
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault()
          if (!selected || update.isPending) return
          update.mutate({
            role: selected.role,
            ...(canSetCommunes && communes.length ? { communeCodes: communes.map(({ code }) => code) } : {}),
          }, { onSuccess: onClose })
        }}>
          {roles.error ? <ErrorState error={roles.error} /> : (
            <div className="space-y-1.5">
              <Label htmlFor="change-role">{t.users.role}</Label>
              <NativeSelect id="change-role" className="w-full" value={role} required disabled={update.isPending || !choices.length}
                onChange={(event) => { setRole(event.target.value); update.reset() }}>
                <option value="">{roles.isPending ? t.geography.loading : t.user.chooseRole}</option>
                {choices.map(({ role }) => <option key={role} value={role}>{label(t.role, role)}</option>)}
              </NativeSelect>
            </div>
          )}
          {selected && (
            <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
              <p className="font-medium">{t.user.permissions}</p>
              <ul className="flex flex-wrap gap-1.5">
                {selected.permissions.map((permission) => (
                  <li key={permission}><Badge variant="secondary">{label(t.permission, permission)}</Badge></li>
                ))}
              </ul>
            </div>
          )}
          {canSetCommunes && (
            <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
              <p className="font-medium">{t.user.assignedCommunes(communes.length)}</p>
              <CommuneSelection selected={communes} disabled={update.isPending} onChange={setCommunes} />
            </div>
          )}
          {selected?.role === 'ADMIN' && user.role === 'OFFICER' && (
            <UserDialogWarning>{t.user.promotionRemovesCommunes}</UserDialogWarning>
          )}
          {update.error && <ErrorState error={update.error} />}
          {hasOpenTasks && onTransfer && <Button type="button" variant="link" className="px-0" onClick={onTransfer}>{t.user.transfer}</Button>}
          <DialogFooter>
            <Button size="lg" type="button" variant="outline" disabled={update.isPending} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="lg" type="submit" disabled={!selected || update.isPending}>{update.isPending ? t.common.saving : t.common.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function TransferOfficerDialog({ user, onClose }: { user: UserResponse; onClose: () => void }) {
  const { t } = useI18n()
  const officers = useActiveOfficers()
  const transfer = useTransferOfficer(user.id)
  const [replacement, setReplacement] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const choices = officers.data?.filter(({ id }) => id !== user.id) ?? []
  const selected = choices.find(({ id }) => String(id) === replacement)
  const result = transfer.data

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !transfer.isPending) onClose() }}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogIconHeading icon={result ? CircleCheck : ArrowRightLeft}
          title={result ? t.user.transferComplete : t.user.transfer}
          description={result ? t.user.transferResult(result.to.fullName, result.tasksTransferred) : user.fullName} />
        {result ? (
          <>
            <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
              <p className="font-medium">{t.user.transferCommunes}</p>
              {result.communeCodes.length ? (
                <ul className="flex flex-wrap gap-2">
                  {result.communeCodes.map((code) => <li key={code}><Badge variant="outline" className="font-mono">{code}</Badge></li>)}
                </ul>
              ) : <p className="text-muted-foreground">{t.user.noCommunes}</p>}
            </div>
            <DialogFooter><Button size="lg" onClick={onClose}>{t.common.done}</Button></DialogFooter>
          </>
        ) : (
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault()
            if (!selected || transfer.isPending) return
            if (confirmed) transfer.mutate(selected.id)
            else setConfirmed(true)
          }}>
            {officers.error ? <ErrorState error={officers.error} /> : (
              <div className="space-y-1.5">
                <Label htmlFor="replacement-officer">{t.user.replacementOfficer}</Label>
                <NativeSelect id="replacement-officer" className="w-full" value={replacement}
                  required disabled={transfer.isPending || !choices.length}
                  onChange={(event) => { setReplacement(event.target.value); setConfirmed(false); transfer.reset() }}>
                  <option value="">{officers.isPending ? t.geography.loading : choices.length ? t.tasks.selectOfficer : t.user.noReplacement}</option>
                  {choices.map((officer) => <option key={officer.id} value={officer.id}>{officer.fullName} ({officer.username})</option>)}
                </NativeSelect>
              </div>
            )}
            {confirmed && selected && <UserDialogWarning>{t.user.transferWarning(user.fullName, selected.fullName)}</UserDialogWarning>}
            {transfer.error && <ErrorState error={transfer.error} />}
            <DialogFooter>
              <Button size="lg" type="button" variant="outline" disabled={transfer.isPending} onClick={onClose}>{t.common.cancel}</Button>
              <Button size="lg" type="submit" variant={confirmed ? 'destructive' : 'default'} disabled={!selected || transfer.isPending}>
                {transfer.isPending ? t.common.working : confirmed ? t.user.transfer : t.common.next}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
