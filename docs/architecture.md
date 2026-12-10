# Ponleu frontend: how it is built

Ponleu (ពន្លឺ) is the web console of the referral engine. The Spring backend pulls returnee and household data from
government sources (MLVT, IDPoor via CamDX), applies rules, and opens **referrals**: households that need an
assessment or follow-up. Field **officers** work the referrals in the villages assigned to them; **admins** manage
users, data sources, background jobs and the audit trail.

This document explains how the frontend is put together, how access control (RBAC) works, and how to extend it.
The setup commands are in the [README](../README.md). The endpoints the UI expects but the backend doesn't have yet
are in [backend-contract.md](backend-contract.md).

---

## 1. Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router, Turbopack), React 19, TypeScript | File-based routing, route groups for access sections, production build and server in one tool. |
| Data fetching | **TanStack Query 5** | Caching, background refresh and invalidation after writes. Every call needs the user's token, so data is fetched in the browser. |
| UI | **Tailwind CSS 4** + **shadcn/ui** on **Base UI** | Accessible primitives (dialogs, menus) that we own as source in `src/components/ui/`. |
| Feedback | **sonner** toasts | Success and error after every write. |
| Theming | **next-themes** | Light, dark or system theme; `class="dark"` on `<html>`. |
| Languages | Own typed dictionaries (`src/i18n/`) | English and Khmer. A key missing in Khmer is a build error. |
| Fonts | `@fontsource` Geist + Noto Sans Khmer | Self-hosted: no Google Fonts call from government networks. |
| Package manager | **pnpm** | `pnpm-lock.yaml` is the lockfile. |

There is no client state library: server data lives in TanStack Query, and UI state is in components or the URL.

---

## 2. Folder structure

The original logo artwork is kept in `assets/brand/ponleu-logo-source.png`, outside `src/` and `public/` so it isn't served. Its Khmer wordmark is misspelled (it should read ពន្លឺ), so the app uses only the emblem.

```
src/
├── app/                              Routes only: thin files that pick a view and its access rule
│   ├── layout.tsx                    <html>, fonts, ThemeProvider, Providers
│   ├── page.tsx                      "/" → redirect to HOME_PATH (/dashboard)
│   ├── not-found.tsx
│   ├── globals.css                   Tailwind, theme variables (light + .dark), Khmer typography
│   ├── (auth)/                       PUBLIC
│   │   └── login/page.tsx
│   └── (console)/                    SIGNED IN: layout = AuthRedirect + AppShell (sidebar)
│       ├── layout.tsx
│       ├── (referrals)/              REFERRAL_VIEW: officers and admins
│       │   ├── dashboard/page.tsx
│       │   └── referrals/
│       │       ├── page.tsx
│       │       └── [id]/page.tsx
│       └── (admin)/                  BACK OFFICE: one permission per console
│           ├── users/                USER_VIEW
│           │   ├── page.tsx
│           │   └── [id]/page.tsx
│           ├── sources/page.tsx      SOURCE_VIEW
│           ├── jobs/page.tsx         JOB_VIEW
│           └── audit/page.tsx        AUDIT_VIEW
│
├── views/                            One client component per page, grouped like the routes
│   ├── auth/LoginPage.tsx
│   ├── referrals/                    DashboardPage, ReferralsPage, ReferralDetailPage
│   └── admin/                        UsersPage, UserDetailPage, SourcesPage, JobsPage, AuditLogPage
│
├── components/
│   ├── ui/                           shadcn primitives (button, dialog, dropdown-menu, table, ...)
│   ├── referrals/                    Referral workflow: StatusChangeDialog, ReferralActions, Evidence
│   ├── AppShell.tsx                  Top navbar (brand, theme, language, user) + sidebar nav from the access map
│   ├── Guard.tsx                     AuthRedirect (signed out → /login) and Guard (permission gate)
│   ├── Providers.tsx                 QueryClient, AuthProvider, Toaster, <html lang> sync
│   ├── Preferences.tsx, UserMenu.tsx Theme/language menus; signed-in user + Log out
│   ├── common.tsx                    PageHeader, badges, EmptyState, Pagination, BiName, DocumentTitle
│   └── ConfirmDialog, ErrorBoundary, LocationPicker, NotFoundView, theme-provider
│
├── lib/
│   ├── access.ts                     RBAC: route → permission map, typed paths, canVisit()
│   ├── auth.tsx                      Session (me, can(), login, logout)
│   ├── api.ts                        Fetch client: envelope, token refresh, ApiError, errorMessage()
│   ├── queries.ts                    One TanStack Query hook per endpoint
│   ├── types.ts                      DTOs and enums mirrored from the Java records
│   ├── workflow.ts                   Referral state machine and evidence rules
│   ├── roles.ts                      Which roles a role may manage (mirrors Role.canManage)
│   ├── navigation.ts                 URL search params as state, safeRedirect()
│   ├── format.ts, images.ts, utils.ts
│
├── i18n/                             en.tsx (source of truth), km.tsx, index.tsx (useI18n, formatters)
├── assets/brand/ponleu-mark.png      Emblem for the navbar and login (<BrandMark>); icon.png / apple-icon.png in app/ are the favicons
└── mock/                             In-browser fake backend (dev only, never in production bundles)
```

