export interface OversightDashboard {
  returneesReceived: number
  householdsReceived: number
  returneesWithoutTicket: number
  ticketsByStatus: Record<string, number>
  waitingForAdmin: Record<string, number>
  visitsCompleted: number
  averageDaysFromReturnToVisit: number | null
  sentToMinistries: number
  failedToSend: number
}

export const MINISTRIES = ['MLVT', 'IDPOOR'] as const
export const EXCHANGE_DIRECTIONS = ['INBOUND', 'OUTBOUND'] as const
export const EXCHANGE_OUTCOMES = ['ACCEPTED', 'DUPLICATE', 'REJECTED', 'SENT', 'FAILED'] as const

export interface Submission {
  id: number
  ministry: (typeof MINISTRIES)[number]
  transactionId: string
  status: 'PENDING' | 'SENT' | 'FAILED'
  response: string | null
  lastError: string | null
  sentAt: string | null
}

export interface ExchangeLog {
  direction: (typeof EXCHANGE_DIRECTIONS)[number]
  ministry: string
  transactionId: string | null
  recordReference: string | null
  fields: string[]
  outcome: (typeof EXCHANGE_OUTCOMES)[number]
  createdAt: string
}
