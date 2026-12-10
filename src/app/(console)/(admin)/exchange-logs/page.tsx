import { Guard } from '@/components/Guard'
import { ExchangeLogsPage } from '@/views/admin/ExchangeLogsPage'

export default function Page() {
  return <Guard route="exchangeLogs"><ExchangeLogsPage /></Guard>
}
