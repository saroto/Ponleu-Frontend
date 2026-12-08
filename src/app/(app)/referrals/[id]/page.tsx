import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { ReferralDetailPage } from '@/views/ReferralDetailPage'

export const metadata: Metadata = { title: 'Referral' }

export default function Page() {
  return (
    <Guard permission="REFERRAL_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ReferralDetailPage />
      </Suspense>
    </Guard>
  )
}
