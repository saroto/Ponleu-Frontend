import { Guard } from '@/components/Guard'
import { SubmissionsPage } from '@/views/admin/SubmissionsPage'

export default function Page() {
  return <Guard route="submissions"><SubmissionsPage /></Guard>
}
