import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { UserDetailPage } from '@/views/admin/UserDetailPage'

export default function Page() {
  return (
    <Guard route="users">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <UserDetailPage />
      </Suspense>
    </Guard>
  )
}
