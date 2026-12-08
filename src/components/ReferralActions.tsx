import { useState, type FormEvent } from 'react'
import { MessageSquarePlus, UserCog } from 'lucide-react'
import { NativeSelect, Textarea } from '@/components/common'
import { StatusChangeDialog } from '@/components/StatusChangeDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'
import { formatDateTime, humanize } from '@/lib/format'
import { useAssignReferral, useCommentReferral, useUsers, useVillageAssignments } from '@/lib/queries'
import type { ReferralDetail, ReferralStatus } from '@/lib/types'
import { ACTION_LABEL, isClosed, REMARKS_MAX, TRANSITIONS } from '@/lib/workflow'

/**
 * Workflow panel on the referral detail page. Needs the proposed REFERRAL_UPDATE /
 * REFERRAL_ASSIGN permissions; against today's backend nobody has them, so it renders nothing.
 */
export function ReferralActions({ referral }: { referral: ReferralDetail }) {
  const { can } = useAuth()
  const canUpdate = can('REFERRAL_UPDATE')
  const canAssign = can('REFERRAL_ASSIGN')
  const [target, setTarget] = useState<ReferralStatus | null>(null)
  const [assigning, setAssigning] = useState(false)

  if (!canUpdate && !canAssign) return null
  const closed = isClosed(referral.status)
  const next = TRANSITIONS[referral.status]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {closed ? (
          <p className="text-sm text-muted-foreground">
            Closed {formatDateTime(referral.resolvedAt)}
            {referral.resolutionReason && <> · {humanize(referral.resolutionReason)}</>}. Closed referrals can&apos;t change status, but
            you can still add comments.
          </p>
        ) : (
          canUpdate && (
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase text-muted-foreground">Move to</div>
              <div className="flex flex-wrap gap-2">
                {next.map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={status === 'REJECTED' ? 'outline' : status === next[0] ? 'default' : 'secondary'}
                    className={status === 'REJECTED' ? 'text-destructive' : undefined}
                    onClick={() => setTarget(status)}
                  >
                    {ACTION_LABEL[status]}
                  </Button>
                ))}
              </div>
            </div>
          )
        )}

        {canAssign && !closed && (
          <div className="space-y-2">
            <div className="text-xs font-medium uppercase text-muted-foreground">Assigned officer</div>
            {referral.village ? (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{referral.assignedOfficer?.fullName ?? <span className="text-muted-foreground">Unassigned</span>}</span>
                <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
                  <UserCog /> Change
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No village on this referral, so it can&apos;t be assigned: officers are assigned per village.
              </p>
            )}
          </div>
        )}

        {canUpdate && <CommentForm referralId={referral.id} />}
      </CardContent>

      {target && <StatusChangeDialog referral={referral} target={target} onClose={() => setTarget(null)} />}
      {assigning && <AssignDialog referral={referral} onClose={() => setAssigning(false)} />}
    </Card>
  )
}

function AssignDialog({ referral, onClose }: { referral: ReferralDetail; onClose: () => void }) {
  const assign = useAssignReferral(referral.id)
  // Only officers assigned to the referral's village are valid (FK referrals_officer_village_fk).
  const assignments = useVillageAssignments(referral.location.commune.code)
  // The assignments response has no `active` flag, so cross-check the officer list
  // (admins have USER_VIEW). If that call fails, show everyone and let the server decide.
  const users = useUsers('OFFICER')
  const inactive = new Set(users.data?.filter((u) => !u.active).map((u) => u.id))
  const officers = (assignments.data?.find((a) => a.village.id === referral.village?.id)?.officers ?? []).filter(
    (o) => !inactive.has(o.id),
  )
  const [officerId, setOfficerId] = useState(referral.assignedOfficer ? String(referral.assignedOfficer.id) : '')
  const [remarks, setRemarks] = useState('')
  const unchanged = officerId === (referral.assignedOfficer ? String(referral.assignedOfficer.id) : '')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    assign.mutate({ officerId: officerId ? Number(officerId) : null, remarks: remarks.trim() || undefined }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign {referral.referralNumber}</DialogTitle>
          <DialogDescription>Only officers assigned to {referral.village?.nameEn} can take this referral.</DialogDescription>
        </DialogHeader>
        <form id="assign-referral" className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="assignOfficer">Officer</Label>
            <NativeSelect
              id="assignOfficer"
              className="w-full"
              disabled={assignments.isLoading || users.isLoading}
              value={officerId}
              onChange={(e) => setOfficerId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName} ({o.username})
                </option>
              ))}
            </NativeSelect>
            {!assignments.isLoading && !users.isLoading && officers.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No active officer covers this village. Assign one from the Users page first.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assignRemarks">Remarks (optional)</Label>
            <Textarea id="assignRemarks" maxLength={REMARKS_MAX} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="assign-referral" disabled={assign.isPending || unchanged}>
            {assign.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CommentForm({ referralId }: { referralId: number }) {
  const comment = useCommentReferral(referralId)
  const [remarks, setRemarks] = useState('')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    comment.mutate({ remarks: remarks.trim() }, { onSuccess: () => setRemarks('') })
  }

  return (
    <form className="space-y-2" onSubmit={onSubmit}>
      <Label htmlFor="comment" className="text-xs font-medium uppercase text-muted-foreground">
        Comment
      </Label>
      <Textarea
        id="comment"
        maxLength={REMARKS_MAX}
        placeholder="Visit notes, phone calls, anything the next officer should know"
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
      />
      <Button type="submit" size="sm" variant="secondary" disabled={!remarks.trim() || comment.isPending}>
        <MessageSquarePlus /> {comment.isPending ? 'Adding…' : 'Add comment'}
      </Button>
    </form>
  )
}
