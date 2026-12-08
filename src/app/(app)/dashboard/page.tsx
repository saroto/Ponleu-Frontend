import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardPage } from '@/views/DashboardPage'

export default function Page() {
  return (
    <Guard permission="REFERRAL_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DashboardPage />
      </Suspense>
    </Guard>
  )
}
