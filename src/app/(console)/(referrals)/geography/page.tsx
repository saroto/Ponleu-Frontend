import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { GeographyPage } from '@/views/geography/GeographyPage'

export default function Page() {
  return (
    <Guard route="geography">
      {/* The page keeps its selection in the URL (useSearchParams), which needs a Suspense boundary. */}
      <Suspense fallback={<Skeleton className="h-96" />}>
        <GeographyPage />
      </Suspense>
    </Guard>
  )
}
