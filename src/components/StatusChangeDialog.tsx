import { useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { NativeSelect, StatusBadge, Textarea } from '@/components/common'
import { PhotoPicker, usePhotoSelection } from '@/components/Evidence'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { humanize } from '@/lib/format'
import { useChangeReferralStatus, useReferral, useUploadEvidence } from '@/lib/queries'
import type { ReferralStatus, ReferralSummary, ResolutionReason } from '@/lib/types'
import { ACTION_LABEL, EVIDENCE, EVIDENCE_REQUIRED_FOR, REMARKS_MAX, REMARKS_REQUIRED, RESOLUTION_REASONS_FOR } from '@/lib/workflow'

/**
 * Moves a referral to `target`. Used by the Actions panel on the detail page and by the
 * status menu on the referrals list. Resolving also takes evidence photos: they upload
 * first, then the status changes, so "Assessment completed" always has its proof attached.
 */
export function StatusChangeDialog({
  referral,
  target,
  onClose,
}: {
  referral: Pick<ReferralSummary, 'id' | 'referralNumber' | 'status'>
  target: ReferralStatus
  onClose: () => void
}) {
  const resolving = target === 'RESOLVED'
  const change = useChangeReferralStatus(referral.id)
  const upload = useUploadEvidence(referral.id)
  // The list only has summaries: fetch the detail to know how many photos are already attached.
  const detail = useReferral(referral.id, { enabled: resolving })
  const existing = detail.data?.evidence?.length ?? 0
  const photos = usePhotoSelection(EVIDENCE.maxPerReferral - existing)

  const reasons = RESOLUTION_REASONS_FOR[target]
  const [resolutionReason, setResolutionReason] = useState<ResolutionReason | ''>('')
  const [remarks, setRemarks] = useState('')
  const remarksRequired = REMARKS_REQUIRED.has(target)
  const evidenceRequired = resolving && !!resolutionReason && EVIDENCE_REQUIRED_FOR.has(resolutionReason)
  const missingEvidence = evidenceRequired && existing + photos.files.length === 0
  const pending = change.isPending || upload.isPending

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (missingEvidence) return
    try {
      if (photos.files.length) {
        await upload.mutateAsync({ files: photos.files })
        photos.clear() // uploaded: a retry after a failed status change mustn't send them twice
      }
      await change.mutateAsync({
        status: target,
        remarks: remarks.trim() || undefined,
        resolutionReason: resolutionReason || undefined,
      })
      onClose()
    } catch {
      /* the mutation hooks already showed the error */
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className={resolving ? 'sm:max-w-md' : undefined}>
        <DialogHeader>
          <DialogTitle>
            {ACTION_LABEL[target]} {referral.referralNumber}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2 pt-1">
            <StatusBadge status={referral.status} /> <ArrowRight className="size-4" /> <StatusBadge status={target} />
          </DialogDescription>
        </DialogHeader>
        <form id="status-change" className="space-y-3" onSubmit={onSubmit}>
          {reasons && (
            <div className="space-y-1.5">
              <Label htmlFor="resolutionReason">Reason</Label>
              <NativeSelect
                id="resolutionReason"
                className="w-full"
                required
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value as ResolutionReason)}
              >
                <option value="" disabled>
                  Choose a reason…
                </option>
                {reasons.map((r) => (
                  <option key={r} value={r}>
                    {humanize(r)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}

          {resolving && (
            <div className="space-y-1.5">
              <Label>Evidence photos{evidenceRequired ? '' : ' (optional)'}</Label>
              {detail.isLoading ? (
                <p className="text-xs text-muted-foreground">Checking photos already attached…</p>
              ) : (
                <>
                  {existing > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {existing} photo{existing === 1 ? '' : 's'} already attached. Add more if you have them.
                    </p>
                  )}
                  <PhotoPicker selection={photos} disabled={pending} />
                  {missingEvidence && (
                    <p className="text-xs font-medium text-destructive">
                      Add at least one photo from the visit to resolve as &quot;Assessment completed&quot;.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="statusRemarks">Remarks{remarksRequired ? '' : ' (optional)'}</Label>
            <Textarea
              id="statusRemarks"
              required={remarksRequired}
              maxLength={REMARKS_MAX}
              placeholder={remarksRequired ? 'Explain why, for the next person who opens this referral' : undefined}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="status-change"
            variant={target === 'REJECTED' ? 'destructive' : 'default'}
            disabled={pending || photos.preparing || missingEvidence || (resolving && detail.isLoading)}
          >
            {upload.isPending ? 'Uploading photos…' : change.isPending ? 'Saving…' : ACTION_LABEL[target]}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
