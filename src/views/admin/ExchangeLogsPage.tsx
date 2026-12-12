'use client'

import { Braces, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogIconHeading, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useExchangeLogs } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import type { ExchangeFilters } from '@/service/oversight.service'
import { EXCHANGE_DIRECTIONS, EXCHANGE_OUTCOMES, MINISTRIES, type ExchangeLog, type ExchangeMinistry } from '@/types/oversight'

export function ExchangeLogsPage() {
  const params = useSearchParams()
  const ministry = MINISTRIES.find((value) => value === params.get('ministry'))
  return <ExchangeLogs key={ministry} ministry={ministry} />
}

function ExchangeLogs({ ministry }: { ministry?: ExchangeMinistry }) {
  const { t, dateTime, label } = useI18n()
  const [filters, setFilters] = useState<ExchangeFilters>({ ministry })
  const [page, setPage] = useState(0)
  const { data, error, isLoading } = useExchangeLogs(filters, page)

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setFilters({
      direction: (values.get('direction') || undefined) as ExchangeFilters['direction'],
      ministry: (values.get('ministry') || undefined) as ExchangeFilters['ministry'],
      outcome: (values.get('outcome') || undefined) as ExchangeFilters['outcome'],
      transactionId: String(values.get('transactionId') ?? '').trim() || undefined,
      recordReference: String(values.get('recordReference') ?? '').trim() || undefined,
    })
    setPage(0)
  }

  return (
    <>
      <PageHeader title={t.nav.exchangeLogs} description={t.oversight.exchangeDescription} />
      <form onSubmit={submitFilters} className="mb-4 grid grid-cols-2 items-end gap-3 rounded-xl border bg-card p-4 sm:flex sm:flex-wrap">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-direction">{t.oversight.direction}</Label>
          <NativeSelect id="exchange-direction" name="direction" className="block w-full">
            <option value="">{t.oversight.allDirections}</option>
            {EXCHANGE_DIRECTIONS.map((direction) => <option key={direction} value={direction}>{t.oversight.directions[direction]}</option>)}
          </NativeSelect>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-ministry">{t.oversight.ministry}</Label>
          <NativeSelect id="exchange-ministry" name="ministry" defaultValue={ministry ?? ''} className="block w-full">
            <option value="">{t.oversight.allMinistries}</option>
            {MINISTRIES.map((ministry) => <option key={ministry} value={ministry}>{t.oversight.ministryNames[ministry]}</option>)}
          </NativeSelect>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-outcome">{t.oversight.outcome}</Label>
          <NativeSelect id="exchange-outcome" name="outcome" className="block w-full">
            <option value="">{t.oversight.allOutcomes}</option>
            {EXCHANGE_OUTCOMES.map((outcome) => <option key={outcome} value={outcome}>{t.oversight.outcomes[outcome]}</option>)}
          </NativeSelect>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-transaction">{t.oversight.transaction}</Label>
          <Input id="exchange-transaction" name="transactionId" maxLength={100} className="h-9 w-full sm:w-44" />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-record">{t.oversight.record}</Label>
          <Input id="exchange-record" name="recordReference" maxLength={100} className="h-9 w-full sm:w-44" />
        </div>
        <Button type="submit" variant="outline" size="lg" className="col-span-2 sm:col-auto">{t.oversight.applyFilters}</Button>
      </form>
      {error ? <ErrorState error={error} /> : isLoading ? <Skeleton className="h-48" /> : !data?.items.length ? (
        <EmptyState>{t.oversight.noExchanges}</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="table-stack">
            <TableHeader className="bg-muted/50 [&_th]:text-xs [&_th]:text-muted-foreground">
              <TableRow className="hover:bg-transparent">
                <TableHead>{t.oversight.direction}</TableHead>
                <TableHead>{t.oversight.ministry}</TableHead>
                <TableHead>{t.oversight.transaction}</TableHead>
                <TableHead>{t.oversight.record}</TableHead>
                <TableHead>{t.oversight.outcome}</TableHead>
                <TableHead>{t.jobs.col.created}</TableHead>
                <TableHead>{t.oversight.fields}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((row, index) => (
                <TableRow key={JSON.stringify([page, index, row.createdAt, row.transactionId, row.recordReference])}>
                  <TableCell data-label={t.oversight.direction}>{label(t.oversight.directions, row.direction)}</TableCell>
                  <TableCell data-label={t.oversight.ministry}>{t.oversight.ministryNames[row.ministry as keyof typeof t.oversight.ministryNames] ?? row.ministry}</TableCell>
                  <TableCell data-label={t.oversight.transaction} className="break-all whitespace-normal font-mono text-xs">{row.transactionId ?? '—'}</TableCell>
                  <TableCell data-label={t.oversight.record} className="break-all whitespace-normal font-mono text-xs">{row.recordReference ?? '—'}</TableCell>
                  <TableCell data-label={t.oversight.outcome}><Badge variant={row.outcome === 'FAILED' ? 'destructive' : 'secondary'}>{label(t.oversight.outcomes, row.outcome)}</Badge></TableCell>
                  <TableCell data-label={t.jobs.col.created} className="text-muted-foreground">{dateTime(row.createdAt)}</TableCell>
                  <TableCell data-label={t.oversight.fields}>
                    <ExchangeFields row={row} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (page > 0 || data.total > data.size) && <Pagination page={page} size={data.size} total={data.total} onPage={setPage} />}
    </>
  )
}

function ExchangeFields({ row }: { row: ExchangeLog }) {
  const { t, label, dateTime } = useI18n()
  const count = t.oversight.fieldCount(row.fields.length)

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" />} aria-label={`${t.oversight.viewFields} · ${count}`}>
        <Braces aria-hidden="true" className="text-brand" />
        {count}
        <ChevronRight aria-hidden="true" className="text-muted-foreground" />
      </DialogTrigger>
      <DialogContent placement="right" className="gap-6">
        <DialogIconHeading icon={Braces} title={t.oversight.viewFields} description={t.oversight.fieldsDescription} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-muted/30 p-4">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.oversight.ministry}</dt>
            <dd className="mt-1 font-medium wrap-anywhere">{t.oversight.ministryNames[row.ministry as keyof typeof t.oversight.ministryNames] ?? row.ministry}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.oversight.direction}</dt>
            <dd className="mt-1 font-medium">{label(t.oversight.directions, row.direction)}</dd>
          </div>
          <div className="col-span-2 min-w-0">
            <dt className="text-xs text-muted-foreground">{t.oversight.transaction}</dt>
            <dd className="mt-1 font-mono text-xs wrap-anywhere">{row.transactionId ?? '—'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.oversight.outcome}</dt>
            <dd className="mt-1">{label(t.oversight.outcomes, row.outcome)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t.jobs.col.created}</dt>
            <dd className="mt-1"><time dateTime={row.createdAt}>{dateTime(row.createdAt)}</time></dd>
          </div>
        </dl>
        <section aria-label={t.oversight.fields} className="shrink-0 overflow-hidden rounded-xl border">
          <div className="flex items-center justify-between gap-2 border-b bg-muted/50 px-4 py-2.5">
            <span className="font-mono text-xs font-semibold text-brand">JSON</span>
            <Badge variant="secondary">{count}</Badge>
          </div>
          <pre dir="ltr" className="bg-background p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere">
            <code>{JSON.stringify({ fields: row.fields }, null, 2)}</code>
          </pre>
        </section>
        <DialogFooter className="-mx-5 mt-auto -mb-5 rounded-none px-5">
          <DialogClose render={<Button size="lg" variant="outline" />}>{t.common.done}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
