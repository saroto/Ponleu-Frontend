import type { ComponentProps, ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/api'
import { PRIORITY_STYLE, STATUS_STYLE } from '@/lib/format'
import type { Priority, ReferralStatus } from '@/types/referrals'
import { cn } from '@/lib/utils'

/** A grey chevron (readable in light and dark), drawn as a background so it needs no wrapper element. */
const SELECT_CHEVRON = `bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%23737373'%20stroke-width='2'%20stroke-linecap='round'%20stroke-linejoin='round'%3E%3Cpath%20d='m6%209%206%206%206-6'/%3E%3C/svg%3E")] bg-size-[1rem] bg-position-[right_0.625rem_center] bg-no-repeat`

/** Plain styled <select>: predictable, keyboard-friendly, zero API surprises. */
export function NativeSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        // Our own chevron instead of the browser's, which sits flush against the right edge.
        'h-9 max-w-full min-w-0 appearance-none rounded-md border border-input bg-background ps-2.5 pe-9 text-base shadow-xs md:text-sm outline-none',
        SELECT_CHEVRON,
        'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-20 w-full rounded-md border border-input bg-background px-2.5 py-2 text-base shadow-xs md:text-sm outline-none',
        'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export function StatusBadge({ status }: { status: ReferralStatus }) {
  const { t, label } = useI18n()
  return <Badge className={cn('border-transparent font-medium', STATUS_STYLE[status])}>{label(t.status, status)}</Badge>
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { t, label } = useI18n()
  return <Badge className={cn('border-transparent font-medium', PRIORITY_STYLE[priority])}>{label(t.priority, priority)}</Badge>
}

/**
 * Browser tab title in the active language. Route metadata can't do it: it's rendered on the
 * server, which doesn't know the language chosen in this browser. React hoists <title> into <head>.
 */
export function DocumentTitle({ title }: { title?: string }) {
  return <title>{title ? `${title} · Ponleu` : 'Ponleu'}</title>
}

export function PageHeader({
  title,
  tabTitle = title,
  description,
  actions,
}: {
  title: string
  /** Browser tab title, when it should differ from the heading. */
  tabTitle?: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <DocumentTitle title={tabTitle} />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function ErrorState({ error }: { error: unknown }) {
  useI18n() // re-render on language change: errorMessage() reads the active language
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      {errorMessage(error)}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</div>
}

/** Bilingual name: the active language's spelling first, the other underneath. */
export function BiName({ en, kh }: { en?: string | null; kh?: string | null }) {
  const { locale } = useI18n()
  const [primary, secondary] = locale === 'km' ? [kh || en, kh && en] : [en || kh, en && kh]
  return (
    <span className="flex flex-col">
      <span>{primary || '—'}</span>
      {secondary && <span className="text-xs text-muted-foreground">{secondary}</span>}
    </span>
  )
}

export function Pagination({
  page,
  size,
  total,
  onPage,
}: {
  page: number
  size: number
  total: number
  onPage: (page: number) => void
}) {
  const { t } = useI18n()
  const pages = Math.max(1, Math.ceil(total / size))
  const from = total === 0 ? 0 : page * size + 1
  const to = Math.min(total, (page + 1) * size)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4 text-sm text-muted-foreground">
      <span>{t.common.range(from, to, total)}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft /> {t.common.prev}
        </Button>
        <span>{t.common.page(page + 1, pages)}</span>
        <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
          {t.common.next} <ChevronRight />
        </Button>
      </div>
    </div>
  )
}
