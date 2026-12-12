import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hook/auth'
import { useI18n } from '@/i18n'
import { paths } from '@/lib/access'
import { humanize } from '@/lib/format'
import type { TaskDetail } from '@/types/tasks'

export function TaskIntake({ task }: { task: TaskDetail }) {
  const { t, date, dateTime } = useI18n()
  const { can } = useAuth()
  const { shockEvent, idpoor, nssf } = task
  const intake = t.tasks.intake
  const idpoorDate = idpoor?.standing === 'REGISTERED' && idpoor.validUntil
    ? intake.validUntil(date(idpoor.validUntil))
    : idpoor?.standing === 'NOT_REGISTERED' && idpoor.lastAssessedOn
      ? intake.assessedOn(date(idpoor.lastAssessedOn)) : null

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {shockEvent && (
        <Card className="sm:col-span-2">
          <CardHeader><CardTitle><h2>{intake.reportedJobLoss(date(shockEvent.occurredOn))}</h2></CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="font-mono wrap-anywhere">{shockEvent.eventId}</span>
            <span>{intake.receivedAt(dateTime(shockEvent.receivedAt))}</span>
            {can('EXCHANGE_LOG_VIEW') && (
              <Link href={`${paths.exchangeLogs()}?ministry=MOSVY`} className="font-medium text-brand underline-offset-4 hover:underline">
                {t.nav.exchangeLogs}
              </Link>
            )}
          </CardContent>
        </Card>
      )}
      {idpoor && (
        <Card>
          <CardHeader><CardTitle><h2>IDPoor</h2></CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={idpoor.standing === 'REGISTERED' ? 'default' : 'secondary'} className="whitespace-normal">
              {intake.idpoor[idpoor.standing]}
            </Badge>
            {idpoorDate && <span className="text-muted-foreground">{idpoorDate}</span>}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle><h2>NSSF</h2></CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {nssf ? (
            <>
              <Badge variant="secondary">{nssf.status ? intake.nssf[nssf.status] : t.tasks.notProvided}</Badge>
              <ul className="space-y-1 text-muted-foreground">
                {nssf.assessedOn && <li>{intake.assessedOn(date(nssf.assessedOn))}</li>}
                {nssf.validUntil && <li>{intake.validUntil(date(nssf.validUntil))}</li>}
                {nssf.basis && <li>{nssf.basis === 'MEMBER_COVERAGE' ? intake.memberCoverage : humanize(nssf.basis)}</li>}
                {nssf.reference && <li className="font-mono wrap-anywhere">{nssf.reference}</li>}
              </ul>
            </>
          ) : <p className="text-muted-foreground">{intake.noNssf}</p>}
        </CardContent>
      </Card>
    </div>
  )
}
