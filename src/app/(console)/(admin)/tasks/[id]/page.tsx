import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { TaskDetailPage } from '@/views/admin/TaskDetailPage'

export default function Page() {
  return (
    <Guard route="tasks">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <TaskDetailPage />
      </Suspense>
    </Guard>
  )
}
