import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { ExchangeLogsPage } from '@/views/admin/ExchangeLogsPage'

export default function Page() {
  return (
    <Guard route="exchangeLogs">
      <Suspense fallback={<Skeleton className="h-48" />}>
        <ExchangeLogsPage />
      </Suspense>
    </Guard>
  )
}
