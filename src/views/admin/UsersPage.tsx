'use client'

import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ChevronRight, Loader2, Plus, Search, SearchX, UserRound, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { QueryState, TableSkeleton } from '@/components/states'
import { ActiveLabel, EmptyState, ErrorState, InitialsAvatar, NativeSelect, PageHeader, Surface, Toolbar } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { useCreateUser, useUsers } from '@/lib/queries'
import { manageableRoles } from '@/lib/roles'
import { ApiError, errorMessage } from '@/lib/api'
import { fieldErrors } from '@/lib/errors'
import type { Role } from '@/types/auth'
import { cn } from '@/lib/utils'

const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'OFFICER']

const ROLE_STYLE: Record<Role, string> = {
  SUPER_ADMIN: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  ADMIN: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  OFFICER: 'bg-brand-soft text-brand',
}

export function UsersPage() {
  const { me, can } = useAuth()
  const { t, dateTime } = useI18n()
  const router = useRouter()
  const [role, setRole] = useState<Role | ''>('')
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const usersQuery = useUsers(role || undefined)
  const { data } = usersQuery

  const term = search.trim().toLowerCase()
  const users = useMemo(
    () =>
      term
        ? data?.filter((u) => u.fullName.toLowerCase().includes(term) || u.username.toLowerCase().includes(term))
        : data,
    [data, term],
  )

  return (
    <>
      <PageHeader
        title={t.users.title}
        description={t.users.desc}
        icon={Users}
        actions={
          can('USER_MANAGE') && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> {t.users.newUser}
            </Button>
          )
        }
      />

      <Toolbar>
        <div className="relative w-full sm:w-72">
          <Search aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t.users.searchPlaceholder}
            placeholder={t.users.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 bg-background ps-8"
          />
        </div>
        <NativeSelect aria-label={t.users.col.role} value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
          <option value="">{t.users.allRoles}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.role[r]}
            </option>
          ))}
        </NativeSelect>
        {users && <span className="ml-auto text-sm text-muted-foreground tabular-nums">{t.users.count(users.length)}</span>}
      </Toolbar>

      <QueryState
        query={usersQuery}
        loading={<TableSkeleton rows={6} columns={4} avatar />}
        isEmpty={(all) => all.length === 0 || users?.length === 0}
        empty={
          data?.length === 0 && !role ? (
            <EmptyState icon={UserRound}>{t.users.none}</EmptyState>
          ) : (
            <EmptyState
              icon={SearchX}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setRole('')
                  }}
                >
                  {t.referrals.clearFilters}
                </Button>
              }
            >
              {t.users.noMatch}
            </EmptyState>
          )
        }
      >
        {() => (
          // Columns follow the space the list actually has, so it suits the sidebar layout too.
          <div className="@container">
            {/* Narrow: one compact row per user, the whole row a link. */}
            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs @3xl:hidden">
              {users?.map((u) => (
                <li key={u.id}>
                  <Link
                    href={paths.user(u.id)}
                    className="group flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                  >
                    <InitialsAvatar name={u.fullName} tone={u.id === me?.user.id ? 'brand' : 'muted'} className={cn(!u.active && 'opacity-50')} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className={cn('truncate font-medium group-hover:underline', !u.active && 'text-muted-foreground')}>{u.fullName}</span>
                          {u.id === me?.user.id && <YouTag />}
                        </span>
                        <RoleBadge role={u.role} />
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">{u.username}</span>
                        <span aria-hidden>·</span>
                        <ActiveLabel active={u.active} />
                        <span aria-hidden>·</span>
                        <span>{dateTime(u.createdAt)}</span>
                      </div>
                    </div>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground/60 group-hover:text-foreground" />
                  </Link>
                </li>
              ))}
            </ul>

            {/* Wide: the table. */}
            <Surface className="hidden @3xl:block">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">{t.users.col.name}</TableHead>
                    <TableHead>{t.users.col.role}</TableHead>
                    <TableHead>{t.users.col.status}</TableHead>
                    <TableHead>{t.users.col.created}</TableHead>
                    <TableHead className="w-8 pr-4">
                      <span className="sr-only">{t.users.col.name}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users?.map((u) => (
                    <TableRow key={u.id} className="group cursor-pointer" onClick={() => router.push(paths.user(u.id))}>
                      <TableCell className="py-3 pl-4">
                        <span className="flex items-center gap-3 text-left">
                          <InitialsAvatar
                            name={u.fullName}
                            tone={u.id === me?.user.id ? 'brand' : 'muted'}
                            className={cn(!u.active && 'opacity-50')}
                          />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              {/* The row click is a mouse shortcut; this link is what keyboards and screen readers use. */}
                              <Link
                                href={paths.user(u.id)}
                                onClick={(e) => e.stopPropagation()}
                                className={cn(
                                  'font-medium hover:underline focus-visible:underline focus-visible:outline-none',
                                  !u.active && 'text-muted-foreground',
                                )}
                              >
                                {u.fullName}
                              </Link>
                              {u.id === me?.user.id && <YouTag />}
                            </span>
                            <span className="block font-mono text-xs text-muted-foreground">{u.username}</span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell>
                        <ActiveLabel active={u.active} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{dateTime(u.createdAt)}</TableCell>
                      <TableCell className="pr-4">
                        <ChevronRight
                          aria-hidden
                          className="ml-auto size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Surface>
          </div>
        )}
      </QueryState>

      <CreateUserDialog
        open={creating}
        onOpenChange={setCreating}
        roles={manageableRoles(me?.user.role)}
        onCreated={(id) => router.push(paths.user(id))}
      />
    </>
  )
}

