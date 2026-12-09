'use client'

import Link from 'next/link'
import { useSearchParamsState } from '@/lib/navigation'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n'
import { canVisit, paths } from '@/lib/access'
import { useAuth } from '@/hook/auth'
import { useAuditLog, useUsers } from '@/lib/queries'
import {
  AUDIT_ACTIONS,
  AUDIT_OUTCOMES,
  AUDIT_RESOURCES,
  type AuditAction,
  type AuditEntry,
  type AuditOutcome,
  type AuditResource,
} from '@/types/audit'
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
  const { t, label, dateTime } = useI18n()
  const { can } = useAuth()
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
      <PageHeader title={t.audit.title} description={t.audit.desc} />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <NativeSelect value={userId ?? ''} onChange={(e) => update('user', e.target.value || undefined)}>
          <option value="">{t.audit.everyUser}</option>
          {users.data?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName} ({u.username})
            </option>
          ))}
        </NativeSelect>
        <Filter label={t.audit.everyAction} labels={t.auditAction} values={AUDIT_ACTIONS} value={action} onChange={(v) => update('action', v)} />
        <Filter
          label={t.audit.everyResource}
          labels={t.auditResource}
          values={AUDIT_RESOURCES}
          value={resource}
          onChange={(v) => update('resource', v)}
        />
        <Filter label={t.audit.everyOutcome} labels={t.auditOutcome} values={AUDIT_OUTCOMES} value={outcome} onChange={(v) => update('outcome', v)} />
        {isFetching && !isLoading && <span className="self-center text-xs text-muted-foreground">{t.common.updating}</span>}
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : data && data.items.length === 0 ? (
        <EmptyState>{t.audit.none}</EmptyState>
      ) : (
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                <TableHead>{t.audit.col.when}</TableHead>
                <TableHead>{t.audit.col.user}</TableHead>
                <TableHead>{t.audit.col.action}</TableHead>
                <TableHead>{t.audit.col.resource}</TableHead>
                <TableHead>{t.audit.col.location}</TableHead>
                <TableHead>{t.audit.col.outcome}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell data-label={t.audit.col.when} className="whitespace-nowrap text-muted-foreground">{dateTime(e.createdAt)}</TableCell>
                  <TableCell data-label={t.audit.col.user}>
                    {e.actor ? (
                      canVisit(can, paths.user(e.actor.id)) ? (
                        <Link href={paths.user(e.actor.id)} className="hover:underline">
                          {e.actor.fullName}
                        </Link>
                      ) : (
                        e.actor.fullName
                      )
                    ) : (
                      <span className="text-muted-foreground">{t.audit.anonymous}</span>
                    )}
                  </TableCell>
                  <TableCell data-label={t.audit.col.action}>{label(t.auditAction, e.action)}</TableCell>
                  <TableCell data-label={t.audit.col.resource}>
                    <span>
                      <ResourceCell entry={e} />
                    </span>
                  </TableCell>
                  <TableCell data-label={t.audit.col.location} className="font-mono text-xs">
                    <span>
                      {e.communeCode ?? '—'}
                      {e.villageId != null && ` · v${e.villageId}`}
                    </span>
                  </TableCell>
                  <TableCell data-label={t.audit.col.outcome}>
                    <Badge className={cn('border-transparent font-medium', OUTCOME_STYLE[e.outcome])}>{label(t.auditOutcome, e.outcome)}</Badge>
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
  const { t, label: labelOf } = useI18n()
  const { can } = useAuth()
  const id = entry.resourceId
  const target =
    id && /^\d+$/.test(id)
      ? entry.resource === 'REFERRAL'
        ? paths.referral(id)
        : entry.resource === 'USER' || entry.resource === 'VILLAGE_ASSIGNMENT'
          ? paths.user(id)
          : null
      : null
  // Link only to pages this user may open (an admin without referral access sees the id only).
  const to = target && canVisit(can, target) ? target : null
  const label = (
    <>
      {labelOf(t.auditResource, entry.resource)}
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
  labels,
  values,
  value,
  onChange,
}: {
  label: string
  labels: Record<T, string>
  values: readonly T[]
  value: T | undefined
  onChange: (value: T | undefined) => void
}) {
  return (
    <NativeSelect value={value ?? ''} onChange={(e) => onChange((e.target.value as T) || undefined)}>
      <option value="">{label}</option>
      {values.map((v) => (
        <option key={v} value={v}>
          {labels[v]}
        </option>
      ))}
    </NativeSelect>
  )
}
