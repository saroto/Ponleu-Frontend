import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { JobsPage } from '@/views/JobsPage'

export const metadata: Metadata = { title: 'Jobs' }

export default function Page() {
  return (
    <Guard permission="JOB_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <JobsPage />
      </Suspense>
    </Guard>
  )
}
