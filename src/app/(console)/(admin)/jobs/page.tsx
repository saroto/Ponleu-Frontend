import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { JobsPage } from '@/views/admin/JobsPage'

export default function Page() {
  return (
    <Guard route="jobs">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <JobsPage />
      </Suspense>
    </Guard>
  )
}
