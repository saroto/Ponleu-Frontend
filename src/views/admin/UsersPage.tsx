'use client'

import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { useCreateUser, useUsers } from '@/lib/queries'
import { manageableRoles } from '@/lib/roles'
import type { Role } from '@/types/auth'

const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'OFFICER']

export function UsersPage() {
  const { me, can } = useAuth()
  const { t, label, dateTime } = useI18n()
  const router = useRouter()
  const [role, setRole] = useState<Role | ''>('')
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useUsers(role || undefined)

  return (
    <>
      <PageHeader
        title={t.users.title}
        description={t.users.desc}
        actions={
          can('USER_MANAGE') && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> {t.users.newUser}
            </Button>
          )
        }
      />

      <div className="mb-4">
        <NativeSelect value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
          <option value="">{t.users.allRoles}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.role[r]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : data?.length === 0 ? (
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
              {data?.map((u) => (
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

      <CreateUserDialog
        open={creating}
        onOpenChange={setCreating}
        roles={manageableRoles(me?.user.role)}
        onCreated={(id) => router.push(paths.user(id))}
      />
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
  const create = useCreateUser()
  const [form, setForm] = useState({ username: '', fullName: '', password: '', role: 'OFFICER' as Role })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate(form, {
      onSuccess: (user) => {
        onOpenChange(false)
        setForm({ username: '', fullName: '', password: '', role: 'OFFICER' })
        onCreated(user.id)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.users.newUser}</DialogTitle>
        </DialogHeader>
        <form id="create-user" className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="fullName">{t.users.fullName}</Label>
            <Input
              id="fullName"
              required
              maxLength={120}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newUsername">{t.users.username}</Label>
            <Input
              id="newUsername"
              required
              pattern="[a-z0-9._\-]{3,64}"
              title={t.users.usernameHint}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">{t.users.password}</Label>
            <Input
              id="newPassword"
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newRole">{t.users.role}</Label>
            <NativeSelect
              id="newRole"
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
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
