'use client'

import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import type { FormEvent } from 'react'
import { BiName, EmptyState, ErrorState, NativeSelect, PageHeader, Pagination, PriorityBadge } from '@/components/common'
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
      <div aria-label={t.nav.tasks} className="mb-4 flex flex-wrap gap-2">
        <Button variant={queue ? 'outline' : 'default'} aria-pressed={!queue} onClick={() => { if (queue) update({ queue: undefined }) }}>{t.tasks.all}</Button>
        <Button variant={queue ? 'default' : 'outline'} aria-pressed={queue} onClick={() => { if (!queue) update({ queue: 'unassigned' }) }}>{t.tasks.queue}</Button>
      </div>
      <div className="mb-4 space-y-4 rounded-lg border bg-card p-4">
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
          <Button type="submit" variant="outline" size="lg" className="col-span-2 sm:col-auto">{t.oversight.applyFilters}</Button>
        </form>
        <CommunePicker value={filters} onChange={(value) => update({ provinceCode: value.provinceCode, districtCode: value.districtCode, communeCode: value.communeCode })} includeCommune />
        <div className="flex flex-wrap items-center gap-2">
          <MultiFilter title={t.tasks.status} options={TASK_STATUSES} selection={filters.status} labels={t.oversight.ticketStatus} onChange={(value) => update({ status: value })} />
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
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
                {[t.tasks.number, t.tasks.representative, t.oversight.status, t.referrals.col.priority, t.location.commune, queue ? t.tasks.unassignedReason : t.tasks.officer, t.jobs.col.created].map((title) => (
                  <TableHead key={title}>{title}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((task) => (
                <TableRow key={task.id}>
                  <TableCell data-label={t.tasks.number}>
                    <Link className="font-mono text-xs font-semibold text-brand hover:underline" href={paths.task(task.id, params.toString())}>{task.taskNumber}</Link>
                    <p className="mt-1 text-xs text-muted-foreground">{label(t.tasks.types, task.type)}</p>
                  </TableCell>
                  <TableCell data-label={t.tasks.representative}>
                    <BiName en={task.representative.fullNameEn} kh={task.representative.fullNameKh} />
                    <span className="block font-mono text-xs text-muted-foreground">{task.representative.mlvtRecordId}</span>
                  </TableCell>
                  <TableCell data-label={t.oversight.status}><Badge variant="secondary">{label(t.oversight.ticketStatus, task.status)}</Badge></TableCell>
                  <TableCell data-label={t.referrals.col.priority}><PriorityBadge priority={task.priority} /></TableCell>
                  <TableCell data-label={t.location.commune} className="whitespace-normal">
                    {task.location ? <>{area(task.location.commune)}<p className="text-xs text-muted-foreground">{area(task.location.province)}</p></> : '—'}
                  </TableCell>
                  <TableCell data-label={queue ? t.tasks.unassignedReason : t.tasks.officer} className="whitespace-normal">
                    {task.assignedOfficer?.fullName ?? (task.unassignedReason ? label(t.oversight.waitingReasons, task.unassignedReason) : t.common.unassigned)}
                  </TableCell>
                  <TableCell data-label={t.jobs.col.created} className="text-xs text-muted-foreground">{dateTime(task.createdAt)}</TableCell>
                </TableRow>
              ))}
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
