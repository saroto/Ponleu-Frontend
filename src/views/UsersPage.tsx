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
import { useAuth } from '@/lib/auth'
import { formatDateTime, humanize } from '@/lib/format'
import { useCreateUser, useUsers } from '@/lib/queries'
import { manageableRoles } from '@/lib/roles'
import type { Role } from '@/lib/types'

export function UsersPage() {
  const { me, can } = useAuth()
  const router = useRouter()
  const [role, setRole] = useState<Role | ''>('')
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useUsers(role || undefined)

  return (
    <>
      <PageHeader
        title="Users"
        description="Officers only see referrals in villages assigned to them."
        actions={
          can('USER_MANAGE') && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New user
            </Button>
          )
        }
      />

      <div className="mb-4">
        <NativeSelect value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
          <option value="">All roles</option>
          <option value="SUPER_ADMIN">Super admin</option>
          <option value="ADMIN">Admin</option>
          <option value="OFFICER">Officer</option>
        </NativeSelect>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : data?.length === 0 ? (
        <EmptyState>No users.</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((u) => (
                <TableRow key={u.id} className="cursor-pointer" onClick={() => router.push(`/users/${u.id}`)}>
                  <TableCell>
                    <Link href={`/users/${u.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline focus-visible:underline focus-visible:outline-none">
                      {u.fullName}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{u.username}</TableCell>
                  <TableCell>{humanize(u.role)}</TableCell>
                  <TableCell>
                    <Badge variant={u.active ? 'secondary' : 'outline'}>{u.active ? 'Active' : 'Inactive'}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(u.createdAt)}</TableCell>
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
        onCreated={(id) => router.push(`/users/${id}`)}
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
          <DialogTitle>New user</DialogTitle>
        </DialogHeader>
        <form id="create-user" className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              required
              maxLength={120}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newUsername">Username</Label>
            <Input
              id="newUsername"
              required
              pattern="[a-z0-9._\-]{3,64}"
              title="3–64 characters: lowercase letters, digits, . _ -"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">Password</Label>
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
            <Label htmlFor="newRole">Role</Label>
            <NativeSelect
              id="newRole"
              className="w-full"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {humanize(r)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-user" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create user'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
