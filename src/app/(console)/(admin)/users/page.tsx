import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { UsersPage } from '@/views/admin/UsersPage'

export default function Page() {
  return (
    <Guard route="users">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <UsersPage />
      </Suspense>
    </Guard>
  )
}
