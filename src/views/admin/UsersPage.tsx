'use client'

import { useState, type FormEvent } from 'react'
import { ArrowUpRight, MapPin, Plus, UserRoundPlus, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { LocationValue } from '@/components/LocationPicker'
import { useAuth } from '@/hook/auth'
import { useCommuneCoverage, useCreateOfficer, useOfficers } from '@/hook/officer'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { ApiError } from '@/lib/api'
import { manageableRoles } from '@/lib/roles'
import type { OfficerFilters, OfficerSort } from '@/service/officer.service'
import type { CreateUserRequest, Role } from '@/types/auth'
import { CommunePicker } from './CommunePicker'
import { TemporaryPasswordPanel, UserAvatar, UserStatus } from './UserManagementUI'

const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'OFFICER']

export function UsersPage() {
  const { can } = useAuth()
  const { t } = useI18n()
  const [tab, setTab] = useState('officers')

  return (
    <>
      <PageHeader title={t.users.title} />
      {can('COMMUNE_ASSIGN') || can('VILLAGE_ASSIGN') ? (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label={t.users.title} className="group-data-horizontal/tabs:h-10">
            <TabsTrigger value="officers" className="px-2.5"><UsersRound aria-hidden="true" />{t.users.directory}</TabsTrigger>
            <TabsTrigger value="coverage" className="px-2.5"><MapPin aria-hidden="true" />{t.users.coverage}</TabsTrigger>
          </TabsList>
          <TabsContent value="officers" className="pt-3" keepMounted><OfficerDirectory /></TabsContent>
          <TabsContent value="coverage" className="pt-3" keepMounted={false}><Coverage /></TabsContent>
        </Tabs>
      ) : <OfficerDirectory />}
    </>
  )
}

