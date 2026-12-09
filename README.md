# Ponleu frontend

Next.js 16 (App Router, Turbopack) + TypeScript, Tailwind + shadcn/ui (Base UI), TanStack Query.

## Run

```bash
pnpm install
pnpm dev:mock   # no backend needed: in-browser mock API (mock/server.ts)
pnpm dev        # real backend: /api/v1 is proxied to http://localhost:8080/api/v1 by default
pnpm build      # type-check + production build (mock code is replaced by a stub)
pnpm start      # serve the production build
pnpm lint
```

Mock mode demo accounts (password `password123`): `superadmin`, `admin`,
`officer.sovann` (Banteay Meanchey), `officer.malis` (Battambang + Siem Reap),
`officer.vichea` (no villages). "Reset mock data" is on the login page.

## Layout

How the app is put together (request flow, auth, RBAC, data layer, how to add a page): **[docs/architecture.md](docs/architecture.md)**.

| Path | What |
|---|---|
| `src/app/(auth)/` | Public routes: `/login`. |
| `src/app/(console)/` | Signed-in routes. `layout.tsx` is the sidebar shell + redirect to login. |
| `src/app/(console)/(referrals)/` | `REFERRAL_VIEW`: dashboard, referral list and detail (officers and admins). |
| `src/app/(console)/(admin)/` | Back office, one permission each: users, sources, jobs, audit. |
| `src/lib/access.ts` | **RBAC map**: route → permission. Drives `<Guard route>`, the sidebar and links (`paths`, `canVisit`). |
| `src/views/{auth,referrals,admin}/` | One client component per page, grouped like the routes. |
| `src/components/referrals/` | Status dialog, actions panel, evidence gallery/upload. |
| `src/components/` | Shell (AppShell, Guard, Providers, Preferences) and shared UI. `ui/` is shadcn. |
| `src/lib/types.ts` | DTOs/enums mirrored from the Java records. Update when the backend changes. |
| `src/lib/api.ts` | Fetch client: unwraps `{status, code, message, data, errors}`, refreshes once on 401, throws `ApiError`. |
| `src/lib/auth.tsx` | Session + `can(permission)`. Access token in memory, refresh token in sessionStorage. |
| `src/lib/queries.ts` | One TanStack Query hook per endpoint. |
| `src/lib/workflow.ts` | Referral state machine, resolution reasons, required-remarks and evidence rules. |
| `src/i18n/` | English/Khmer dictionaries and `useI18n()` (dates, places, enum labels). |
| `src/mock/` | Fake backend, imported only as `ponleu-mock`. `dataset.json` is generated from the backend's `db/dataset/R__seed_dataset_tables.sql`. |

## How it uses Next.js

- **Client-rendered data.** Every API call carries the user's Bearer token from the browser, so pages are Client Components
  (`'use client'` in `src/views/`). The server prerenders the static shell (sidebar, skeletons); data loads in the browser.
- **Auth is client-side.** `AuthRedirect` in the `(console)` layout sends signed-out users to `/login?from=…`, and
  `<Guard route>` in each page (permission from `src/lib/access.ts`) hides content until the session is known. The backend still enforces every permission.
- **Cache Components is on** (`next.config.ts`). Anything reading `useSearchParams` / `useParams` / `usePathname` must sit
  under a `<Suspense>`, and layouts must always render `{children}`, or `next dev` reports instant-navigation errors.
- **Backend proxy.** Set `API_URL` in `.env.local` or the environment before `pnpm dev` or `pnpm build`, for example `API_URL=https://api.example.com/api/v1`.
  Requests to `/api/v1/*` use that backend base URL. If `API_URL` is unset, the proxy uses `API_TARGET` as the backend origin and appends `/api/v1`.
  The default origin is `http://localhost:8080`.
- **Mock mode.** `NEXT_PUBLIC_MOCK=true` (set by `pnpm dev:mock`) makes `src/lib/api.ts` call the in-browser mock, and
  `turbopack.resolveAlias` points `ponleu-mock` at `src/mock/index.ts`. Without it, `ponleu-mock` is `src/mock/disabled.ts`,
  so production bundles contain no mock code, demo passwords or seed data.

## Languages and themes

The UI is in English and Khmer; the language and theme menus are in the top navbar next to the user menu (and top-right on the login page). Both choices are kept in the browser's localStorage.

- **Text** lives in `src/i18n/en.tsx` (source of truth) and `src/i18n/km.tsx`. `km` is typed against `en`, so a key missing from Khmer fails `pnpm build`. Components read it with `const { t } = useI18n()`; code outside React (toasts, errors) uses `i18n().t`.
- **Enums** (statuses, roles, reasons, ...) have label maps in the dictionaries: `label(t.status, value)`. Values the maps don't know yet fall back to `humanize()`.
- **API errors** are translated by `ApiEnvelope.code` (`errors` in the dictionaries); unknown codes show the server's message.
- **Dates** use `dateTime()` / `date()` from `useI18n()`, in Phnom Penh time. Khmer dates use our own month names, so they look the same in browsers without Khmer locale data.
- **Places** use `area()`: Khmer name first in Khmer, English first in English.
- **Not translated**: text that comes from the backend as data (referral reasons, recommended actions, history remarks, validation messages for individual fields) and the mock-mode demo panel.

The Khmer wording is a first draft: have a native speaker from the ministry review `km.tsx` before release.

Dark mode uses `next-themes` (`class="dark"` on `<html>`) and the `.dark` variables in `src/app/globals.css`. The default follows the system setting.

## Built ahead of the backend

The referral workflow (approve / assess / resolve / reject, assign, comment, evidence photos), the dashboard stats
and the audit log page are built and work in `dev:mock`, but **ponleu-backend has no endpoints for them yet**.
The spec for the backend is in [`docs/backend-contract.md`](docs/backend-contract.md).

Against the real backend, the frontend degrades on its own: nobody has the new permissions
(`REFERRAL_UPDATE`, `REFERRAL_ASSIGN`, `AUDIT_VIEW`), so the Actions panel, status menus and the Audit log page stay hidden,
and the dashboard falls back to per-status counts.

Still missing on both sides: endpoints for quarantined events, exchange logs and notifications.
