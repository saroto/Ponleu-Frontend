import { UserRoundPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ErrorState, NativeSelect } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogIconHeading } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useCommuneCoverage } from '@/hook/officer'
import { useAssignTask } from '@/hook/task'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/api'
import type { TaskDetail } from '@/types/tasks'
import { CommunePicker, type LocationValue } from './CommunePicker'

export function TaskAssignmentDialog({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { t } = useI18n()
  const reassigning = !!task.assignedOfficer
  const [location, setLocation] = useState<LocationValue>(() => ({
    provinceCode: task.location?.province?.code,
    districtCode: task.location?.district?.code,
    communeCode: task.location?.commune?.code,
  }))
  const [officerId, setOfficerId] = useState('')
  const coverage = useCommuneCoverage(location.communeCode ? location.provinceCode : undefined, location.districtCode)
  const officers = coverage.data?.find(({ commune }) => commune.code === location.communeCode)?.officers.filter((officer) => officer.active !== false) ?? []
  const selected = officers.find((officer) => String(officer.id) === officerId)
  const assign = useAssignTask(String(task.id))
  const pending = assign.isPending
  const error = assign.error instanceof ApiError && assign.error.code === 'NOT_AN_OFFICER'
    ? new Error(t.user.unsuspendFirst) : assign.error

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!location.communeCode || !selected || pending || coverage.isError) return
    assign.mutate({ communeCode: location.communeCode, officerId: selected.id }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose() }}>
      <DialogContent placement={reassigning ? 'right' : 'center'} className={reassigning ? 'gap-6' : 'gap-5 sm:max-w-lg'}>
        <DialogIconHeading icon={UserRoundPlus}
          title={reassigning ? t.tasks.reassign : t.tasks.assignTitle(task.taskNumber)}
          description={reassigning ? (
            <>
              <span className="block font-mono font-medium text-foreground">{task.taskNumber}</span>
              <span className="mt-1 block">{t.tasks.assignDescription}</span>
            </>
          ) : t.tasks.assignDescription} />
        <form onSubmit={submit} className={reassigning ? 'flex flex-1 flex-col gap-4' : 'space-y-4'}>
          <fieldset disabled={pending} className="space-y-4">
            <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
              <p className="font-semibold">{t.tasks.location}</p>
              <CommunePicker includeCommune value={location} onChange={(value) => {
                setLocation(value)
                setOfficerId('')
                assign.reset()
              }} />
            </div>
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
          {error && <ErrorState error={error} />}
          <DialogFooter className={reassigning ? '-mx-5 mt-auto -mb-5 rounded-none px-5' : undefined}>
            <Button size="lg" type="button" variant="outline" disabled={pending} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="lg" type="submit" disabled={!selected || pending || coverage.isError}>
              {pending ? t.common.saving : reassigning ? t.tasks.reassign : t.tasks.assign}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
