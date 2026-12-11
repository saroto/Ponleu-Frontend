'use client'

import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { DocumentTitle } from '@/components/common'
import { useI18n } from '@/i18n'
import { HOME_PATH } from '@/lib/access'

export function NotFoundView() {
  const { t } = useI18n()
  return (
    <main className="relative grid min-h-svh place-items-center overflow-hidden bg-muted/30 px-4 py-16 text-center">
      <DocumentTitle title={t.shell.notFound} />
      {/* Soft saffron glow, echoing the login panel. Decorative. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 size-[36rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--gold), transparent 65%)' }}
      />
      <div className="relative w-full max-w-md">
        <div className="mx-auto mb-8 flex w-fit items-center gap-2.5">
          <BrandMark size={40} priority />
          <span className="text-lg font-semibold">Ponleu</span>
        </div>
        <div className="rounded-2xl border bg-card p-8 shadow-sm">
          <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
            <Compass className="size-6" aria-hidden />
          </span>
          <p className="font-mono text-sm font-medium text-brand">404</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{t.shell.notFound.replace(/[.។]$/, '')}</h1>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">{t.shell.notFoundBody}</p>
          <Link
            href={HOME_PATH}
            className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground transition-colors outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t.shell.toDashboard}
          </Link>
        </div>
      </div>
    </main>
  )
}
