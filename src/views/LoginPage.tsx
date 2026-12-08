'use client'

import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Preferences } from '@/components/Preferences'
import { DocumentTitle } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n'
import { errorMessage, MOCK_API } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { safeRedirect } from '@/lib/navigation'

// Only exists in mock builds; elsewhere `ponleu-mock` is a stub that renders nothing.
const MockAccounts = lazy(() => import('ponleu-mock').then((m) => ({ default: m.MockAccounts })))

export function LoginPage() {
  const { me, login } = useAuth()
  const { t } = useI18n()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  // Keep the error itself, not its text, so it follows a language switch.
  const [error, setError] = useState<unknown>(null)
  const [submitting, setSubmitting] = useState(false)

  const from = safeRedirect(searchParams.get('from'))

  // Already signed in (e.g. Back to /login): go where they were heading.
  useEffect(() => {
    if (me) router.replace(from)
  }, [me, from, router])
  if (me) return null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      router.replace(from)
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative grid min-h-svh place-items-center bg-muted/40 px-4">
      <DocumentTitle title={t.login.signIn} />
      <Preferences className="absolute top-3 right-3" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 grid size-10 place-items-center rounded-lg bg-primary text-lg font-bold text-primary-foreground">
            P
          </div>
          <CardTitle className="text-xl">Ponleu</CardTitle>
          <CardDescription>
            <span className="font-khmer">ពន្លឺ</span> · {t.login.subtitle}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="username">{t.login.username}</Label>
              <Input
                id="username"
                autoComplete="username"
                autoFocus
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t.login.password}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error != null && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? t.login.signingIn : t.login.signIn}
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
        </CardContent>
      </Card>
    </div>
  )
}
