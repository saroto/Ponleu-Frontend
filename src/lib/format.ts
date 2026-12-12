import type { Priority, ReferralStatus } from '@/types/referrals'

// Dates, place names and enum labels depend on the language: see useI18n() in @/i18n.

/** "Chea Sovann" -> "CS". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

/** "PENDING_REVIEW" -> "Pending review". Fallback for enum values the dictionaries don't know yet. */
export const humanize = (value?: string | null) =>
  value ? value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ') : '—'

export function countryName(value: string, locale: string) {
  return /^[a-z]{2}$/i.test(value) ? new Intl.DisplayNames(locale, { type: 'region' }).of(value.toUpperCase()) ?? value : value
}

export const STATUS_STYLE: Record<ReferralStatus, string> = {
  PENDING_REVIEW: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  IN_ASSESSMENT: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  VERIFICATION_REQUIRED: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  FOLLOW_UP_REQUIRED: 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200',
  RESOLVED: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  REJECTED: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

export const PRIORITY_STYLE: Record<Priority, string> = {
  LOW: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  MEDIUM: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200',
  HIGH: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  URGENT: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
}

/** Status colour as a dot, for tabs and menus. */
export const STATUS_DOT: Record<ReferralStatus, string> = {
  PENDING_REVIEW: 'bg-amber-500',
  IN_ASSESSMENT: 'bg-indigo-500',
  VERIFICATION_REQUIRED: 'bg-orange-500',
  FOLLOW_UP_REQUIRED: 'bg-purple-500',
  RESOLVED: 'bg-emerald-500',
  REJECTED: 'bg-zinc-400',
}
