import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { ReferralsPage } from '@/views/referrals/ReferralsPage'

export default function Page() {
  return (
    <Guard route="referrals">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ReferralsPage />
      </Suspense>
    </Guard>
  )
}
