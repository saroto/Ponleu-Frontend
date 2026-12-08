import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { UserDetailPage } from '@/views/UserDetailPage'

export const metadata: Metadata = { title: 'User' }

export default function Page() {
  return (
    <Guard permission="USER_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <UserDetailPage />
      </Suspense>
    </Guard>
  )
}
