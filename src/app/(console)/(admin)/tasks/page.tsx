import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { TasksPage } from '@/views/admin/TasksPage'

export default function Page() {
  return (
    <Guard route="tasks">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <TasksPage />
      </Suspense>
    </Guard>
  )
}
