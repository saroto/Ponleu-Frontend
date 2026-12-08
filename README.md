# Ponleu frontend

Next.js 16 (App Router, Turbopack) + TypeScript, Tailwind + shadcn/ui (Base UI), TanStack Query.

## Run

```bash
pnpm install
pnpm dev:mock   # no backend needed: in-browser mock API (mock/server.ts)
pnpm dev        # real backend: /api is proxied to http://localhost:8080 (override with API_TARGET)
pnpm build      # type-check + production build (mock code is replaced by a stub)
pnpm start      # serve the production build; set API_TARGET to the Spring backend
pnpm lint
```

Mock mode demo accounts (password `password123`): `superadmin`, `admin`,
`officer.sovann` (Banteay Meanchey), `officer.malis` (Battambang + Siem Reap),
`officer.vichea` (no villages). "Reset mock data" is on the login page.

## Layout

| Path | What |
|---|---|
| `src/app/` | Routes only. `src/app/(app)/layout.tsx` is the signed-in shell; each `page.tsx` wraps its view in `<Guard>` + `<Suspense>`. |
| `src/views/` | One client component per page (Dashboard, Referrals + detail, Users + detail, Sources, Jobs, Audit log, Login). |
| `src/components/` | Shared UI. `src/components/ui/` is shadcn. `Guard.tsx` holds the auth redirect and permission gate. |
| `src/components/StatusChangeDialog.tsx` | Status move dialog, shared by the detail page and the list's per-row status menu. Takes evidence photos when resolving. |
| `src/components/Evidence.tsx` | Evidence gallery, upload dialog and photo picker (`src/lib/images.ts` downscales before upload). |
| `src/components/ReferralActions.tsx` | Status / assign / comment panel on the referral detail page. |
| `src/lib/types.ts` | DTOs/enums mirrored from the Java records. Update when the backend changes. |
| `src/lib/api.ts` | Fetch client: unwraps `{status, code, message, data, errors}`, refreshes once on 401, throws `ApiError` with the backend `ErrorCode`. |
| `src/lib/auth.tsx` | Session + `can(permission)`. Access token in memory, refresh token in sessionStorage. |
| `src/lib/queries.ts` | One TanStack Query hook per endpoint. |
| `src/lib/navigation.ts` | `useSearchParamsState()` (URL filters as state) and `safeRedirect()` for `?from=`. |
| `src/lib/workflow.ts` | Referral state machine, resolution reasons, required-remarks and evidence rules. |
| `src/mock/` | Fake backend, imported only as `ponleu-mock`. `dataset.json` is generated from the backend's `db/dataset/R__seed_dataset_tables.sql`. |

## How it uses Next.js

- **Client-rendered data.** Every API call carries the user's Bearer token from the browser, so pages are Client Components
  (`'use client'` in `src/views/`). The server prerenders the static shell (sidebar, skeletons); data loads in the browser.
- **Auth is client-side.** `AuthRedirect` in the `(app)` layout sends signed-out users to `/login?from=…`, and
  `<Guard permission>` in each page hides content until the session is known. The backend still enforces every permission.
- **Cache Components is on** (`next.config.ts`). Anything reading `useSearchParams` / `useParams` / `usePathname` must sit
  under a `<Suspense>`, and layouts must always render `{children}`, or `next dev` reports instant-navigation errors.
- **Backend proxy.** `rewrites()` forwards `/api/*` to `API_TARGET` (default `http://localhost:8080`), so the browser
  talks to one origin and Spring needs no CORS config. `API_TARGET` is read when the server starts.
- **Mock mode.** `NEXT_PUBLIC_MOCK=true` (set by `pnpm dev:mock`) makes `src/lib/api.ts` call the in-browser mock, and
  `turbopack.resolveAlias` points `ponleu-mock` at `src/mock/index.ts`. Without it, `ponleu-mock` is `src/mock/disabled.ts`,
  so production bundles contain no mock code, demo passwords or seed data.

## Built ahead of the backend

The referral workflow (approve / assess / resolve / reject, assign, comment, evidence photos), the dashboard stats
and the audit log page are built and work in `dev:mock`, but **ponleu-backend has no endpoints for them yet**.
The spec for the backend is in [`docs/backend-contract.md`](docs/backend-contract.md).

Against the real backend, the frontend degrades on its own: nobody has the new permissions
(`REFERRAL_UPDATE`, `REFERRAL_ASSIGN`, `AUDIT_VIEW`), so the Actions panel, status menus and the Audit log page stay hidden,
and the dashboard falls back to per-status counts.

Still missing on both sides: endpoints for quarantined events, exchange logs and notifications.