**Rules of thumb**

- `src/app/` holds routing and access only. A `page.tsx` is about ten lines: `<Guard route>`, `<Suspense>`, and the view.
- `src/views/` holds whole pages; `src/components/` holds pieces used by more than one page or that are large
  enough to stand alone.
- Folders are grouped by **who may use them** (referrals vs admin). Feature code that both sections use goes in
  `components/` or `lib/`.

---

## 3. What happens when a page loads

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js server
    participant S as Spring API
    B->>N: GET /referrals
    N-->>B: Prerendered shell (sidebar frame, skeleton). No user data.
    Note over B: React hydrates. Language and theme come from localStorage.
    B->>N: POST /api/v1/auth/refresh (HttpOnly refresh cookie)
    N->>S: POST /api/v1/auth/refresh (refresh token in backend request body)
    S-->>N: new tokens
    N-->>B: updated HttpOnly cookies
    B->>N: GET /api/v1/auth/me
    N->>S: GET /api/v1/auth/me (Bearer token)
    Note over B: AuthProvider has `me`. Guard checks ROUTES.referrals.permission.
    B->>N: GET /api/v1/referrals?... and /referrals/stats
    N->>S: forwarded requests (Bearer token)
    S-->>N: data scoped to the user's villages
    N-->>B: scoped data
    Note over B: TanStack Query caches it; the view renders.
