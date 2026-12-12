import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { i18n } from '@/i18n'
import { ApiError, errorMessage } from '@/lib/api'
import { oversightService, type ExchangeFilters, type JobFilters, type SubmissionFilters } from '@/service/oversight.service'

export function useOversightDashboard() {
  return useQuery({ queryKey: ['oversight-dashboard'], queryFn: oversightService.dashboard })
}

export function useMyStats() {
  return useQuery({ queryKey: ['my-stats'], queryFn: oversightService.myStats })
}

export function useFailedSubmissions(filters: SubmissionFilters, page: number) {
  return useQuery({ queryKey: ['submissions', filters, page], queryFn: () => oversightService.submissions(filters, page) })
}

export function useExchangeLogs(filters: ExchangeFilters, page: number) {
  return useQuery({ queryKey: ['exchange-logs', filters, page], queryFn: () => oversightService.exchangeLogs(filters, page) })
}

export function useJobs(filters: JobFilters, page: number) {
  return useQuery({ queryKey: ['jobs', filters, page], queryFn: () => oversightService.jobs(filters, page), refetchInterval: 5_000 })
}

export function useResendSubmission() {
  const client = useQueryClient()
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ['submissions'] }),
    client.invalidateQueries({ queryKey: ['exchange-logs'] }),
    client.invalidateQueries({ queryKey: ['oversight-dashboard'] }),
    client.invalidateQueries({ queryKey: ['jobs'] }),
  ])
  return useMutation({
    mutationFn: oversightService.resend,
    onSuccess: async () => {
      toast.success(i18n().t.oversight.resent)
      await refresh()
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) await refresh()
    },
  })
}

export function useRetryJob() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: oversightService.retryJob,
    onSuccess: async (_, id) => {
      toast.success(i18n().t.toast.jobRequeued(id))
      await client.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: async (error) => {
      toast.error(errorMessage(error))
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        await client.invalidateQueries({ queryKey: ['jobs'] })
      }
    },
  })
}
