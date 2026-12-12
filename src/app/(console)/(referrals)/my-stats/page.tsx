import { Guard } from '@/components/Guard'
import { MyStatsPage } from '@/views/officer/MyStatsPage'

export default function Page() {
  return <Guard route="myStats"><MyStatsPage /></Guard>
}
