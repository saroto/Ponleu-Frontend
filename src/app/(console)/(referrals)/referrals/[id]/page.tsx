import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { ReferralDetailPage } from '@/views/referrals/ReferralDetailPage'

export default function Page() {
  return (
    <Guard route="referrals">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ReferralDetailPage />
      </Suspense>
    </Guard>
  )
}
