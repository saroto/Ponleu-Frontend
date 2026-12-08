'use client'

import { Languages, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LOCALE_NAMES, LOCALES, setLocale, useI18n, type Locale } from '@/i18n'
import { cn } from '@/lib/utils'

const THEMES = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
] as const

/** Theme and language menus, side by side. */
export function Preferences({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      <ThemeMenu />
      <LanguageMenu />
    </div>
  )
}

export function ThemeMenu() {
  const { t } = useI18n()
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.prefs.theme} title={t.prefs.theme} />}>
        {/* CSS picks the icon, so the server render (which can't know the theme) matches the client's. */}
        <Sun className="dark:hidden" />
        <Moon className="hidden dark:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-36">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.prefs.theme}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? 'system'} onValueChange={(value) => setTheme(value as string)}>
            {THEMES.map(({ value, icon: Icon }) => (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                <Icon /> {t.prefs[value]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function LanguageMenu() {
  const { t, locale } = useI18n()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="sm" aria-label={t.prefs.language} title={t.prefs.language} className="gap-1.5" />}
      >
        <Languages />
        <span className={cn('text-xs', locale === 'km' && 'font-khmer')}>{locale === 'km' ? 'ខ្មែរ' : 'EN'}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-36">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.prefs.language}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={locale} onValueChange={(value) => setLocale(value as Locale)}>
            {LOCALES.map((l) => (
              <DropdownMenuRadioItem key={l} value={l} lang={l} closeOnClick className={l === 'km' ? 'font-khmer' : undefined}>
                {LOCALE_NAMES[l]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
