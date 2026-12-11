'use client'

import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
import { manageableRoles } from '@/lib/roles'
import type { OfficerFilters, OfficerSort } from '@/service/officer.service'
import type { Role } from '@/types/auth'
import { CommunePicker } from './CommunePicker'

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
          <TabsList aria-label={t.users.title}>
            <TabsTrigger value="officers">{t.users.directory}</TabsTrigger>
            <TabsTrigger value="coverage">{t.users.coverage}</TabsTrigger>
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
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <NativeSelect aria-label={t.users.role} value={filters.role ?? ''} onChange={(e) => filter({ role: (e.target.value || undefined) as Role | undefined })}>
          <option value="">{t.users.allRoles}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.role[r]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t.users.col.status} value={filters.active?.toString() ?? ''}
          onChange={(e) => filter({ active: e.target.value ? e.target.value === 'true' : undefined })}>
          <option value="">{t.users.allStatuses}</option>
          <option value="true">{t.common.active}</option>
          <option value="false">{t.common.inactive}</option>
        </NativeSelect>
        <NativeSelect aria-label={t.users.sort} value={filters.sort} onChange={(e) => filter({ sort: e.target.value as OfficerSort })}>
          <option value="username">{t.users.sortBy(t.users.col.username)}</option>
          <option value="fullName">{t.users.sortBy(t.users.col.name)}</option>
          <option value="role">{t.users.sortBy(t.users.col.role)}</option>
          <option value="createdAt">{t.users.sortBy(t.users.col.created)}</option>
        </NativeSelect>
        {can('USER_MANAGE') && roles.length > 0 && (
          <Button className="sm:ms-auto" onClick={() => setCreating(true)}><Plus /> {t.users.newUser}</Button>
        )}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.users.length ? (
        <EmptyState>{t.users.none}</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead>{t.users.col.name}</TableHead>
                <TableHead>{t.users.col.username}</TableHead>
                <TableHead>{t.users.col.role}</TableHead>
                <TableHead>{t.users.col.status}</TableHead>
                <TableHead>{t.users.col.created}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.users.map((u) => (
                <TableRow key={u.id} className="cursor-pointer" onClick={() => router.push(paths.user(u.id))}>
                  <TableCell data-label={t.users.col.name}>
                    <Link href={paths.user(u.id)} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline focus-visible:underline focus-visible:outline-none">
                      {u.fullName}
                    </Link>
                  </TableCell>
                  <TableCell data-label={t.users.col.username} className="font-mono text-xs">{u.username}</TableCell>
                  <TableCell data-label={t.users.col.role}>{label(t.role, u.role)}</TableCell>
                  <TableCell data-label={t.users.col.status}>
                    <Badge variant={u.active ? 'secondary' : 'outline'}>{u.active ? t.common.active : t.common.inactive}</Badge>
                  </TableCell>
                  <TableCell data-label={t.users.col.created} className="text-muted-foreground">{dateTime(u.createdAt)}</TableCell>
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
  const [form, setForm] = useState({ username: '', fullName: '', password: '', role: 'OFFICER' as Role })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate({ ...form, fullName: form.fullName.trim() }, {
      onSuccess: (user) => {
        onOpenChange(false)
        setForm({ username: '', fullName: '', password: '', role: 'OFFICER' })
        onCreated(user.id)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!create.isPending) onOpenChange(next) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.users.newUser}</DialogTitle>
          <DialogDescription>{t.common.requiredNote}</DialogDescription>
        </DialogHeader>
        <form id="create-user" className="space-y-3" onSubmit={onSubmit}>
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
            <Label htmlFor="newPassword" required requiredText={t.common.required}>{t.users.password}</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              aria-describedby="newPassword-hint"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <p id="newPassword-hint" className="text-xs text-muted-foreground">{t.users.passwordHint}</p>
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
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={create.isPending} onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="create-user" disabled={create.isPending}>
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
      <CommunePicker value={location} onChange={setLocation} />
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
                          <TableCell data-label={t.users.openTasks}>{openTasks}</TableCell>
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
