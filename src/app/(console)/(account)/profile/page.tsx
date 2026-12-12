import { Guard } from '@/components/Guard'
import { ProfilePage } from '@/views/account/ProfilePage'

export default function Page() {
  return <Guard route="profile"><ProfilePage /></Guard>
}
