import { Info } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { TaskDetail } from '@/types/tasks'

export function TaskDecisionNotice({ task }: { task: TaskDetail }) {
  const { t, dateTime } = useI18n()
  const updates = task.activities
    .filter(({ action }) => action === 'DECISION_UPDATED' || action === 'MATCH_UPDATED')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  const latest = updates.find(({ action }) => action === 'DECISION_UPDATED') ?? updates[0]
  if (!latest) return null

  return (
    <aside aria-label={t.tasks.dataUpdated} className="flex gap-2 rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
      <div className="min-w-0 space-y-1">
        <p className="font-medium">{t.tasks.dataUpdated}</p>
        {latest.remarks && <p className="break-words">{latest.remarks}</p>}
        <time className="text-xs text-muted-foreground" dateTime={latest.createdAt}>{dateTime(latest.createdAt)}</time>
      </div>
    </aside>
  )
}
