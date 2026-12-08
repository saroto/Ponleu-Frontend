import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { UsersPage } from '@/views/UsersPage'

export default function Page() {
  return (
    <Guard permission="USER_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <UsersPage />
      </Suspense>
    </Guard>
  )
}
