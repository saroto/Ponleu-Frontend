'use client'

import { ChevronDown, ClipboardList, Inbox, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { FormEvent } from 'react'
import { BiName, EmptyState, ErrorState, NativeSelect, PageHeader, Pagination, PriorityBadge } from '@/components/common'
import { TaskFilterButton, TaskStatusBadge } from '@/components/tasks/TaskPageUI'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useTasks } from '@/hook/task'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { useSearchParamsState } from '@/lib/navigation'
import { countTasksByStatus } from '@/lib/task-counts'
import { PRIORITIES } from '@/types/referrals'
import { MATCH_RESULTS, TASK_STATUSES, TASK_TYPES, UNASSIGNED_REASONS } from '@/types/tasks'
import { CommunePicker } from './CommunePicker'

const DEFAULT_SORT = '-priority,createdAt'
const PAGE_SIZES = [5, 20, 50, 100]

function selectedValues<T extends string>(raw: string | null, options: readonly T[]) {
  const selected = new Set(raw?.split(','))
  return options.filter((option) => selected.has(option))
}

function matchingParam(raw: string | null, pattern: RegExp) {
  return raw && pattern.test(raw) ? raw : undefined
}

export function TasksPage() {
  const { t, label, area, dateTime } = useI18n()
  const [params, setParams] = useSearchParamsState()
  const router = useRouter()
  const queue = params.get('queue') === 'unassigned'
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 2_147_483_647 ? rawPage : 1
  const rawSize = Number(params.get('per_page'))
  const perPage = PAGE_SIZES.includes(rawSize) ? rawSize : 20
  const sort = matchingParam(params.get('sort'), /^-?(priority|createdAt|updatedAt|taskNumber)(,-?(priority|createdAt|updatedAt|taskNumber))*$/) ?? DEFAULT_SORT
  const filters = {
    status: selectedValues(params.get('status'), TASK_STATUSES),
    priority: selectedValues(params.get('priority'), PRIORITIES),
    type: selectedValues(params.get('type'), TASK_TYPES),
    matchResult: selectedValues(params.get('matchResult'), MATCH_RESULTS),
    unassignedReason: selectedValues(params.get('unassignedReason'), UNASSIGNED_REASONS),
    assignee: queue ? 'none' : matchingParam(params.get('assignee'), /^(me|none|[1-9][0-9]{0,17})$/),
    provinceCode: matchingParam(params.get('provinceCode'), /^\d{2}$/),
    districtCode: matchingParam(params.get('districtCode'), /^\d{4}$/),
    communeCode: matchingParam(params.get('communeCode'), /^\d{6}$/),
    taskNumber: matchingParam(params.get('taskNumber'), /^TSK-\d{8}$/),
  }
  const { data, error, isLoading } = useTasks({ filters, sort, page, perPage })
  const statusCounts = countTasksByStatus(data, filters.status)
  const unassignedCount = filters.assignee === 'none' ? data?.total
    : data && !filters.assignee && data.items.length === data.total
      ? data.items.filter(({ assignedOfficer }) => assignedOfficer === null).length : undefined
  const sortFields = {
    priority: t.referrals.col.priority,
    createdAt: t.jobs.col.created,
    updatedAt: t.tasks.updated,
    taskNumber: t.tasks.number,
  }

  function update(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params)
    if (!('page' in changes)) next.delete('page')
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    update({ taskNumber: String(data.get('taskNumber') ?? '').trim().toUpperCase(), assignee: String(data.get('assignee') ?? '').trim() })
  }

  return (
    <>
      <PageHeader title={t.nav.tasks} description={t.tasks.description} />
      <div role="group" aria-label={t.nav.tasks} className="mb-4 flex flex-wrap gap-2">
        <TaskFilterButton icon={ClipboardList} title={t.tasks.all} count={queue ? undefined : data?.total} selected={!queue}
          onClick={() => { if (queue) update({ queue: undefined }) }} />
        <TaskFilterButton icon={Inbox} title={t.tasks.queue} count={unassignedCount} selected={queue}
          onClick={() => { if (!queue) update({ queue: 'unassigned' }) }} />
      </div>
      <div className="mb-4 space-y-4 rounded-xl border bg-card p-4">
        <div role="group" aria-label={t.tasks.status} className="flex flex-wrap gap-2 border-b pb-4">
          {TASK_STATUSES.map((status) => {
            const checked = filters.status.includes(status)
            return (
              <TaskFilterButton key={status} title={t.oversight.ticketStatus[status]} status={status}
                count={statusCounts[status]} selected={checked}
                onClick={() => update({ status: (checked ? filters.status.filter((item) => item !== status) : [...filters.status, status]).join(',') })} />
            )
          })}
        </div>
        <form key={JSON.stringify([queue, filters.assignee, filters.taskNumber])} onSubmit={applySearch} className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="task-number">{t.tasks.number}</Label>
            <Input id="task-number" name="taskNumber" placeholder="TSK-00000001" pattern="[Tt][Ss][Kk]-[0-9]{8}" defaultValue={filters.taskNumber} className="h-9 w-full sm:w-48" />
          </div>
          {!queue && (
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="task-assignee">{t.tasks.assigneeFilter}</Label>
              <Input id="task-assignee" name="assignee" placeholder={t.tasks.assigneeHint} pattern="me|none|[1-9][0-9]{0,17}" defaultValue={filters.assignee} className="h-9 w-full sm:w-48" />
            </div>
          )}
          <Button type="submit" variant="outline" size="lg" className="col-span-2 sm:col-auto"><Search aria-hidden="true" />{t.oversight.applyFilters}</Button>
        </form>
        <CommunePicker value={filters} onChange={(value) => update({ provinceCode: value.provinceCode, districtCode: value.districtCode, communeCode: value.communeCode })} includeCommune />
        <div className="flex flex-wrap items-center gap-2">
          <MultiFilter title={t.referrals.col.priority} options={PRIORITIES} selection={filters.priority} labels={t.priority} onChange={(value) => update({ priority: value })} />
          <MultiFilter title={t.jobs.col.type} options={TASK_TYPES} selection={filters.type} labels={t.tasks.types} onChange={(value) => update({ type: value })} />
          <MultiFilter title={t.tasks.match} options={MATCH_RESULTS} selection={filters.matchResult} labels={t.tasks.matches} onChange={(value) => update({ matchResult: value })} />
          <MultiFilter title={t.tasks.unassignedReason} options={UNASSIGNED_REASONS} selection={filters.unassignedReason} labels={t.oversight.waitingReasons} onChange={(value) => update({ unassignedReason: value })} />
          <Button variant="ghost" onClick={() => setParams(new URLSearchParams(queue ? { queue: 'unassigned' } : {}))}>{t.referrals.clearFilters}</Button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Label htmlFor="task-sort">{t.oversight.sort}</Label>
        <NativeSelect id="task-sort" value={sort} onChange={(event) => update({ sort: event.target.value })}>
          <option value={DEFAULT_SORT}>{t.tasks.defaultSort}</option>
          {Object.entries(sortFields).map(([field, name]) => (
            <optgroup key={field} label={name}>
              <option value={field}>{t.tasks.sortAscending(name)}</option>
              <option value={`-${field}`}>{t.tasks.sortDescending(name)}</option>
            </optgroup>
          ))}
          {sort !== DEFAULT_SORT && sort.includes(',') && <option value={sort}>{t.tasks.customSort}</option>}
        </NativeSelect>
        <Label htmlFor="task-page-size" className="sm:ms-auto">{t.tasks.perPage}</Label>
        <NativeSelect id="task-page-size" value={perPage} onChange={(event) => update({ per_page: event.target.value })}>
          {PAGE_SIZES.map((size) => <option key={size}>{size}</option>)}
        </NativeSelect>
      </div>
      {error ? <ErrorState error={error} /> : isLoading ? <Skeleton className="h-64" /> : !data?.items.length ? (
        <EmptyState>{queue ? t.tasks.emptyQueue : t.tasks.noTasks}</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="table-stack">
            <TableHeader className="bg-muted/50 [&_th]:px-4 [&_th]:text-xs [&_th]:text-muted-foreground">
              <TableRow className="hover:bg-transparent">
                {[t.tasks.number, t.tasks.representative, t.oversight.status, t.referrals.col.priority, t.location.commune, queue ? t.tasks.unassignedReason : t.tasks.officer, t.jobs.col.created].map((title) => (
                  <TableHead key={title}>{title}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((task) => {
                const href = paths.task(task.id, params.toString())
                return (
                  <TableRow key={task.id} className="cursor-pointer focus-within:bg-muted/50" onClick={() => router.push(href)}>
                    <TableCell className="px-4 py-3 before:hidden">
                      <Link className="inline-flex min-w-0 items-center gap-2.5 rounded-md text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        href={href} onClick={(event) => event.stopPropagation()}>
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                          <ClipboardList aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-mono text-xs font-semibold text-brand">{task.taskNumber}</span>
                          <span className="block text-xs whitespace-normal text-muted-foreground">{label(t.tasks.types, task.type)}</span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell data-label={t.tasks.representative} className="px-4 font-medium whitespace-normal">
                      <BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} />
                      <span className="block font-mono text-xs text-muted-foreground">{task.representative.mlvtRecordId}</span>
                    </TableCell>
                    <TableCell data-label={t.oversight.status} className="px-4"><TaskStatusBadge status={task.status} /></TableCell>
                    <TableCell data-label={t.referrals.col.priority} className="px-4"><PriorityBadge priority={task.priority} /></TableCell>
                    <TableCell data-label={t.location.commune} className="px-4 whitespace-normal">
                      {task.location ? <>{area(task.location.commune)}<p className="text-xs text-muted-foreground">{area(task.location.province)}</p></> : '—'}
                    </TableCell>
                    <TableCell data-label={queue ? t.tasks.unassignedReason : t.tasks.officer} className="px-4 whitespace-normal">
                      {task.assignedOfficer?.fullName ?? (task.unassignedReason ? label(t.oversight.waitingReasons, task.unassignedReason) : t.common.unassigned)}
                    </TableCell>
                    <TableCell data-label={t.jobs.col.created} className="px-4 text-xs text-muted-foreground"><time dateTime={task.createdAt}>{dateTime(task.createdAt)}</time></TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (page > 1 || data.total > data.perPage) && (
        <Pagination page={page - 1} size={data.perPage} total={data.total} onPage={(next) => update({ page: String(next + 1) })} />
      )}
    </>
  )
}

function MultiFilter<T extends string>({ title, options, selection, labels, onChange }: {
  title: string
  options: readonly T[]
  selection: T[]
  labels: Record<T, string>
  onChange: (value: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        {title}{selection.length > 0 && <Badge variant="secondary">{selection.length}</Badge>}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-max max-w-xs">
        {options.map((option) => (
          <DropdownMenuCheckboxItem key={option} checked={selection.includes(option)}
            onCheckedChange={(checked) => onChange((checked ? [...selection, option] : selection.filter((item) => item !== option)).join(','))}>
            {labels[option]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
