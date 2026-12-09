import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { SourcesPage } from '@/views/admin/SourcesPage'

export default function Page() {
  return (
    <Guard route="sources">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SourcesPage />
      </Suspense>
    </Guard>
  )
}
