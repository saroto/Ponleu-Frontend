'use client'

import Link from 'next/link'
import { useSearchParamsState } from '@/lib/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, humanize } from '@/lib/format'
import { useAuditLog, useUsers } from '@/lib/queries'
import {
  AUDIT_ACTIONS,
  AUDIT_OUTCOMES,
  AUDIT_RESOURCES,
  type AuditAction,
  type AuditEntry,
  type AuditOutcome,
  type AuditResource,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50

const OUTCOME_STYLE: Record<AuditOutcome, string> = {
  ALLOWED: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  DENIED: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  FAILED: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
}

/** Read-only view of access_audit_logs (append-only in the DB). Filters live in the URL. */
export function AuditLogPage() {
  const [params, setParams] = useSearchParamsState()
  const action = (params.get('action') as AuditAction | null) ?? undefined
  const resource = (params.get('resource') as AuditResource | null) ?? undefined
  const outcome = (params.get('outcome') as AuditOutcome | null) ?? undefined
  const userId = params.get('user') ? Number(params.get('user')) : undefined
  const page = Number(params.get('page') ?? 0)

  const users = useUsers()
  const { data, isLoading, error, isFetching } = useAuditLog({ action, resource, outcome, userId, page, size: PAGE_SIZE })

  function update(key: string, value: string | undefined) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <>
      <PageHeader title="Audit log" description="Who logged in, viewed, changed or was refused what. Entries can't be edited or deleted." />

      <div className="mb-4 flex flex-wrap gap-2">
        <NativeSelect value={userId ?? ''} onChange={(e) => update('user', e.target.value || undefined)}>
          <option value="">Every user</option>
          {users.data?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName} ({u.username})
            </option>
          ))}
        </NativeSelect>
        <Filter label="Every action" values={AUDIT_ACTIONS} value={action} onChange={(v) => update('action', v)} />
        <Filter label="Every resource" values={AUDIT_RESOURCES} value={resource} onChange={(v) => update('resource', v)} />
        <Filter label="Every outcome" values={AUDIT_OUTCOMES} value={outcome} onChange={(v) => update('outcome', v)} />
        {isFetching && !isLoading && <span className="self-center text-xs text-muted-foreground">Updating…</span>}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : data && data.items.length === 0 ? (
        <EmptyState>No audit entries match these filters.</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Outcome</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(e.createdAt)}</TableCell>
                  <TableCell>
                    {e.actor ? (
                      <Link href={`/users/${e.actor.id}`} className="hover:underline">
                        {e.actor.fullName}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Anonymous</span>
                    )}
                  </TableCell>
                  <TableCell>{humanize(e.action)}</TableCell>
                  <TableCell>
                    <ResourceCell entry={e} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {e.communeCode ?? '—'}
                    {e.villageId != null && ` · v${e.villageId}`}
                  </TableCell>
                  <TableCell>
                    <Badge className={cn('border-transparent font-medium', OUTCOME_STYLE[e.outcome])}>{humanize(e.outcome)}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {data && data.totalItems > 0 && (
        <Pagination page={page} size={PAGE_SIZE} total={data.totalItems} onPage={(p) => update('page', String(p))} />
      )}
    </>
  )
}

/** Links the resource when there's a page for it. SESSION ids and failed-login usernames stay plain text. */
function ResourceCell({ entry }: { entry: AuditEntry }) {
  const id = entry.resourceId
  const to =
    id && /^\d+$/.test(id)
      ? entry.resource === 'REFERRAL'
        ? `/referrals/${id}`
        : entry.resource === 'USER' || entry.resource === 'VILLAGE_ASSIGNMENT'
          ? `/users/${id}`
          : null
      : null
  const label = (
    <>
      {humanize(entry.resource)}
      {id && <span className="ml-1 font-mono text-xs text-muted-foreground">{id.length > 12 ? `${id.slice(0, 8)}…` : id}</span>}
    </>
  )
  return to ? (
    <Link href={to} className="hover:underline">
      {label}
    </Link>
  ) : (
    <span title={id ?? undefined}>{label}</span>
  )
}

function Filter<T extends string>({
  label,
  values,
  value,
  onChange,
}: {
  label: string
  values: readonly T[]
  value: T | undefined
  onChange: (value: T | undefined) => void
}) {
  return (
    <NativeSelect value={value ?? ''} onChange={(e) => onChange((e.target.value as T) || undefined)}>
      <option value="">{label}</option>
      {values.map((v) => (
        <option key={v} value={v}>
          {humanize(v)}
        </option>
      ))}
    </NativeSelect>
  )
}
