import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, ImageOff, ImagePlus, Loader2, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'
import { formatDateTime } from '@/lib/format'
import { formatBytes, prepareImage } from '@/lib/images'
import { useDeleteEvidence, useEvidenceBlob, useUploadEvidence } from '@/lib/queries'
import type { EvidenceAttachment, ReferralDetail } from '@/lib/types'
import { canEditEvidence, EVIDENCE } from '@/lib/workflow'

/** Photos per pick; the per-referral cap still applies. */
const MAX_PER_BATCH = 10

/** Object URL for a blob, revoked when the blob changes or the component unmounts. */
function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    // An object URL is an external resource that must be revoked, so it belongs in an effect:
    // creating it in useMemo breaks under StrictMode, which revokes it and then reuses it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next)
    return () => {
      URL.revokeObjectURL(next)
      setUrl(undefined)
    }
  }, [blob])
  return url
}

// ---- gallery on the referral detail page -------------------------------------------

export function EvidenceCard({ referral }: { referral: ReferralDetail }) {
  const { me, can } = useAuth()
  const evidence = referral.evidence ?? []
  const editable = can('REFERRAL_UPDATE') && canEditEvidence(referral.status)
  const [uploading, setUploading] = useState(false)
  const [viewing, setViewing] = useState<EvidenceAttachment | null>(null)
  const canDelete = (e: EvidenceAttachment) => editable && (e.uploadedBy?.id === me?.user.id || can('REFERRAL_ASSIGN'))
  const full = evidence.length >= EVIDENCE.maxPerReferral

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Evidence ({evidence.length})</CardTitle>
        {editable && (
          <Button size="sm" variant="outline" disabled={full} onClick={() => setUploading(true)}>
            <ImagePlus /> Add photos
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {evidence.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {editable
              ? 'No photos yet. Add photos from the household visit: resolving with "Assessment completed" needs at least one.'
              : 'No photos were attached.'}
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {evidence.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-md border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={() => setViewing(e)}
                  aria-label={`Open photo ${e.fileName}${e.caption ? `: ${e.caption}` : ''}`}
                >
                  <EvidenceImage referralId={referral.id} evidence={e} className="aspect-square w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {editable && full && (
          <p className="mt-2 text-xs text-muted-foreground">
            This referral has the maximum of {EVIDENCE.maxPerReferral} photos. Remove one to add another.
          </p>
        )}
      </CardContent>

      {uploading && <UploadEvidenceDialog referral={referral} onClose={() => setUploading(false)} />}
      {viewing && (
        <EvidenceViewer
          referralId={referral.id}
          evidence={viewing}
          deletable={canDelete(viewing)}
          onClose={() => setViewing(null)}
        />
      )}
    </Card>
  )
}

function EvidenceImage({ referralId, evidence, className }: { referralId: number; evidence: EvidenceAttachment; className?: string }) {
  const { data, isError } = useEvidenceBlob(referralId, evidence.id)
  const url = useObjectUrl(data)
  if (isError)
    return (
      <div className={`grid place-items-center bg-muted text-muted-foreground ${className ?? ''}`}>
        <ImageOff className="size-5" />
      </div>
    )
  if (!url) return <div className={`animate-pulse bg-muted ${className ?? ''}`} />
  // Blob URLs of authenticated photos: next/image's optimizer can't fetch them, and they're already resized.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={evidence.caption ?? evidence.fileName} className={className} />
}

function EvidenceViewer({
  referralId,
  evidence,
  deletable,
  onClose,
}: {
  referralId: number
  evidence: EvidenceAttachment
  deletable: boolean
  onClose: () => void
}) {
  const remove = useDeleteEvidence(referralId)
  const [confirming, setConfirming] = useState(false)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{evidence.caption ?? evidence.fileName}</DialogTitle>
          <DialogDescription>
            {evidence.uploadedBy?.fullName ?? 'Unknown'} · {formatDateTime(evidence.uploadedAt)} · {evidence.fileName} (
            {formatBytes(evidence.sizeBytes)})
          </DialogDescription>
        </DialogHeader>
        <EvidenceImage referralId={referralId} evidence={evidence} className="max-h-[70vh] w-full rounded-md object-contain" />
        {deletable && (
          <DialogFooter>
            <Button variant="outline" className="text-destructive" onClick={() => setConfirming(true)}>
              <Trash2 /> Remove photo
            </Button>
          </DialogFooter>
        )}
        {confirming && (
          <ConfirmDialog
            title="Remove this photo?"
            confirmLabel="Remove"
            pending={remove.isPending}
            onConfirm={() => remove.mutate(evidence.id, { onSuccess: onClose })}
            onClose={() => setConfirming(false)}
          >
            <p>The referral history keeps a record that it was removed.</p>
          </ConfirmDialog>
        )}
      </DialogContent>
    </Dialog>
  )
}