```

1. **Server render.** Next.js prerenders every route as a static shell (`○ Static` in the build output). The server
   never sees a user or token, so the shell is the same for everyone and cacheable.
2. **Hydration.** Client components take over. The language and theme are read from localStorage, so the server
   always renders English and the default theme and the client switches right after hydration. `<html>` has
   `suppressHydrationWarning` for this reason.
3. **Session restore.** `AuthProvider` (`lib/auth.tsx`) swaps the refresh token for an access token, then loads
   `/auth/me`. Until then, `Guard` shows a skeleton.
4. **Access check.** A signed-out visitor goes to `/login?from=/referrals` (`AuthRedirect`). A signed-in user
   without the page's permission sees "You don't have access to this page".
5. **Data.** Views call hooks from `lib/queries.ts`. The backend applies the user's scope (an officer's villages,
   masking for admins). The UI never filters for security.

---

## 4. Authentication

| Item | Where it lives | Why |
|---|---|---|
| Access token (short-lived JWT) | HttpOnly `access_token` cookie | The API route reads it to authorize backend requests. |
| Refresh token | HttpOnly `refresh_token` cookie | The auth endpoints read it to rotate or revoke the session. |
| Profile + permissions | `AuthProvider` state (`me`) | From `GET /auth/me` after login or refresh. |

- The API route adds `Authorization: Bearer …` to backend calls. On a **401**, `api.ts` refreshes once and retries. If that fails
  too, the session is cleared and the user lands on `/login`.
- Mock mode keeps its access token in memory and its refresh token in `sessionStorage`.
- `/login?from=` only accepts same-origin paths (`safeRedirect`), so the link can't send users to another site.
- Logout calls the backend (which revokes the refresh token), clears the tokens and empties the query cache, so the
  next user on a shared computer sees nothing that was cached.

---

## 5. RBAC: roles, permissions and routes

### 5.1 The model

The backend owns the rules (`Role.java`, `Permission.java`). A **role** is a named set of **permissions**, and
`/auth/me` returns the permissions. The frontend checks **only permissions**, never role names. As a result, a new
role, or a permission added to an existing role, works without frontend changes.

| Permission | Officer | Admin | Super admin | What it unlocks in the UI |
|---|:-:|:-:|:-:|---|
| `REFERRAL_VIEW` | ✓ | ✓ | ✓ | Dashboard, referral list and detail |
| `REFERRAL_VIEW_ALL` | | ✓ | ✓ | All locations (province/district/commune picker) instead of "my communes" |
| `PERSON_DATA_VIEW` | ✓ | | | Unmasked names and IDs. Admins see masked data by design. |
| `REFERRAL_UPDATE` ¹ | ✓ | ✓ | ✓ | Status moves, comments, evidence photos |
| `REFERRAL_ASSIGN` ¹ | | ✓ | ✓ | Reassigning officers; removing anyone's evidence photo |
| `USER_VIEW` | | ✓ | ✓ | Users page |
| `USER_MANAGE` | | ✓ | ✓ | Create, activate and deactivate users (admins: officers only; super admin: admins and officers) |
| `VILLAGE_ASSIGN` | | ✓ | ✓ | Assigning villages to officers |
| `SOURCE_VIEW` / `SOURCE_SYNC` | | ✓ | ✓ | Data sources page / "Sync now" |
| `JOB_VIEW` / `JOB_RETRY` | | ✓ | ✓ | Jobs page / "Retry" |
| `AUDIT_VIEW` ¹ | | ✓ | ✓ | Audit log page |

¹ Proposed in [backend-contract.md](backend-contract.md). Until the backend grants them, the matching UI stays
hidden. The mock server already grants them.

The table matches the mock server (`src/mock/server.ts`, `permissionsOf`), which mirrors `Role.java`. If the backend
changes, the UI follows `/auth/me` automatically; update this table and the mock.

### 5.2 Three layers of checks

| Layer | Where | Example |
|---|---|---|
| **Page access** | `src/lib/access.ts` → `<Guard route="…">` in each `page.tsx` and the sidebar filter | `/users` needs `USER_VIEW` |
| **Actions in a page** | `can('…')` from `useAuth()` in views and components | "New user" needs `USER_MANAGE`; status menu needs `REFERRAL_UPDATE` |
| **Data scope** | Backend only | An officer's list contains only their villages; admins get masked person data; out-of-scope filters return 403 `LOCATION_OUT_OF_SCOPE` |

The first two layers are **UX, not security**. They stop users from seeing buttons that would fail. The backend
checks the same permission on every endpoint, and that is the actual enforcement. A user who edits the JavaScript
gains nothing but 403 responses.

### 5.3 The access map (`src/lib/access.ts`)

```ts
export const ROUTES = {
  dashboard: { path: '/dashboard', permission: 'REFERRAL_VIEW', section: 'referrals' },
  referrals: { path: '/referrals', permission: 'REFERRAL_VIEW', section: 'referrals' },
  users:     { path: '/users',     permission: 'USER_VIEW',     section: 'admin' },
  sources:   { path: '/sources',   permission: 'SOURCE_VIEW',   section: 'admin' },
  jobs:      { path: '/jobs',      permission: 'JOB_VIEW',      section: 'admin' },
  audit:     { path: '/audit',     permission: 'AUDIT_VIEW',    section: 'admin' },
}
```

It is the single source for:

- **Page guards**: `<Guard route="users">` covers `/users` and `/users/[id]`.
- **The sidebar**: `AppShell` lists the routes the user can open and adds an "Administration" heading over the
  admin section.
- **Links**: `paths.user(id)`, `paths.referral(id)` and so on, plus `canVisit(can, path)`. For example, the audit
  log only links a referral if the viewer can open referrals.

### 5.4 Why the folders look like this

- **Route groups `(console)`, `(referrals)`, `(admin)`** sort pages by who may open them, without changing URLs.
  The groups follow permissions, not roles: admins and super admins share every page, and the only role
  difference (who may manage whom) is an action inside the Users page. An `/admin/...` URL prefix would suggest a
  role boundary that doesn't exist.
- **The guard is in each `page.tsx`, not in the group layouts.** With Cache Components on, Next.js prerenders and
  validates every layout and requires it to render `{children}`. A layout that hides its children until the
  browser knows the session breaks instant navigation (an earlier version did this). So the `(console)` layout
  only renders the shell and the signed-out redirect, and each page gates itself.
- **Page guards.** The console shell redirects signed-out users after restoring the session. The API route handles
  cookies, and the backend enforces permissions and data scope.

### 5.5 Adding a protected page

1. Add the route to `ROUTES` in `src/lib/access.ts` (path, permission, section) and a link builder to `paths`.
2. Create the view in `src/views/<section>/MyPage.tsx` (`'use client'`).
3. Create `src/app/(console)/(<section>)/<path>/page.tsx`:
   ```tsx
   export default function Page() {
     return (
       <Guard route="myRoute">
         <Suspense fallback={<Skeleton className="h-96" />}>
           <MyPage />
         </Suspense>
       </Guard>
     )
   }
   ```
4. Add an icon in `AppShell`'s `ICONS` and the nav label in `src/i18n/en.tsx` and `km.tsx` (`nav.myRoute`).
   TypeScript reports each place you miss.

### 5.6 Adding a permission

Add it to `Permission` in `src/types/auth.ts`, to the mock's `ALL_PERMISSIONS` and `permissionsOf`, and to the
`permission` labels in both dictionaries (shown on the user detail page). Then use it with `can('NEW_PERMISSION')`
or put it in `ROUTES`.

---

## 6. Data layer

**`src/lib/api.ts`**

- The backend wraps every response as `{ status, code, message, data, errors }`. `api.get/post/put/patch/delete`
  return `data`, or throw `ApiError(status, code, message, fieldErrors)`.
- `api.upload` sends `multipart/form-data` (evidence photos), and `api.blob` fetches files that need the token.
  An `<img src>` can't send a Bearer header, so photos are fetched as blobs and shown through object URLs.
- `errorMessage(err)` turns an error into text in the active language, looked up by the backend's error `code`
  (`errors` in `src/i18n/*.tsx`). Codes the dictionary doesn't know yet show the server's message.

**`src/lib/queries.ts`**: one hook per endpoint.

| Kind | Cache behaviour |
|---|---|
| Geography (provinces → villages) | Cached forever (reference data) |
| Referral list, stats, audit log | `keepPreviousData`: the old page stays visible while the next loads |
| Sources / jobs | Poll every 10 s / 5 s |
| Evidence photos | Never refetched (files don't change); dropped after 10 minutes unused |

Writes go through two helpers:

- `useReferralMutation`: the backend returns the updated referral. The hook stores it in the cache, refreshes
  lists, stats and the audit log, and shows a toast. On error it refetches, because a partly failed write (for
  example 2 of 3 photos uploaded) may still have changed something.
- `useUserMutation`: shows a toast and refreshes users and village assignments.

**State in the URL.** List filters and the page number live in the query string (`useSearchParamsState`), so Back
undoes a filter and links can be shared.

---

## 7. Referral workflow and evidence

`src/lib/workflow.ts` is the state machine. The mock server enforces it, and it is proposed for the backend.

```
PENDING_REVIEW → APPROVED → IN_ASSESSMENT → RESOLVED
      │             │  ╲          │  ▲  ╲
      │             │   ╲         ▼  │   → FOLLOW_UP_REQUIRED → IN_ASSESSMENT | RESOLVED
      │             │    → VERIFICATION_REQUIRED → IN_ASSESSMENT | RESOLVED | REJECTED
      └─────────────┴──→ REJECTED
```

- RESOLVED and REJECTED are final. Closing needs a reason. Rejecting and the "needs …" moves need remarks.
- **Evidence:** resolving with *Assessment completed* needs at least one photo. The status dialog uploads the
  photos first, then changes the status. Photos are resized in the browser (longest edge 1600 px, JPEG), which also
  removes EXIF data including GPS. Limits: 20 photos per referral, 5 MB each after resizing. Photos can't be added
  or removed once the referral is closed.
- Status moves are available from the detail page (`ReferralActions`) and from each row of the list (status menu).
  Both use the same `StatusChangeDialog`.

---

## 8. Next.js specifics

| Setting | Effect on the code |
|---|---|
| `cacheComponents: true` | Anything that reads `useSearchParams`, `useParams` or `usePathname` must be under `<Suspense>`; every `page.tsx` wraps its view in one. Layouts must always render `{children}`. |
| `partialPrefetching: true` | Links prefetch the static shell of the next page. |
| `/api/v1/*` Route Handler | Forwards to the configured backend and manages auth cookies. The browser sees one origin, so Spring needs no CORS for these requests. |
| `turbopack.resolveAlias` | `ponleu-mock` points to `src/mock/index.ts` in mock mode, otherwise to a stub. |
| Tab titles | Pages render `<DocumentTitle>` (React 19 `<title>`) instead of route `metadata`, because only the browser knows the chosen language. |

---

## 9. Mock mode

`pnpm dev:mock` sets `NEXT_PUBLIC_MOCK=true`. `api.ts` then calls `src/mock/server.ts` in the browser instead of
the network. The mock implements the real endpoints and the proposed ones: permissions, village scoping, masking,
the state machine, evidence and the audit log. Its data is in localStorage, and "Reset mock data" on the login
page restores it.

Production builds replace the mock with `src/mock/disabled.ts`, so demo passwords and seed data never ship.

---

## 10. Languages and themes

English and Khmer, with light, dark or system theme. Both choices are stored in localStorage.

- Text: `src/i18n/en.tsx` (source of truth) and `km.tsx` (typed against it). Use `const { t } = useI18n()` in
  components and `i18n().t` outside React.
- Enum labels: `label(t.status, value)`. Dates: `dateTime()` / `date()` in Phnom Penh time. Places: `area()`
  shows the Khmer name first in Khmer.
- Khmer gets taller line heights (`globals.css`) so stacked characters aren't clipped.

Data the backend sends as free text (reasons, remarks, field validation messages) is not translated.

---

## 11. Build and deploy

```bash
pnpm install
pnpm lint
pnpm build
API_URL=https://api.example.com/api/v1 pnpm start
```

| Variable | When | Purpose |
|---|---|---|
| `API_URL` | server runtime | Backend base URL for the `/api/v1` proxy |
| `NEXT_API_URL` | server runtime | Compatibility fallback for `API_URL` |
| `NEXT_PUBLIC_API_URL` | build time | Compatibility fallback for `API_URL` |
| `API_TARGET` | server runtime | Backend origin used with `/api/v1` when the URL variables are unset |
| `NEXT_PUBLIC_MOCK` | build time | `true` only for demos; never in production |

The server only serves static shells and proxies `/api`, so it needs little CPU or memory. Put it behind HTTPS:
the refresh token is only as safe as the connection.

---

## 12. Known gaps

- `REFERRAL_UPDATE`, `REFERRAL_ASSIGN`, `AUDIT_VIEW`, `/referrals/stats`, the status, assignment, comment and
  evidence endpoints, and the audit log endpoint are **proposed**. Until the backend adds them, those parts of the
  UI stay hidden or show a fallback.
- Page access is checked in the browser, so a signed-out visitor still receives the empty shell HTML. It contains
  no data. Moving the refresh token to an `HttpOnly` cookie would allow a server-side redirect (section 5.4).
- No automated tests yet. The flows were checked by driving the mock build in a headless browser. Good first
  candidates: `workflow.ts`, `access.ts`, and the `errorMessage` code mapping.
- The Khmer translation needs a review by a native speaker before release.
