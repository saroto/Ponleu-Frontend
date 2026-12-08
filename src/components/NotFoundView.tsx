'use client'

import Link from 'next/link'
import { DocumentTitle } from '@/components/common'
import { useI18n } from '@/i18n'

export function NotFoundView() {
  const { t } = useI18n()
  return (
    <div className="grid min-h-svh place-items-center px-4 text-center">
      <DocumentTitle title={t.shell.notFound} />
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{t.shell.notFound}</p>
        <Link href="/dashboard" className="text-sm underline underline-offset-2">
          {t.shell.toDashboard}
        </Link>
      </div>
    </div>
  )
}