function UploadEvidenceDialog({ referral, onClose }: { referral: ReferralDetail; onClose: () => void }) {
  const upload = useUploadEvidence(referral.id)
  const photos = usePhotoSelection(EVIDENCE.maxPerReferral - (referral.evidence?.length ?? 0))
  const [caption, setCaption] = useState('')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    upload.mutate({ files: photos.files, caption: caption.trim() || undefined }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !upload.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add evidence to {referral.referralNumber}</DialogTitle>
          <DialogDescription>Photos of the visit, the household or signed forms.</DialogDescription>
        </DialogHeader>
        <form id="upload-evidence" className="space-y-3" onSubmit={onSubmit}>
          <PhotoPicker selection={photos} disabled={upload.isPending} />
          <div className="space-y-1.5">
            <Label htmlFor="evidenceCaption">Caption (optional)</Label>
            <Input
              id="evidenceCaption"
              maxLength={EVIDENCE.captionMax}
              placeholder="e.g. Household visit, 3 Dec"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={upload.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="upload-evidence" disabled={upload.isPending || photos.preparing || photos.files.length === 0}>
            {upload.isPending ? 'Uploading…' : `Upload ${photos.files.length || ''} photo${photos.files.length === 1 ? '' : 's'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---- photo picker, shared with the resolve dialog -----------------------------------

export interface PhotoSelection {
  files: File[]
  preparing: boolean
  /** How many more photos may be picked. */
  remaining: number
  add: (picked: File[]) => Promise<void>
  remove: (index: number) => void
  clear: () => void
}

/** Selected photos, downscaled on pick. `capacity` is how many the referral can still take. */
export function usePhotoSelection(capacity: number): PhotoSelection {
  const [files, setFiles] = useState<File[]>([])
  const [preparing, setPreparing] = useState(false)
  const remaining = Math.max(0, Math.min(MAX_PER_BATCH, capacity) - files.length)

  const add = useCallback(
    async (picked: File[]) => {
      if (picked.length > remaining) {
        toast.error(remaining === 0 ? 'No more photos can be added' : `Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added`)
        picked = picked.slice(0, remaining)
      }
      setPreparing(true)
      try {
        const results = await Promise.allSettled(
          picked.map((file) => {
            if (!file.type.startsWith('image/')) return Promise.reject(new Error(`${file.name} is not an image`))
            if (file.size > EVIDENCE.maxPickBytes)
              return Promise.reject(new Error(`${file.name} is larger than ${formatBytes(EVIDENCE.maxPickBytes)}`))
            return prepareImage(file)
          }),
        )
        const ok: File[] = []
        for (const r of results) {
          if (r.status === 'rejected') toast.error(r.reason instanceof Error ? r.reason.message : 'Could not read the photo')
          else if (r.value.size > EVIDENCE.maxBytes) toast.error(`${r.value.name} is still over ${formatBytes(EVIDENCE.maxBytes)}`)
          else ok.push(r.value)
        }
        setFiles((prev) => [...prev, ...ok])
      } finally {
        setPreparing(false)
      }
    },
    [remaining],
  )

  const remove = useCallback((index: number) => setFiles((prev) => prev.filter((_, i) => i !== index)), [])
  const clear = useCallback(() => setFiles([]), [])
  return { files, preparing, remaining, add, remove, clear }
}

export function PhotoPicker({ selection, disabled }: { selection: PhotoSelection; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const { files, preparing, remaining, add, remove } = selection

  return (
    <div className="space-y-2">
      {files.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="relative">
              <FilePreview file={file} />
              <button
                type="button"
                disabled={disabled}
                className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 shadow outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => remove(i)}
                aria-label={`Remove ${file.name}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const picked = [...(e.target.files ?? [])]
          e.target.value = '' // let the same file be picked again after removing it
          if (picked.length) void add(picked)
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled || preparing || remaining === 0}
        onClick={() => input.current?.click()}
      >
        {preparing ? <Loader2 className="animate-spin" /> : <Camera />}
        {preparing ? 'Preparing…' : files.length ? 'Add more photos' : 'Take or choose photos'}
      </Button>
      <p className="text-xs text-muted-foreground">JPEG, PNG or WebP. Photos are resized before upload to save data.</p>
    </div>
  )
}

function FilePreview({ file }: { file: File }) {
  const url = useObjectUrl(file)
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- local blob preview of a picked file
    <img src={url} alt={file.name} className="aspect-square w-full rounded-md border object-cover" />
  ) : (
    <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />
  )
}