function RoleBadge({ role }: { role: Role }) {
  const { t, label } = useI18n()
  return <Badge className={cn('shrink-0 border-transparent font-medium', ROLE_STYLE[role])}>{label(t.role, role)}</Badge>
}

/** Marks the signed-in user's own row. */
function YouTag() {
  const { t } = useI18n()
  return (
    <span className="shrink-0 rounded-full border px-1.5 text-[0.65rem] leading-4 font-medium text-muted-foreground">{t.referrals.you}</span>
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
  const create = useCreateUser()
  const [form, setForm] = useState({ username: '', fullName: '', password: '', role: 'OFFICER' as Role })

  // Server errors shown where they belong: field violations under their input, a taken username under
  // the username, anything else as one message above the form. Editing a field clears its message.
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const serverFields = fieldErrors(create.error)
  if (create.error instanceof ApiError && create.error.code === 'USERNAME_TAKEN') serverFields.username = errorMessage(create.error)
  const fields = Object.fromEntries(Object.entries(serverFields).filter(([k]) => !dismissed.has(k)))
  const formError = create.isError && Object.keys(serverFields).length === 0 ? create.error : null

  function edit<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm({ ...form, [key]: value })
    if (fields[key]) setDismissed(new Set(dismissed).add(key))
  }

  function close(next: boolean) {
    if (!next) {
      create.reset()
      setDismissed(new Set())
    }
    onOpenChange(next)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setDismissed(new Set())
    create.mutate(form, {
      onSuccess: (user) => {
        close(false)
        setForm({ username: '', fullName: '', password: '', role: 'OFFICER' })
        onCreated(user.id)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !create.isPending && close(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.users.newUser}</DialogTitle>
          <DialogDescription>{t.users.desc}</DialogDescription>
        </DialogHeader>
        <form id="create-user" className="space-y-4" onSubmit={onSubmit}>
          {formError && <ErrorState error={formError} />}
          <Field id="fullName" label={t.users.fullName} error={fields.fullName}>
            <Input
              id="fullName"
              required
              maxLength={120}
              autoComplete="off"
              aria-invalid={!!fields.fullName || undefined}
              aria-describedby={fields.fullName ? 'fullName-error' : undefined}
              value={form.fullName}
              onChange={(e) => edit('fullName', e.target.value)}
            />
          </Field>
          <Field id="newUsername" label={t.users.username} error={fields.username} hint={t.users.usernameHint}>
            <Input
              id="newUsername"
              required
              pattern="[a-z0-9._\-]{3,64}"
              title={t.users.usernameHint}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!fields.username || undefined}
              aria-describedby={fields.username ? 'newUsername-error' : 'newUsername-hint'}
              value={form.username}
              onChange={(e) => edit('username', e.target.value)}
            />
          </Field>
          <Field id="newPassword" label={t.users.password} error={fields.password}>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              aria-invalid={!!fields.password || undefined}
              aria-describedby={fields.password ? 'newPassword-error' : undefined}
              value={form.password}
              onChange={(e) => edit('password', e.target.value)}
            />
          </Field>
          <Field id="newRole" label={t.users.role} error={fields.role}>
            <NativeSelect
              id="newRole"
              className="w-full"
              aria-invalid={!!fields.role || undefined}
              value={form.role}
              onChange={(e) => edit('role', e.target.value as Role)}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {t.role[r]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={create.isPending} onClick={() => close(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="create-user" disabled={create.isPending}>
            {create.isPending && <Loader2 className="animate-spin" />}
            {create.isPending ? t.users.creating : t.users.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Label, control, then either the server's message for this field (red) or the hint. */
function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
