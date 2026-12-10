import { useState, type FormEvent } from 'react'
import { ErrorState, NativeSelect } from '@/components/common'
import type { LocationValue } from '@/components/LocationPicker'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useCommuneCoverage } from '@/hook/officer'
import { useAssignTask } from '@/hook/task'
import { useI18n } from '@/i18n'
import type { TaskDetail } from '@/types/tasks'
import { CommunePicker } from './CommunePicker'

export function TaskAssignmentDialog({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { t } = useI18n()
  const [location, setLocation] = useState<LocationValue>(() => ({
    provinceCode: task.location?.province?.code,
    districtCode: task.location?.district?.code,
    communeCode: task.location?.commune?.code,
  }))
  const [officerId, setOfficerId] = useState('')
  const coverage = useCommuneCoverage(location.communeCode ? location.provinceCode : undefined, location.districtCode)
  const officers = coverage.data?.find(({ commune }) => commune.code === location.communeCode)?.officers ?? []
  const selected = officers.find((officer) => String(officer.id) === officerId)
  const assign = useAssignTask(String(task.id))
  const pending = assign.isPending

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!location.communeCode || !selected || pending || coverage.isError) return
    assign.mutate({ communeCode: location.communeCode, officerId: selected.id }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.tasks.assignTitle(task.taskNumber)}</DialogTitle>
          <DialogDescription>{t.tasks.assignDescription}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={pending} className="space-y-4">
            <CommunePicker includeCommune value={location} onChange={(value) => {
              setLocation(value)
              setOfficerId('')
              assign.reset()
            }} />
            <div className="space-y-1.5">
              <Label htmlFor="task-officer">{t.tasks.officer}</Label>
              <NativeSelect id="task-officer" className="w-full" value={officerId} required
                disabled={!officers.length || coverage.isError}
                onChange={(event) => {
                  setOfficerId(event.target.value)
                  assign.reset()
                }}>
                <option value="">{coverage.isLoading ? t.geography.loading : t.tasks.selectOfficer}</option>
                {officers.map((officer) => (
                  <option key={officer.id} value={officer.id}>{officer.fullName} · {t.users.taskCount(officer.openTasks)}</option>
                ))}
              </NativeSelect>
              {coverage.isSuccess && !officers.length && <p className="text-sm text-muted-foreground">{t.users.noOfficers}</p>}
            </div>
          </fieldset>
          {coverage.error && <ErrorState error={coverage.error} />}
          {assign.error && <ErrorState error={assign.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" disabled={!selected || pending || coverage.isError}>{pending ? t.common.saving : t.tasks.assign}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
