'use client'

import { useState, type FormEvent } from 'react'
import { EmptyState, ErrorState, NativeSelect, PageHeader, Pagination } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useExchangeLogs } from '@/hook/oversight'
import { useI18n } from '@/i18n'
import type { ExchangeFilters } from '@/service/oversight.service'
import { EXCHANGE_DIRECTIONS, EXCHANGE_OUTCOMES, MINISTRIES } from '@/types/oversight'

export function ExchangeLogsPage() {
  const { t, dateTime, label } = useI18n()
  const [filters, setFilters] = useState<ExchangeFilters>({ direction: 'OUTBOUND' })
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
      <form onSubmit={submitFilters} className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-direction">{t.oversight.direction}</Label>
          <NativeSelect id="exchange-direction" name="direction" defaultValue="OUTBOUND" className="block w-full">
            <option value="">{t.oversight.allDirections}</option>
            {EXCHANGE_DIRECTIONS.map((direction) => <option key={direction} value={direction}>{t.oversight.directions[direction]}</option>)}
          </NativeSelect>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="exchange-ministry">{t.oversight.ministry}</Label>
          <NativeSelect id="exchange-ministry" name="ministry" className="block w-full">
            <option value="">{t.oversight.allMinistries}</option>
            {MINISTRIES.map((ministry) => <option key={ministry}>{ministry}</option>)}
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
        <div className="rounded-lg border bg-background">
          <Table className="table-stack">
            <TableHeader>
              <TableRow>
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
                  <TableCell data-label={t.oversight.ministry}>{row.ministry}</TableCell>
                  <TableCell data-label={t.oversight.transaction} className="break-all whitespace-normal font-mono text-xs">{row.transactionId ?? '—'}</TableCell>
                  <TableCell data-label={t.oversight.record} className="break-all whitespace-normal font-mono text-xs">{row.recordReference ?? '—'}</TableCell>
                  <TableCell data-label={t.oversight.outcome}><Badge variant={row.outcome === 'FAILED' ? 'destructive' : 'secondary'}>{label(t.oversight.outcomes, row.outcome)}</Badge></TableCell>
                  <TableCell data-label={t.jobs.col.created} className="text-muted-foreground">{dateTime(row.createdAt)}</TableCell>
                  <TableCell data-label={t.oversight.fields} className="min-w-32 break-all whitespace-normal">
                    {row.fields.length ? (
                      <details>
                        <summary className="cursor-pointer text-brand hover:underline">{t.oversight.fieldCount(row.fields.length)}</summary>
                        <ul className="mt-1 space-y-1 font-mono text-xs text-muted-foreground">
                          {[...new Set(row.fields)].map((field) => <li key={field}>{field}</li>)}
                        </ul>
                      </details>
                    ) : '—'}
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
