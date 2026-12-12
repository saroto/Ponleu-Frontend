'use client'

import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { Preferences } from '@/components/Preferences'
import { DocumentTitle } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n'
import { errorMessage, MOCK_API } from '@/lib/api'
import { useAuth } from '@/hook/auth'
import { HOME_PATH, homePath } from '@/lib/access'
import { safeRedirect } from '@/lib/navigation'

// Only exists in mock builds; elsewhere `ponleu-mock` is a stub that renders nothing.
const MockAccounts = lazy(() => import('ponleu-mock').then((m) => ({ default: m.MockAccounts })))

export function LoginPage() {
  const { me, can } = useAuth()
  const { t } = useI18n()
  const router = useRouter()
  const searchParams = useSearchParams()
  const from = safeRedirect(searchParams.get('from'))
  const destination = from === HOME_PATH ? homePath(can) : from
  const passwordChangeRequired = me?.user.mustChangePassword === true

  // Already signed in (e.g. Back to /login): go where they were heading.
  useEffect(() => {
    if (me && !passwordChangeRequired) router.replace(destination)
  }, [me, passwordChangeRequired, destination, router])
  if (me && !passwordChangeRequired) return null

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <DocumentTitle title={passwordChangeRequired ? t.login.changePassword : t.login.signIn} />
      <BrandPanel />

      {/* Form side */}
      <div className="relative flex flex-col bg-background">
        <Preferences className="absolute top-3 right-3" />
        <div className="flex flex-1 items-center justify-center px-6 py-16">
          <div className="w-full max-w-sm">
            {/* The brand panel is hidden on small screens: show the emblem above the form instead. */}
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <BrandMark size={48} priority />
              <div className="leading-tight">
                <div className="text-lg font-semibold">Ponleu</div>
                <div className="text-xs text-muted-foreground">
                  <span className="font-khmer">ពន្លឺ</span> · {t.brand.tagline}
                </div>
              </div>
            </div>

            {passwordChangeRequired ? <ChangePasswordForm /> : <SignInForm />}
          </div>
        </div>
      </div>
    </div>
  )
}

function SignInForm() {
  const { t } = useI18n()
  const { login, isLoggingIn } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  // Keep the error itself, not its text, so it follows a language switch.
  const [error, setError] = useState<unknown>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (isLoggingIn) return
    setError(null)
    try {
      await login(username.trim(), password)
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t.login.welcome}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t.login.subtitle}</p>

      <form className="mt-8 space-y-5" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="username">{t.login.username}</Label>
          <Input
            id="username"
            className="h-10 px-3"
            autoComplete="username"
            autoFocus
            required
            aria-invalid={error != null || undefined}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t.login.password}</Label>
          <div className="relative">
            <Input
              id="password"
              className="h-10 pr-10 pl-3"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              aria-invalid={error != null || undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error != null && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage(error)}</span>
          </div>
        )}

        <Button
          type="submit"
          className="h-10 w-full bg-brand text-brand-foreground hover:bg-brand/90"
          disabled={isLoggingIn}
        >
          {isLoggingIn && <Loader2 className="animate-spin" />}
          {isLoggingIn ? t.login.signingIn : t.login.signIn}
        </Button>
      </form>

      {MOCK_API && (
        <Suspense fallback={null}>
          <MockAccounts
            onPick={(u, pw) => {
              setUsername(u)
              setPassword(pw)
            }}
          />
        </Suspense>
      )}
    </>
  )
}

function ChangePasswordForm() {
  const { t } = useI18n()
  const { changePassword, isChangingPassword, logout } = useAuth()
  const [error, setError] = useState<unknown>(null)
  const [mismatch, setMismatch] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const pending = isChangingPassword || signingOut

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const currentPassword = String(form.get('currentPassword') ?? '')
    const newPassword = String(form.get('newPassword') ?? '')
    const matches = newPassword === form.get('confirmation')
    setMismatch(!matches)
    setError(null)
    if (!matches) return
    try {
      await changePassword({ currentPassword, newPassword })
    } catch (err) {
      setError(err)
    }
  }

  async function signOut() {
    setSigningOut(true)
    try {
      await logout()
    } catch (err) {
      setError(err)
      setSigningOut(false)
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t.login.changePassword}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t.login.changePasswordHint}</p>
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="temporary-password">{t.user.temporaryPassword}</Label>
          <Input id="temporary-password" name="currentPassword" type="password" autoComplete="current-password"
            maxLength={72} required autoFocus disabled={pending} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-password">{t.login.newPassword}</Label>
          <Input id="new-password" name="newPassword" type="password" autoComplete="new-password"
            minLength={8} maxLength={72} required disabled={pending} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm-password">{t.login.confirmPassword}</Label>
          <Input id="confirm-password" name="confirmation" type="password" autoComplete="new-password"
            minLength={8} maxLength={72} required disabled={pending} aria-invalid={mismatch || undefined}
            onChange={() => setMismatch(false)} />
        </div>
        {(mismatch || error != null) && (
          <p role="alert" className="text-sm text-destructive">
            {mismatch ? t.login.passwordMismatch : errorMessage(error)}
          </p>
        )}
        <Button type="submit" disabled={pending} className="h-10 w-full bg-brand text-brand-foreground hover:bg-brand/90">
          {isChangingPassword ? t.common.saving : t.login.changePassword}
        </Button>
        <Button type="button" variant="outline" disabled={pending} className="h-10 w-full" onClick={signOut}>
          {t.nav.logOut}
        </Button>
      </form>
    </>
  )
}

/** Large screens only: the emblem on deep green under a saffron sun, echoing the logo. */
function BrandPanel() {
  const { t } = useI18n()
  return (
    <aside
      className="relative hidden overflow-hidden bg-(image:--brand-deep) text-white lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      {/* Sun glow and soft rings: decorative. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-40 size-[34rem] rounded-full opacity-60 blur-2xl"
        style={{ background: 'radial-gradient(circle, oklch(0.82 0.15 75 / 0.55), transparent 65%)' }}
      />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[30rem] rounded-full border border-white/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 size-[22rem] rounded-full border border-white/10" />

      <div className="relative flex items-center gap-3">
        {/* Always on a light tile here: the emblem's greens vanish against the panel. */}
        <div className="rounded-2xl bg-white p-1.5 shadow-lg shadow-black/20">
          <BrandMark size={44} priority className="dark:bg-transparent dark:p-0" />
        </div>
        <div className="leading-tight">
          <div className="text-lg font-semibold">Ponleu</div>
          <div className="text-sm text-white/70">
            <span className="font-khmer">ពន្លឺ</span> · {t.brand.tagline}
          </div>
        </div>
      </div>

      <div className="relative max-w-md">
        <div className="mb-6 h-1 w-12 rounded-full bg-gold" />
        <p className="text-3xl leading-snug font-semibold tracking-tight text-balance">{t.login.heroTitle}</p>
        <p className="mt-4 text-base text-white/75">{t.login.heroBody}</p>
      </div>

      <div className="relative font-khmer text-sm text-white/50">ពន្លឺ</div>
    </aside>
  )
}
