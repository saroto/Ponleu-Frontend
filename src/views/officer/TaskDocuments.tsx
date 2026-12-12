import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common'
import { useObjectUrl } from '@/hook/object-url'
import { useTaskDocument } from '@/hook/task'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/api'
import { TASK_DOCUMENT_TYPES, type TaskDetail, type TaskDocumentType } from '@/types/tasks'
import { VisitSection } from './VisitFields'

export function TaskDocuments({ task }: { task: TaskDetail }) {
  const { t } = useI18n()
  const [selected, setSelected] = useState<TaskDocumentType | null>(null)
  const types = TASK_DOCUMENT_TYPES.filter((type) => task.representative.documents?.includes(type))
  if (task.personDataMasked || !types.length) return null

  return (
    <VisitSection title={t.tasks.personDocuments}>
      <div className="flex flex-wrap gap-2">
        {types.map((type) => (
          <Button key={type} variant="outline" onClick={() => setSelected(type)}>{t.tasks.documentTypes[type]}</Button>
        ))}
      </div>
      {selected && types.includes(selected) && (
        <DocumentPreview id={String(task.id)} type={selected} onClose={() => setSelected(null)} />
      )}
    </VisitSection>
  )
}

function DocumentPreview({ id, type, onClose }: { id: string; type: TaskDocumentType; onClose: () => void }) {
  const { t } = useI18n()
  const query = useTaskDocument(id, type)
  const url = useObjectUrl(query.data)
  const missing = query.error instanceof ApiError && query.error.status === 404
  const title = t.tasks.documentTypes[type]

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t.tasks.personDocumentPreview}</DialogDescription>
        </DialogHeader>
        {missing ? <p role="status">{t.tasks.documentMissing}</p>
          : query.error ? <ErrorState error={query.error} />
            : !url ? <Skeleton className="h-52" /> : (
              // Load the authenticated blob directly so the image never goes through an optimizer or its cache.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={title} draggable={false} className="mx-auto max-h-[70vh] w-auto max-w-full object-contain" />
            )}
      </DialogContent>
    </Dialog>
  )
}
