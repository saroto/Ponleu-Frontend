import { useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Copy, KeyRound } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { useI18n } from '@/i18n'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { UserResponse } from '@/types/auth'

export function UserAvatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <Avatar aria-hidden="true" className={large ? 'size-14 sm:size-16' : 'size-9'}>
      <AvatarFallback className={cn('bg-brand-soft font-semibold text-brand', large && 'text-xl')}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}

export function UserStatus({ user, showSuspensionDetails = false }: {
  user: Pick<UserResponse, 'active' | 'mustChangePassword' | 'suspendedAt' | 'suspensionReason'>
  showSuspensionDetails?: boolean
}) {
  const { t, dateTime } = useI18n()
  const { active, mustChangePassword, suspendedAt, suspensionReason } = user
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={active ? 'outline' : 'destructive'} className={active ? 'border-brand/20 bg-brand-soft text-brand' : undefined}>
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        {active ? t.common.active : t.user.suspended}
      </Badge>
      {active && mustChangePassword && (
        <Badge variant="outline" className="bg-muted whitespace-normal text-muted-foreground">
          <KeyRound aria-hidden="true" /> {t.user.passwordChangePending}
        </Badge>
      )}
      {!active && showSuspensionDetails && (suspendedAt || suspensionReason) && (
        <span className="basis-full text-xs wrap-anywhere text-muted-foreground">
          {suspendedAt && <time className="block" dateTime={suspendedAt}>{dateTime(suspendedAt)}</time>}
          {suspensionReason && <span className="block">{suspensionReason}</span>}
        </span>
      )}
    </div>
  )
}

export function UserDialogWarning({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-sm">
      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
      <p>{children}</p>
    </div>
  )
}

export function TemporaryPasswordPanel({ password, showValue = false, onClose }: {
  password: string
  showValue?: boolean
  onClose: () => void
}) {
  const { t } = useI18n()
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null)

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <>
      <DialogIconHeading icon={KeyRound} title={t.user.temporaryPassword} description={t.user.temporaryPasswordHint} />
      <div className="space-y-2 rounded-xl border bg-muted/50 p-4">
        {showValue && <code dir="ltr" className="block font-mono text-base wrap-anywhere select-all">{password}</code>}
        <p className="text-sm text-muted-foreground">{t.user.passwordFirstSignIn}</p>
        {copyStatus && (
          <p role="status" className={copyStatus === 'failed' ? 'text-destructive' : 'text-brand'}>
            {copyStatus === 'copied' ? t.user.passwordCopied : t.user.copyPasswordFailed}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button size="lg" variant="outline" onClick={onClose}>{t.common.done}</Button>
        <Button size="lg" onClick={copyPassword}>
          {copyStatus === 'copied' ? <Check /> : <Copy />} {t.user.copyPassword}
        </Button>
      </DialogFooter>
    </>
  )
}
