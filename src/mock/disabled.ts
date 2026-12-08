/**
 * Stand-in for ./server.ts in normal builds (next.config.ts aliases `ponleu-mock` here unless
 * NEXT_PUBLIC_MOCK=true), so the fake backend, its demo passwords and seed data never ship.
 */
const off = (): never => {
  throw new Error('Mock API is not part of this build. Start it with `pnpm dev:mock`.')
}
export const handle = off
export const handleBlob = off
export const resetMockData = off
export const MockAccounts = () => null
