'use client'

import { MapPin } from 'lucide-react'
import { PageHeader } from '@/components/common'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { initials } from '@/lib/format'

export function ProfilePage() {
  const { me } = useAuth()
  const { t, area, dateTime, label } = useI18n()
  if (!me) return null

  const { user } = me
  const communes = me.communes ?? [...new Map(me.villages.map((location) => [location.commune.code, location])).values()]
  const isOfficer = user.role === 'OFFICER'

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t.nav.profile} />
      <div className={isOfficer ? 'grid items-start gap-4 lg:grid-cols-2' : 'max-w-2xl'}>
        <Card>
          <CardHeader className="border-b">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar className="size-14" aria-hidden="true">
                <AvatarFallback className="bg-brand-soft text-lg font-semibold text-brand">{initials(user.fullName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-semibold wrap-anywhere">{user.fullName}</h2>
                <Badge variant="secondary">{label(t.role, user.role)}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-muted-foreground">{t.users.username}</dt>
                <dd className="mt-1 font-mono wrap-anywhere" dir="ltr">{user.username}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">{t.user.email}</dt>
                <dd className="mt-1 wrap-anywhere" dir="ltr">{user.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t.users.col.status}</dt>
                <dd className="mt-1">{user.active ? t.common.active : t.common.inactive}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t.users.col.created}</dt>
                <dd className="mt-1"><time dateTime={user.createdAt}>{dateTime(user.createdAt)}</time></dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        {isOfficer && (
          <Card>
            <CardHeader className="border-b">
              <h2 className="text-base font-semibold">{t.user.assignedCommunes(communes.length)}</h2>
            </CardHeader>
            <CardContent>
              {communes.length ? (
                <ul className="divide-y">
                  {communes.map(({ province, district, commune }) => (
                    <li key={commune.code} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium wrap-anywhere">{area(commune)}</p>
                        <p className="text-xs text-muted-foreground">{area(district)} · {area(province)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted-foreground">{t.user.noCommunes}</p>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
