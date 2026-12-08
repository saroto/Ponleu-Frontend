import type { Area, Priority, ReferralStatus } from './types'

const TZ = 'Asia/Phnom_Penh'

const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' })

export const formatDateTime = (iso?: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : '—')

/** For LocalDate values ("2025-03-14"): format without shifting the day. */
export const formatDate = (iso?: string | null) => (iso ? dateFmt.format(new Date(`${iso}T00:00:00+07:00`)) : '—')

/** "PENDING_REVIEW" -> "Pending review" */
export const humanize = (value?: string | null) =>
  value ? value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ') : '—'

export const areaName = (area?: Area | null) => (area ? area.nameEn || area.nameKh : '—')

export const STATUS_STYLE: Record<ReferralStatus, string> = {
  PENDING_REVIEW: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  APPROVED: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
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
