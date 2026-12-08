import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Guard } from '@/components/Guard'
import { Skeleton } from '@/components/ui/skeleton'
import { AuditLogPage } from '@/views/AuditLogPage'

export const metadata: Metadata = { title: 'Audit log' }

export default function Page() {
  return (
    <Guard permission="AUDIT_VIEW">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <AuditLogPage />
      </Suspense>
    </Guard>
  )
}
