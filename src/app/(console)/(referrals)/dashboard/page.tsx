import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardPage } from '@/views/referrals/DashboardPage'

export default function Page() {
  return (
    <Guard route="dashboard">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DashboardPage />
      </Suspense>
    </Guard>
  )
}
