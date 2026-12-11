import { useState, type FormEvent } from 'react'
import { MessageSquarePlus, UserCog } from 'lucide-react'
import { ErrorState, NativeSelect, Textarea } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { useAssignReferral, useCommentReferral, useUsers, useVillageAssignments } from '@/lib/queries'
import type { ReferralDetail } from '@/types/referrals'
import { isClosed, REMARKS_MAX } from '@/lib/workflow'

/**
 * Who works on the referral, with "Change" for users who may assign. Officers are assigned per village,
 * so a referral without one can't be assigned. Shown as a row of the Details card.
 */
export function AssignedOfficer({ referral }: { referral: ReferralDetail }) {
  const { can } = useAuth()
  const { t } = useI18n()
  const [assigning, setAssigning] = useState(false)
  const canChange = can('REFERRAL_ASSIGN') && !isClosed(referral.status) && !!referral.village
  const name = referral.assignedOfficer?.fullName

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span className={name ? undefined : 'text-amber-700 dark:text-amber-400'}>{name ?? t.common.unassigned}</span>
      {canChange && (
        <Button size="xs" variant="outline" onClick={() => setAssigning(true)}>
          <UserCog /> {t.actions.change}
        </Button>
      )}
      {can('REFERRAL_ASSIGN') && !isClosed(referral.status) && !referral.village && (
        <p className="basis-full text-xs text-muted-foreground">{t.actions.noVillage}</p>
      )}
      {assigning && <AssignDialog referral={referral} onClose={() => setAssigning(false)} />}
    </div>
  )
}

function AssignDialog({ referral, onClose }: { referral: ReferralDetail; onClose: () => void }) {
  const { t, area } = useI18n()
  const assign = useAssignReferral(referral.id)
  // Only officers assigned to the referral's village are valid (FK referrals_officer_village_fk).
  const assignments = useVillageAssignments(referral.location.commune.code)
  // The assignments response has no `active` flag, so cross-check the officer list
  // (admins have USER_VIEW). If that call fails, show everyone and let the server decide.
  const users = useUsers('OFFICER')
  const inactive = new Set(users.data?.filter((u) => !u.active).map((u) => u.id))
  const officers = (assignments.data?.find((a) => a.village.id === referral.village?.id)?.officers ?? []).filter((o) => !inactive.has(o.id))
  const [officerId, setOfficerId] = useState(referral.assignedOfficer ? String(referral.assignedOfficer.id) : '')
  const [remarks, setRemarks] = useState('')
  const unchanged = officerId === (referral.assignedOfficer ? String(referral.assignedOfficer.id) : '')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    assign.mutate(
      {
        officerId: officerId ? Number(officerId) : null,
        remarks: remarks.trim() || undefined,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.actions.assignTitle(referral.referralNumber)}</DialogTitle>
          <DialogDescription>{t.actions.assignDesc(area(referral.village))}</DialogDescription>
        </DialogHeader>
        <form id="assign-referral" className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="assignOfficer">{t.actions.officer}</Label>
            <NativeSelect
              id="assignOfficer"
              className="w-full"
              disabled={assignments.isLoading || users.isLoading}
              value={officerId}
              onChange={(e) => setOfficerId(e.target.value)}
            >
              <option value="">{t.common.unassigned}</option>
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName} ({o.username})
                </option>
              ))}
            </NativeSelect>
            {assignments.isError ? (
              <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} retrying={assignments.isFetching} />
            ) : (
              !assignments.isLoading &&
              !users.isLoading &&
              officers.length === 0 && <p className="text-xs text-muted-foreground">{t.actions.noOfficer}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assignRemarks">{t.actions.remarksOptional}</Label>
            <Textarea id="assignRemarks" maxLength={REMARKS_MAX} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="assign-referral" disabled={assign.isPending || unchanged}>
            {assign.isPending ? t.common.saving : t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Adds a comment to the referral's history; sits under the timeline, where the comment will appear. */
export function CommentForm({ referralId }: { referralId: number }) {
  const { t } = useI18n()
  const comment = useCommentReferral(referralId)
  const [remarks, setRemarks] = useState('')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    comment.mutate({ remarks: remarks.trim() }, { onSuccess: () => setRemarks('') })
  }

  return (
    <form className="space-y-2" onSubmit={onSubmit}>
      <Label htmlFor="comment">{t.actions.comment}</Label>
      <Textarea
        id="comment"
        maxLength={REMARKS_MAX}
        placeholder={t.actions.commentPlaceholder}
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {remarks.length > REMARKS_MAX * 0.8 ? `${remarks.length} / ${REMARKS_MAX}` : null}
        </span>
        <Button type="submit" size="sm" disabled={!remarks.trim() || comment.isPending}>
          <MessageSquarePlus /> {comment.isPending ? t.actions.adding : t.actions.addComment}
        </Button>
      </div>
    </form>
  )
}
