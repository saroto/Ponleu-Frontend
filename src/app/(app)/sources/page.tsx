import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { SourcesPage } from '@/views/SourcesPage'

export default function Page() {
  return (
    <Guard permission="SOURCE_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SourcesPage />
      </Suspense>
    </Guard>
  )
}
