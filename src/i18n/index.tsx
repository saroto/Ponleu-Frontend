'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { humanize } from '@/lib/format'
import type { Area } from '@/types/geography'
import type { ReferralStatus } from '@/types/referrals'
import { en, type Dictionary } from './en'
import { km } from './km'

export type { Dictionary }
export const LOCALES = ['en', 'km'] as const
export type Locale = (typeof LOCALES)[number]

/** Each language's own name, shown in the switcher. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', km: 'ខ្មែរ' }

const DICTIONARIES: Record<Locale, Dictionary> = { en, km }
const STORAGE_KEY = 'ponleu.locale'
const TZ = 'Asia/Phnom_Penh'

// ---- locale store ---------------------------------------------------------------------
// The choice lives in localStorage, like the rest of the session, so it needs no server round
// trip. The server always renders English; React swaps to the stored language right after
// hydration (useSyncExternalStore's server snapshot), before any data has loaded.

const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale)
let current: Locale | null = null
const listeners = new Set<() => void>()

function readStored(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLocale(stored)) return stored
  } catch {
    /* storage blocked */
  }
  return navigator.language?.toLowerCase().startsWith('km') ? 'km' : 'en'
}

/** The active language, for code outside React (toasts, error messages). */
export function getLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  return (current ??= readStored())
}

export function setLocale(locale: Locale) {
  current = locale
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    /* storage blocked: the choice lasts until reload */
  }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  // Another tab switched language.
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && isLocale(e.newValue) && e.newValue !== current) {
      current = e.newValue
      notify()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', onStorage)
  }
}

// ---- translations and formatting --------------------------------------------------------

export interface I18n {
  locale: Locale
  t: Dictionary
  /** "08 Dec 2026, 14:30" in Phnom Penh time. */
  dateTime: (iso?: string | null) => string
  /** For LocalDate values ("2025-03-14"): formats without shifting the day. */
  date: (iso?: string | null) => string
  /** Button label for moving a referral from one status to another. */
  moveLabel: (from: ReferralStatus, to: ReferralStatus) => string
  /** "3 days ago", relative to `now` (pass it in so a list renders against one clock). */
  ago: (iso: string, now: number) => string
  /** Label of an enum value from one of the dictionary maps; unknown values (backend ahead of the UI) are humanized. */
  label: <K extends string>(labels: Record<K, string>, value?: K | null) => string
  /** A place in the active language, falling back to the other one. */
  area: (area?: Pick<Area, 'nameEn' | 'nameKh'> | null) => string
  /** "Primary · Secondary" for selects that list places in both languages. */
  areaBoth: (area: Pick<Area, 'nameEn' | 'nameKh'>) => string
}

const KHMER_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ']

/**
 * Date formatter for a language. Khmer is assembled from numeric parts and our own month names
 * ("08 ធ្នូ 2026, 14:30"): browsers with trimmed locale data (some Android WebViews, headless
 * Chrome) don't know km-KH and would silently fall back to US English.
 */
function dateFormatter(locale: Locale, withTime: boolean): (date: Date) => string {
  const options: Intl.DateTimeFormatOptions = {
    timeZone: TZ,
    day: '2-digit',
    month: locale === 'km' ? 'numeric' : 'short',
    year: 'numeric',
    ...(withTime && { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  }
  const fmt = new Intl.DateTimeFormat('en-GB', options)
  if (locale !== 'km') return (d) => fmt.format(d)
  return (d) => {
    const part = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]))
    const day = `${part.day} ${KHMER_MONTHS[Number(part.month) - 1]} ${part.year}`
    return withTime ? `${day}, ${part.hour}:${part.minute}` : day
  }
}

function createI18n(locale: Locale): I18n {
  const formatDateTime = dateFormatter(locale, true)
  const formatDate = dateFormatter(locale, false)
  const khmerFirst = locale === 'km'
  const names = (a: Pick<Area, 'nameEn' | 'nameKh'>) => (khmerFirst ? [a.nameKh, a.nameEn] : [a.nameEn, a.nameKh])

  return {
    locale,
    t: DICTIONARIES[locale],
    dateTime: (iso) => (iso ? formatDateTime(new Date(iso)) : '—'),
    date: (iso) => (iso ? formatDate(new Date(`${iso}T00:00:00+07:00`)) : '—'),
    moveLabel: (from, to) =>
      to === 'IN_ASSESSMENT' && (from === 'VERIFICATION_REQUIRED' || from === 'FOLLOW_UP_REQUIRED')
        ? DICTIONARIES[locale].progress.resumeAssessment
        : DICTIONARIES[locale].moveAction[to],
    ago: (iso, now) => {
      const { time } = DICTIONARIES[locale]
      const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
      if (minutes < 1) return time.justNow
      if (minutes < 60) return time.minutes(minutes)
      const hours = Math.floor(minutes / 60)
      if (hours < 24) return time.hours(hours)
      const days = Math.floor(hours / 24)
      if (days < 31) return time.days(days)
      const months = Math.floor(days / 30.44)
      return months < 12 ? time.months(months) : time.years(Math.floor(days / 365.25))
    },
    label: (labels, value) => (value ? (labels[value] ?? humanize(value)) : '—'),
    area: (a) => (a ? names(a).find(Boolean) || '—' : '—'),
    areaBoth: (a) => names(a).filter(Boolean).join(' · '),
  }
}

const cache = new Map<Locale, I18n>()
function i18nFor(locale: Locale) {
  let value = cache.get(locale)
  if (!value) cache.set(locale, (value = createI18n(locale)))
  return value
}

/** Translations and formatters for the active language. Re-renders when it changes. */
export function useI18n(): I18n {
  const locale = useSyncExternalStore(subscribe, getLocale, () => 'en' as const)
  return i18nFor(locale)
}

/** Same as useI18n, for code that runs outside React rendering (mutation callbacks, API errors). */
export const i18n = (): I18n => i18nFor(getLocale())

/** Keeps <html lang> in step, so screen readers, fonts and line-breaking follow the language. */
export function HtmlLang() {
  const { locale } = useI18n()
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return null
}

/** The current time for relative labels ("3 days ago"), refreshed every minute. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
