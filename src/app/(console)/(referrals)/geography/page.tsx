import { Guard } from '@/components/Guard'
import { GeographyPage } from '@/views/geography/GeographyPage'

export default function Page() {
  return (
    <Guard route="geography">
      <GeographyPage />
    </Guard>
  )
}
