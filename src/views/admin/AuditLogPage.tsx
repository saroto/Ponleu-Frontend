'use client'

import Link from 'next/link'
import { Ban, CheckCircle2, FileSearch, ShieldCheck, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useSearchParamsState } from '@/lib/navigation'
import { QueryState, TableSkeleton } from '@/components/states'
import { EmptyState, InitialsAvatar, NativeSelect, PageHeader, Pagination, Surface, Toolbar } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
const OUTCOME_ICON: Record<AuditOutcome, LucideIcon> = {
  ALLOWED: CheckCircle2,
  DENIED: Ban,
  FAILED: TriangleAlert,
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
  const filtered = !!(action || resource || outcome || userId)
  const audit = useAuditLog({ action, resource, outcome, userId, page, size: PAGE_SIZE })

  function update(key: string, value: string | undefined) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <>
      <PageHeader title={t.audit.title} description={t.audit.desc} icon={ShieldCheck} />

      <Toolbar className="grid grid-cols-2 sm:flex">
        <NativeSelect aria-label={t.audit.col.user} value={userId ?? ''} onChange={(e) => update('user', e.target.value || undefined)}>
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
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setParams(new URLSearchParams())}>
            <X /> {t.referrals.clearFilters}
          </Button>
        )}
        <span className="col-span-2 text-sm text-muted-foreground tabular-nums sm:ml-auto">
          {audit.isFetching && !audit.isPending ? t.common.updating : null}
        </span>
      </Toolbar>

      <QueryState
        query={audit}
        loading={<TableSkeleton rows={10} columns={6} />}
        isEmpty={(d) => d.items.length === 0}
        empty={
          page > 0 ? (
            <EmptyState
              icon={FileSearch}
              action={
                <Button variant="outline" size="sm" onClick={() => update('page', undefined)}>
                  {t.state.firstPage}
                </Button>
              }
            >
              {t.state.pageEmpty}
            </EmptyState>
          ) : filtered ? (
            <EmptyState
              icon={FileSearch}
              action={
                <Button variant="outline" size="sm" onClick={() => setParams(new URLSearchParams())}>
                  {t.referrals.clearFilters}
                </Button>
              }
            >
              {t.audit.none}
            </EmptyState>
          ) : (
            <EmptyState icon={ShieldCheck}>{t.audit.empty}</EmptyState>
          )
        }
      >
        {(data) => (
          <>
            <Surface>
              <Table className="table-stack">
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">{t.audit.col.when}</TableHead>
                    <TableHead>{t.audit.col.user}</TableHead>
                    <TableHead>{t.audit.col.action}</TableHead>
                    <TableHead>{t.audit.col.resource}</TableHead>
                    <TableHead>{t.audit.col.location}</TableHead>
                    <TableHead className="pr-4">{t.audit.col.outcome}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell data-label={t.audit.col.when} className="pl-4 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {dateTime(e.createdAt)}
                      </TableCell>
                      <TableCell data-label={t.audit.col.user}>
                        {e.actor ? (
                          <span className="inline-flex items-center gap-2">
                            <InitialsAvatar name={e.actor.fullName} className="size-6 text-[0.6rem]" />
                            {canVisit(can, paths.user(e.actor.id)) ? (
                              <Link href={paths.user(e.actor.id)} className="touch-target font-medium hover:underline">
                                {e.actor.fullName}
                              </Link>
                            ) : (
                              <span className="font-medium">{e.actor.fullName}</span>
                            )}
                          </span>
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
                      <TableCell data-label={t.audit.col.outcome} className="pr-4">
                        <OutcomeBadge outcome={e.outcome} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Surface>
            {data.totalItems > PAGE_SIZE && (
              <Pagination page={page} size={PAGE_SIZE} total={data.totalItems} onPage={(p) => update('page', String(p))} />
            )}
          </>
        )}
      </QueryState>
    </>
  )
}

function OutcomeBadge({ outcome }: { outcome: AuditOutcome }) {
  const { t, label } = useI18n()
  const Icon = OUTCOME_ICON[outcome]
  return (
    <Badge className={cn('border-transparent font-medium', OUTCOME_STYLE[outcome])}>
      <Icon aria-hidden />
      {label(t.auditOutcome, outcome)}
    </Badge>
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
    <Link href={to} className="touch-target hover:underline">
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
    <NativeSelect aria-label={label} value={value ?? ''} onChange={(e) => onChange((e.target.value as T) || undefined)}>
      <option value="">{label}</option>
      {values.map((v) => (
        <option key={v} value={v}>
          {labels[v]}
        </option>
      ))}
    </NativeSelect>
  )
}
