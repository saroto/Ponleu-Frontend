import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardContent } from '@/views/admin/OversightDashboard'

export default function Page() {
  return (
    <Guard route="dashboard">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <DashboardContent />
      </Suspense>
    </Guard>
  )
}
