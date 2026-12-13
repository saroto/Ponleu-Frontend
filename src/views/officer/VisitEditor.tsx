import { Image as ImageIcon } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorState } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useObjectUrl } from '@/hook/object-url'
import { useVisit, useVisitPhoto, type useWorkTask, type useWriteVisit } from '@/hook/task'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/api'
import type { TaskDetail } from '@/types/tasks'
import { VISIT_LIMITS, type VisitForm } from '@/types/visit'
import { VisitFields, VisitSection } from './VisitFields'
import { VisitPhotoUpload } from './VisitPhotoUpload'

export function VisitEditor({ task, editable, write, work, onDirty }: {
  task: TaskDetail
  editable: boolean
  write: ReturnType<typeof useWriteVisit>
  work: ReturnType<typeof useWorkTask>
  onDirty: (dirty: boolean) => void
}) {
  const { t, dateTime } = useI18n()
  const id = String(task.id)
  const visit = useVisit(id)
  const [draft, setDraft] = useState<VisitForm | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [selectedPhoto, setSelectedPhoto] = useState<File>()
  const [reasonError, setReasonError] = useState(false)
  const visitError = write.variables && 'form' in write.variables && write.error instanceof ApiError ? write.error : null
  const referralConflict = visitError?.code === 'IDPOOR_REFERRAL_NOT_ALLOWED'
  const referralReasonError = reasonError ? t.visit.referralReasonRequired
    : visitError?.errors.find(({ field }) => field === 'idpoorReferral.reason')?.message
  const referralAllowed = !referralConflict && !!(visit.data?.idpoor ?? task.idpoor)?.referralAllowed
  const form = draft ?? visit.data?.form
  const dirty = editable && draft !== null && JSON.stringify(draft) !== JSON.stringify(visit.data?.form)
  const hasUnsavedChanges = dirty || (editable && !!selectedPhoto)
  const busy = work.isPending || write.isPending
  const photoWrite = write.variables && 'photo' in write.variables

  useEffect(() => {
    onDirty(hasUnsavedChanges)
    if (!hasUnsavedChanges) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      onDirty(false)
    }
  }, [hasUnsavedChanges, onDirty])

  if (visit.error && !visit.data) return <ErrorState error={visit.error} />
  if (!visit.data || !form) return <Skeleton className="h-72" />

  const saved = visit.data
  const hasMembers = (saved.form.household.members?.length ?? 0) > 0
  const ready = editable && (!saved.form.idpoorReferral || referralAllowed) && !hasUnsavedChanges && hasMembers && !!saved.savedAt && saved.hasPhoto && task.allowedActions.includes('COMPLETE')

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form || busy || !editable) return
    const reason = referralAllowed ? form.idpoorReferral?.reason.trim() : undefined
    if (referralAllowed && form.idpoorReferral && (!reason || reason.length > VISIT_LIMITS.referralReason)) {
      setReasonError(true)
      return
    }
    const idpoorReferral = reason ? { reason } : null
    write.mutate({ form: { ...form, idpoorReferral } }, { onSuccess: () => setDraft(null) })
  }

  function upload(photo: File) {
    if (busy || !editable || !saved.savedAt) return
    write.mutate({ photo }, {
      onSuccess: () => {
        setSelectedPhoto(undefined)
        write.reset()
      },
    })
  }

  return (
    <div className="space-y-4">
      {!editable && <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="secondary">{t.visit.submitted}</Badge>
        <span className="text-muted-foreground">{dateTime(saved.submittedAt)}</span>
      </div>}
      <form onSubmit={save} className="space-y-3" autoComplete="off">
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-3">
          <VisitFields form={form} setForm={(value) => { write.reset(); setReasonError(false); setDraft(value) }} editable={editable}
            taskType={task.type} taskLocation={task.location} savedMemberCount={saved.form.household.members.length} householdFound={saved.householdFound}
            referralAllowed={referralAllowed} referralReasonError={referralReasonError} />
        </fieldset>
        {write.error && write.variables && 'form' in write.variables && !referralReasonError && <ErrorState error={write.error} />}
        {saved.warnings.length > 0 && (
          <ul role="status" className="space-y-1 rounded-lg border border-amber-400/60 bg-amber-500/10 p-3 text-sm">
            {saved.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
          </ul>
        )}
        {editable && (
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/95 p-3 shadow-xs backdrop-blur">
            <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground" aria-live="polite">
              <span>{dirty ? t.visit.unsaved : saved.savedAt ? t.visit.saved : t.visit.prefilled}</span>
              {!dirty && saved.savedAt && <span>{dateTime(saved.savedAt)}</span>}
            </p>
            <Button type="submit" size="lg" disabled={busy}>{write.isPending && write.variables && 'form' in write.variables ? t.common.saving : t.visit.saveDraft}</Button>
          </div>
        )}
      </form>
      {(editable || saved.hasPhoto) && (
        <VisitSection title={t.tasks.photo}>
          {saved.hasPhoto && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{t.tasks.attached}</Badge>
              <Button type="button" variant="outline" onClick={() => setPhotoOpen(true)}>
                <ImageIcon aria-hidden="true" />{t.visit.viewPhoto}
              </Button>
            </div>
          )}
          {editable && (saved.savedAt ? (
            <VisitPhotoUpload file={selectedPhoto} hasPhoto={saved.hasPhoto} disabled={busy}
              uploading={!!photoWrite && write.isPending} uploadError={photoWrite ? write.error : null}
              onSelect={(file) => {
                if (photoWrite) write.reset()
                setSelectedPhoto(file)
              }}
              onUpload={upload} />
          ) : <p className="text-sm text-muted-foreground">{t.visit.saveBeforePhoto}</p>)}
        </VisitSection>
      )}
      {editable && task.status === 'IN_PROGRESS' && (
        <div className="space-y-2 rounded-lg border bg-card p-4">
          <Button type="button" size="lg" disabled={!ready || busy} onClick={() => setConfirming(true)}>{t.visit.complete}</Button>
          {!ready && <p className="text-sm text-muted-foreground">{selectedPhoto ? t.visit.finishPhotoSelection : t.visit.completeRequirement}</p>}
          {work.variables?.action === 'complete' && work.error && <ErrorState error={work.error} />}
        </div>
      )}
      {editable && confirming && (
        <ConfirmDialog title={t.visit.completeTitle} confirmLabel={t.visit.complete} destructive={false} pending={busy || !ready}
          onClose={() => { if (!busy) setConfirming(false) }}
          onConfirm={() => { if (ready && !busy) work.mutate({ action: 'complete' }, { onSettled: () => setConfirming(false) }) }}>
          <p>{saved.form.idpoorReferral ? t.visit.completeWithReferral : t.visit.completeDescription}</p>
        </ConfirmDialog>
      )}
      {photoOpen && <VisitPhoto id={id} onClose={() => setPhotoOpen(false)} />}
    </div>
  )
}

function VisitPhoto({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n()
  const photo = useVisitPhoto(id, true)
  const url = useObjectUrl(photo.data)
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-[min(72rem,calc(100dvw-2rem))]">
        <DialogHeader><DialogTitle>{t.tasks.photo}</DialogTitle></DialogHeader>
        {photo.error ? <ErrorState error={photo.error} /> : (
          <div className="h-[min(80dvh,calc(100dvh-7rem))]">
            {!url ? <Skeleton className="size-full" /> : (
              // The photo is served through the authenticated API and displayed from its local blob.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={t.tasks.photo} className="size-full rounded-lg object-contain" />
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
