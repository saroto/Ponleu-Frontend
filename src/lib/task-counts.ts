import { TASK_STATUSES, type TaskListItem, type TaskStatus } from '@/types/tasks'

export function countTasksByStatus(
  data: { items: TaskListItem[]; total: number } | undefined,
  statuses: readonly TaskStatus[],
): Partial<Record<TaskStatus, number>> {
  if (!data) return {}
  if (statuses.length === 1) return { [statuses[0]]: data.total }
  // A partial page cannot provide an exact breakdown of the matching tasks.
  if (data.items.length !== data.total) return {}

  const counts: Partial<Record<TaskStatus, number>> = {}
  for (const status of statuses.length ? statuses : TASK_STATUSES) counts[status] = 0
  for (const { status } of data.items) counts[status] = (counts[status] ?? 0) + 1
  return counts
}
