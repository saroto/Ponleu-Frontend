import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { ReferralsPage } from '@/views/ReferralsPage'

export default function Page() {
  return (
    <Guard permission="REFERRAL_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ReferralsPage />
      </Suspense>
    </Guard>
  )
}