function OfficerDirectory() {
  const { me, can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const router = useRouter()
  const [filters, setFilters] = useState<OfficerFilters>({ role: 'OFFICER', active: true, page: 1, sort: 'username' })
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useOfficers(filters)
  const roles = manageableRoles(me?.user.role)

  function filter(change: Partial<OfficerFilters>) {
    setFilters((current) => ({ ...current, ...change, page: 1 }))
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-4 rounded-xl border bg-card p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="users-role-filter">{t.users.role}</Label>
            <NativeSelect id="users-role-filter" className="w-full" value={filters.role ?? ''}
              onChange={(e) => filter({ role: (e.target.value || undefined) as Role | undefined })}>
              <option value="">{t.users.allRoles}</option>
              {ROLES.map((role) => <option key={role} value={role}>{t.role[role]}</option>)}
            </NativeSelect>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="users-status-filter">{t.users.col.status}</Label>
            <NativeSelect id="users-status-filter" className="w-full" value={filters.active?.toString() ?? ''}
              onChange={(e) => filter({ active: e.target.value ? e.target.value === 'true' : undefined })}>
              <option value="">{t.users.allStatuses}</option>
              <option value="true">{t.common.active}</option>
              <option value="false">{t.common.inactive}</option>
            </NativeSelect>
          </div>
          <div className="col-span-2 min-w-0 space-y-1.5 sm:col-span-1">
            <Label htmlFor="users-sort">{t.users.sort}</Label>
            <NativeSelect id="users-sort" className="w-full" value={filters.sort}
              onChange={(e) => filter({ sort: e.target.value as OfficerSort })}>
              <option value="username">{t.users.col.username}</option>
              <option value="fullName">{t.users.col.name}</option>
              <option value="role">{t.users.col.role}</option>
              <option value="createdAt">{t.users.col.created}</option>
            </NativeSelect>
          </div>
        </div>
        {can('USER_MANAGE') && roles.length > 0 && (
          <Button size="lg" className="self-start lg:self-auto" onClick={() => setCreating(true)}><Plus /> {t.users.newUser}</Button>
        )}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.users.length ? (
        <EmptyState>{t.users.none}</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="table-stack">
            <TableHeader className="bg-muted/50 [&_th]:px-4 [&_th]:text-xs [&_th]:text-muted-foreground">
              <TableRow className="hover:bg-transparent">
                <TableHead>{t.users.col.name}</TableHead>
                <TableHead>{t.user.email}</TableHead>
                <TableHead>{t.users.col.role}</TableHead>
                <TableHead>{t.users.col.status}</TableHead>
                <TableHead>{t.users.col.created}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.users.map((user) => (
                <TableRow key={user.id} className="cursor-pointer focus-within:bg-muted/40" onClick={() => router.push(paths.user(user.id))}>
                  <TableCell className="p-4 before:hidden">
                    <Link href={paths.user(user.id)} onClick={(e) => e.stopPropagation()}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-start outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-ring">
                      <UserAvatar name={user.fullName} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold whitespace-normal wrap-anywhere">{user.fullName}</span>
                        <span className="block font-mono text-xs whitespace-normal wrap-anywhere text-muted-foreground">{user.username}</span>
                      </span>
                      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </TableCell>
                  <TableCell data-label={t.user.email} className="px-4 whitespace-normal wrap-anywhere text-muted-foreground">{user.email || '—'}</TableCell>
                  <TableCell data-label={t.users.col.role} className="px-4">{label(t.role, user.role)}</TableCell>
                  <TableCell data-label={t.users.col.status} className="px-4">
                    <UserStatus active={user.active} mustChangePassword={user.mustChangePassword} />
                  </TableCell>
                  <TableCell data-label={t.users.col.created} className="px-4 text-muted-foreground">
                    <time dateTime={user.createdAt}>{dateTime(user.createdAt)}</time>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (filters.page > 1 || data.lastPage > 1) && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>{t.common.prev}</Button>
          <span className="text-sm text-muted-foreground">{t.common.page(filters.page, Math.max(filters.page, data.lastPage))}</span>
          <Button variant="outline" size="sm" disabled={filters.page >= data.lastPage} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>{t.common.next}</Button>
        </div>
      )}

      {creating && can('USER_MANAGE') && <CreateUserDialog
        open={creating}
        onOpenChange={setCreating}
        roles={roles}
        onCreated={(id) => router.push(paths.user(id))}
      />}
    </>
  )
}

function CreateUserDialog({
  open,
  onOpenChange,
  roles,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  roles: Role[]
  onCreated: (id: number) => void
}) {
  const { t } = useI18n()
  const create = useCreateOfficer()
  const [form, setForm] = useState<CreateUserRequest>({ username: '', fullName: '', email: '', role: 'OFFICER' })
  const created = create.data
  const error = create.error
  const emailError = error instanceof ApiError
    ? error.code === 'EMAIL_TAKEN' ? t.errors.EMAIL_TAKEN : error.errors.find(({ field }) => field === 'email')?.message
    : undefined

  function close() {
    create.reset()
    onOpenChange(false)
    if (created) onCreated(created.account.user.id)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (create.isPending || created) return
    create.mutate({ ...form, fullName: form.fullName.trim(), email: form.email.trim() })
  }

  if (created) {
    return (
      <Dialog open={open} onOpenChange={(next) => { if (!next) close() }}>
        <DialogContent className="sm:max-w-lg">
          <TemporaryPasswordPanel password={created.temporaryPassword} showValue onClose={close} />
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !create.isPending) close() }}>
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogIconHeading icon={UserRoundPlus} title={t.users.newUser} description={t.common.requiredNote} />
        <form id="create-user" onSubmit={onSubmit}>
          <fieldset disabled={create.isPending} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName" required requiredText={t.common.required}>{t.users.fullName}</Label>
              <Input
                id="fullName"
                required
                maxLength={120}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newUsername" required requiredText={t.common.required}>{t.users.username}</Label>
              <Input
                id="newUsername"
                required
                pattern="[a-z0-9._\-]{3,64}"
                title={t.users.usernameHint}
                aria-describedby="newUsername-hint"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
              <p id="newUsername-hint" className="text-xs text-muted-foreground">{t.users.usernameHint}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newEmail" required requiredText={t.common.required}>{t.user.email}</Label>
              <Input
                id="newEmail"
                type="email"
                autoComplete="off"
                required
                minLength={3}
                maxLength={254}
                aria-invalid={!!emailError}
                aria-describedby={emailError ? 'new-email-error' : undefined}
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value })
                  if (emailError) create.reset()
                }}
              />
              {emailError && <p id="new-email-error" role="alert" className="text-sm text-destructive">{emailError}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newRole" required requiredText={t.common.required}>{t.users.role}</Label>
              <NativeSelect
                id="newRole"
                required
                className="w-full"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              >
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {t.role[r]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </fieldset>
          {error && (!emailError || (error instanceof ApiError && error.errors.some(({ field }) => field !== 'email'))) && (
            <div className="mt-3"><ErrorState error={error} /></div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" size="lg" disabled={create.isPending} onClick={close}>
            {t.common.cancel}
          </Button>
          <Button type="submit" size="lg" form="create-user" disabled={create.isPending}>
            {create.isPending ? t.users.creating : t.users.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Coverage() {
  const { t, areaBoth } = useI18n()
  const [location, setLocation] = useState<LocationValue>({})
  const coverage = useCommuneCoverage(location.provinceCode, location.districtCode)

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4"><CommunePicker value={location} onChange={setLocation} /></div>
      {!location.provinceCode ? <EmptyState>{t.geography.selectProvince}</EmptyState>
        : coverage.error ? <ErrorState error={coverage.error} />
          : coverage.isLoading ? <Skeleton className="h-40" />
            : !coverage.data?.length ? <EmptyState>{t.geography.empty}</EmptyState>
              : (
                <div className="rounded-lg border bg-background">
                  <Table className="table-stack">
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t.location.commune}</TableHead>
                        <TableHead>{t.users.openTasks}</TableHead>
                        <TableHead>{t.users.officers}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {coverage.data.map(({ commune, officers, openTasks }) => (
                        <TableRow key={commune.code}>
                          <TableCell data-label={t.location.commune} className="font-medium">{areaBoth(commune)}</TableCell>
                          <TableCell data-label={t.users.openTasks}><Badge variant={openTasks > 0 && !officers.length ? 'destructive' : 'secondary'}>{openTasks}</Badge></TableCell>
                          <TableCell data-label={t.users.officers} className="whitespace-normal">
                            {officers.length ? (
                              <ul className="space-y-1">
                                {officers.map((officer) => (
                                  <li key={officer.id}>
                                    <Link className="hover:underline" href={paths.user(officer.id)}>{officer.fullName}</Link>
                                    {' '}<span className="text-muted-foreground">· {t.users.taskCount(officer.openTasks)}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : <span className="text-muted-foreground">{t.users.noOfficers}</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
    </div>
  )
}
