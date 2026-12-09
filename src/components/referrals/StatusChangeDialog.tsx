import { useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { NativeSelect, StatusBadge, Textarea } from '@/components/common'
import { PhotoPicker, usePhotoSelection } from '@/components/referrals/Evidence'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n'
import { useChangeReferralStatus, useReferral, useUploadEvidence } from '@/lib/queries'
import type { ReferralStatus, ReferralSummary, ResolutionReason } from '@/types/referrals'
import { EVIDENCE, EVIDENCE_REQUIRED_FOR, REMARKS_MAX, REMARKS_REQUIRED, RESOLUTION_REASONS_FOR } from '@/lib/workflow'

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
  const { t, moveLabel } = useI18n()
  const action = moveLabel(referral.status, target)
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
            {action} {referral.referralNumber}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2 pt-1">
            <StatusBadge status={referral.status} /> <ArrowRight className="size-4" /> <StatusBadge status={target} />
          </DialogDescription>
        </DialogHeader>
        <form id="status-change" className="space-y-3" onSubmit={onSubmit}>
          {reasons && (
            <div className="space-y-1.5">
              <Label htmlFor="resolutionReason">{t.statusDialog.reason}</Label>
              <NativeSelect
                id="resolutionReason"
                className="w-full"
                required
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value as ResolutionReason)}
              >
                <option value="" disabled>
                  {t.statusDialog.chooseReason}
                </option>
                {reasons.map((r) => (
                  <option key={r} value={r}>
                    {t.resolutionReason[r]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}

          {resolving && (
            <div className="space-y-1.5">
              <Label>
                {t.statusDialog.photos}
                {!evidenceRequired && <span className="font-normal text-muted-foreground">{t.common.optional}</span>}
              </Label>
              {detail.isLoading ? (
                <p className="text-xs text-muted-foreground">{t.statusDialog.checking}</p>
              ) : (
                <>
                  {existing > 0 && (
                    <p className="text-xs text-muted-foreground">{t.statusDialog.alreadyAttached(existing)}</p>
                  )}
                  <PhotoPicker selection={photos} disabled={pending} />
                  {missingEvidence && (
                    <p className="text-xs font-medium text-destructive">{t.statusDialog.needPhoto}</p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="statusRemarks">
              {t.statusDialog.remarks}
              {!remarksRequired && <span className="font-normal text-muted-foreground">{t.common.optional}</span>}
            </Label>
            <Textarea
              id="statusRemarks"
              required={remarksRequired}
              maxLength={REMARKS_MAX}
              placeholder={remarksRequired ? t.statusDialog.remarksPlaceholder : undefined}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            form="status-change"
            variant={target === 'REJECTED' ? 'destructive' : 'default'}
            disabled={pending || photos.preparing || missingEvidence || (resolving && detail.isLoading)}
          >
            {upload.isPending ? t.statusDialog.uploadingPhotos : change.isPending ? t.common.saving : action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
