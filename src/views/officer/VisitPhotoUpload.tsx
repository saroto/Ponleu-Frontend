import { Camera, ImagePlus, Upload, X } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { ErrorState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useObjectUrl } from '@/hook/object-url'
import { useI18n } from '@/i18n'
import { formatBytes } from '@/lib/images'
import { cn } from '@/lib/utils'
import { VISIT_PHOTO_TYPES } from '@/types/visit'

export function VisitPhotoUpload({ file, hasPhoto, disabled, uploading, uploadError, onSelect, onUpload }: {
  file?: File
  hasPhoto: boolean
  disabled: boolean
  uploading: boolean
  uploadError: unknown
  onSelect: (file?: File) => void
  onUpload: (file: File) => void
}) {
  const { t } = useI18n()
  const hintId = useId()
  const gallery = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const preview = useObjectUrl(file)

  function select(files: FileList | null) {
    if (disabled || !files?.length) return
    const image = files[0]
    if (files.length !== 1 || !image.size || !VISIT_PHOTO_TYPES.some((type) => type === image.type)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onSelect(image)
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(false)
    select(event.dataTransfer.files)
  }

  function fromInput(input: HTMLInputElement) {
    select(input.files)
    input.value = ''
  }

  return (
    <div className="space-y-3" aria-busy={uploading}>
      <input ref={gallery} type="file" hidden accept={VISIT_PHOTO_TYPES.join(',')} disabled={disabled}
        onChange={(event) => fromInput(event.currentTarget)} />
      <input ref={camera} type="file" hidden accept={VISIT_PHOTO_TYPES.join(',')} capture="environment" disabled={disabled}
        onChange={(event) => fromInput(event.currentTarget)} />

      <div className={cn('space-y-4 rounded-xl border border-dashed bg-muted/30 p-4 transition-colors sm:p-5',
        dragging && !disabled && 'border-brand bg-brand-soft/50')}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes('Files')) return
          event.preventDefault()
          event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
          if (!disabled) setDragging(true)
        }}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
        }}
        onDrop={drop}>
        {file ? (
          <div className="flex flex-wrap items-center gap-3">
            {preview && (
              // Keep the local preview in the browser until the officer chooses to upload.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt={t.visit.selectedPhoto} className="size-20 shrink-0 rounded-lg border bg-background object-contain" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs text-muted-foreground">{t.visit.selectedPhoto}</p>
              <p className="text-sm font-medium wrap-anywhere">{file.name}</p>
              <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={t.visit.removePhotoSelection}
              onClick={() => { setInvalid(false); onSelect(undefined) }}>
              <X aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
              <ImagePlus aria-hidden="true" className="size-5" />
            </span>
            <p className="text-sm font-medium">{t.visit.dropPhoto}</p>
          </div>
        )}
        <p id={hintId} className="text-xs text-muted-foreground">{t.visit.photoHelp}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={disabled} aria-describedby={hintId} onClick={() => gallery.current?.click()}>
            <ImagePlus aria-hidden="true" />{file ? t.visit.chooseAnotherPhoto : hasPhoto ? t.visit.replacePhoto : t.visit.choosePhoto}
          </Button>
          <Button type="button" variant="outline" disabled={disabled} className="sm:hidden" onClick={() => camera.current?.click()}>
            <Camera aria-hidden="true" />{t.visit.takePhoto}
          </Button>
          {file && (
            <Button type="button" disabled={disabled} onClick={() => { if (!disabled) onUpload(file) }}>
              <Upload aria-hidden="true" />{uploading ? t.visit.uploading : t.visit.uploadPhoto}
            </Button>
          )}
        </div>
      </div>
      {invalid && <p role="alert" className="text-sm text-destructive">{t.visit.invalidPhotoSelection}</p>}
      {uploading && <p role="status" className="sr-only">{t.visit.uploading}</p>}
      {uploadError != null && <div role="alert"><ErrorState error={uploadError} /></div>}
    </div>
  )
}
