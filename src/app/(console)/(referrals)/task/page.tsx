import { Guard } from '@/components/Guard'
import { MyTasksPage } from '@/views/officer/MyTasksPage'

export default function Page() {
  return <Guard route="myTasks"><MyTasksPage /></Guard>
}
