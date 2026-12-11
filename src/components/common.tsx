import type { ComponentProps, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Inbox, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import { PRIORITY_STYLE, STATUS_STYLE } from '@/lib/format'
import type { Priority, ReferralStatus } from '@/types/referrals'
import { cn } from '@/lib/utils'

/** Plain styled <select>: predictable, keyboard-friendly, zero API surprises. */
export function NativeSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-9 max-w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base shadow-xs md:text-sm outline-none',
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
  tabTitle,
  description,
  actions,
  icon: Icon,
  eyebrow,
}: {
  title: ReactNode
  /** Browser tab title, when it should differ from the heading. */
  tabTitle?: string
  description?: ReactNode
  actions?: ReactNode
  /** Optional icon tile left of the title. */
  icon?: LucideIcon
  /** Small line above the title (section name, breadcrumb). */
  eyebrow?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-8">
      <DocumentTitle title={tabTitle ?? (typeof title === 'string' ? title : undefined)} />
      <div className="flex min-w-0 items-start gap-3.5">
        {Icon && (
          <span className="mt-0.5 hidden size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand ring-1 ring-brand/15 sm:grid">
            <Icon className="size-5" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <div className="mb-1 text-xs font-medium text-muted-foreground">{eyebrow}</div>}
          <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-[1.65rem]">{title}</h1>
          {description && <div className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground">{description}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Bordered surface for tables and lists, so every list page has the same frame. */
export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('overflow-hidden rounded-xl border bg-card shadow-xs', className)} {...props} />
}

/** Row of filters above a list: wraps on small screens, result count on the right. */
export function Toolbar({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mb-4 flex flex-wrap items-center gap-2', className)} {...props} />
}

/** "Chea Sovann" -> "CS". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

/** Round initials avatar; `tone="brand"` for the signed-in user. */
export function InitialsAvatar({
  name,
  className,
  tone = 'muted',
}: {
  name: string
  className?: string
  tone?: 'muted' | 'brand'
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold',
        tone === 'brand' ? 'bg-brand text-brand-foreground' : 'bg-brand-soft text-brand',
        className,
      )}
    >
      {initials(name) || '?'}
    </span>
  )
}

/** Error UI lives with the other loading/failure states; re-exported here for existing imports. */
export { ErrorState } from '@/components/states'

export function EmptyState({
  children,
  icon: Icon = Inbox,
  title,
  action,
  className,
}: {
  children?: ReactNode
  icon?: LucideIcon
  title?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="mb-3 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      {title && <div className="font-medium">{title}</div>}
      {children && <div className={cn('max-w-sm text-sm text-pretty text-muted-foreground', title && 'mt-1')}>{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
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
    <nav aria-label={t.common.page(page + 1, pages)} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4 text-sm text-muted-foreground">
      <span className="tabular-nums">{t.common.range(from, to, total)}</span>
      <div className="flex items-center gap-2 tabular-nums">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft /> {t.common.prev}
        </Button>
        <span>{t.common.page(page + 1, pages)}</span>
        <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
          {t.common.next} <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}

/** Green dot for active accounts, grey for deactivated ones. */
export function ActiveLabel({ active }: { active: boolean }) {
  const { t } = useI18n()
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', !active && 'text-muted-foreground')}>
      <span aria-hidden className={cn('size-2 rounded-full', active ? 'bg-emerald-500 ring-3 ring-emerald-500/15' : 'bg-zinc-400')} />
      {active ? t.common.active : t.common.inactive}
    </span>
  )
}
