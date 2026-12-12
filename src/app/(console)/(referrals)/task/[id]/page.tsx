import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { OfficerTaskPage } from '@/views/officer/OfficerTaskPage'

export default function Page() {
  return (
    <Guard route="myTasks">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <OfficerTaskPage />
      </Suspense>
    </Guard>
  )
}
