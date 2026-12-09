'use client'

import { MOCK_PASSWORD, resetMockData } from './server'

const DEMO_ACCOUNTS = [
  ['superadmin', 'Super admin'],
  ['admin', 'Admin'],
  ['officer.sovann', 'Officer · Banteay Meanchey'],
  ['officer.malis', 'Officer · Battambang + Siem Reap'],
  ['officer.vichea', 'Officer · no villages'],
] as const

/** Login-page helper for mock mode: one-click demo accounts and a data reset. */
export function MockAccounts({ onPick }: { onPick: (username: string, password: string) => void }) {
  return (
    <div className="mt-6 rounded-md border border-dashed p-3 text-xs">
      <div className="mb-2 font-medium">Mock API mode: demo accounts (password: {MOCK_PASSWORD})</div>
      <div className="flex flex-col gap-1">
        {DEMO_ACCOUNTS.map(([username, label]) => (
          <button
            key={username}
            type="button"
            className="flex justify-between rounded px-2 py-1 text-left hover:bg-muted"
            onClick={() => onPick(username, MOCK_PASSWORD)}
          >
            <span className="font-mono">{username}</span>
            <span className="text-muted-foreground">{label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="mt-2 text-muted-foreground underline underline-offset-2 hover:text-foreground"
        onClick={() => {
          resetMockData()
          window.location.reload()
        }}
      >
        Reset mock data
      </button>
    </div>
  )
}
