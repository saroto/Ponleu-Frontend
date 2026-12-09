# Backend contract for the referral workflow, evidence, stats and audit log

The frontend and the mock server (`mock/server.ts`) already implement these endpoints.
**ponleu-backend does not have them yet.** Until it does:

- Nobody gets the new permissions, so the referral **Actions** panel and the **Audit log** page stay hidden.
- The dashboard falls back to one `size=1` list call per status, so it shows no priority/type breakdown and no unassigned count.

So the frontend is safe to deploy against today's backend. Each section below says what the backend has to add for the feature to light up.
The mock is the reference implementation, and `lib/workflow.ts` holds the shared rules.

All responses use the existing `ApiResponse` envelope. Paths are relative to `/api/v1`.

## 1. Permissions (`Permission.java`, `Role.java`)

| Permission | OFFICER | ADMIN / SUPER_ADMIN |
|---|---|---|
| `REFERRAL_UPDATE`: change status, comment | ✅ add to the OFFICER set | ✅ (granted automatically by `complementOf(PERSON_DATA_VIEW)`) |
| `REFERRAL_ASSIGN`: change assigned officer | ❌ | ✅ (automatic) |
| `AUDIT_VIEW`: read the audit log | ❌ | ✅ (automatic) |

`SecurityConfig` needs these rules, placed **before** the existing `/api/v1/admin/**` `denyAll` and `/api/v1/referrals/**` rules:

```java
.requestMatchers(HttpMethod.GET, "/api/v1/admin/audit").hasAuthority(Permission.AUDIT_VIEW.name())
.requestMatchers(HttpMethod.PUT, "/api/v1/referrals/*/assignment").hasAuthority(Permission.REFERRAL_ASSIGN.name())
.requestMatchers(HttpMethod.POST, "/api/v1/referrals/*/status", "/api/v1/referrals/*/comments", "/api/v1/referrals/*/evidence").hasAuthority(Permission.REFERRAL_UPDATE.name())
.requestMatchers(HttpMethod.DELETE, "/api/v1/referrals/*/evidence/*").hasAuthority(Permission.REFERRAL_UPDATE.name())
```

Scope: an actor without `REFERRAL_VIEW_ALL` may only act on referrals they could open (`OfficerScope.covers`). Anything outside that scope returns **404 `REFERRAL_NOT_FOUND`** and writes a DENIED audit row, the same as `ReferralQueryService.detail()` does today.

## 2. Change status: `POST /referrals/{id}/status`

```json
{ "status": "RESOLVED", "remarks": "Assessment done on 3 Dec", "resolutionReason": "ASSESSMENT_COMPLETED" }
```

Returns `200` with a `ReferralViews.Detail` and code `REFERRAL_STATUS_CHANGED`.

Allowed moves (`TRANSITIONS` in `lib/workflow.ts`):

| From | To |
|---|---|
| PENDING_REVIEW | APPROVED, REJECTED |
| APPROVED | IN_ASSESSMENT, VERIFICATION_REQUIRED, REJECTED |
| IN_ASSESSMENT | RESOLVED, FOLLOW_UP_REQUIRED, VERIFICATION_REQUIRED |
| VERIFICATION_REQUIRED | IN_ASSESSMENT, RESOLVED, REJECTED |
| FOLLOW_UP_REQUIRED | IN_ASSESSMENT, RESOLVED |
| RESOLVED, REJECTED | none: final. Reopening could collide with `referrals_active_household_type_uidx`. |

Validation and side effects:

- `resolutionReason` is **required** for RESOLVED and REJECTED, and **forbidden** for any other target. This matches `referrals_closed_reason_chk`.
  - RESOLVED accepts ASSESSMENT_COMPLETED, NO_ASSESSMENT_REQUIRED or ALREADY_COVERED.
  - REJECTED accepts DUPLICATE_REFERRAL, HOUSEHOLD_NOT_FOUND, OUT_OF_SCOPE or ALREADY_COVERED.
- `remarks` is **required** for REJECTED, VERIFICATION_REQUIRED and FOLLOW_UP_REQUIRED. It is trimmed and limited to 1000 characters.
- Moving to a closed status sets `resolved_at = now()`. This matches `referrals_closed_at_chk`.
- Each change appends one `referral_history` row: `STATUS_CHANGED`, previous and new status, remarks, `performed_by`.
- Each change writes one audit row: `UPDATE / REFERRAL / {id}`, with the commune and village, outcome `ALLOWED`.

- Moving to RESOLVED with `ASSESSMENT_COMPLETED` needs at least one evidence photo on the referral (section 7), else **409 `EVIDENCE_REQUIRED`**. The UI uploads the photos first, then changes the status.

New `ErrorCode`s:
- `INVALID_STATUS_TRANSITION` (409)
- `REFERRAL_CLOSED` (409)
- `EVIDENCE_REQUIRED` (409)

A missing or invalid field returns `VALIDATION_FAILED` (400), with the field named in `errors[]`.

## 3. Assign: `PUT /referrals/{id}/assignment`

```json
{ "officerId": 3, "remarks": "Sovann covers this village now" }   // officerId: null unassigns
```

Returns `200` with `Detail` and code `REFERRAL_ASSIGNED`.

- The call fails with **409** in these cases:
  - The referral is closed: `REFERRAL_CLOSED`.
  - The referral has no village: `REFERRAL_HAS_NO_VILLAGE`. This matches `referrals_assignment_needs_village_chk`.
  - The officer is not assigned to the referral's village: `OFFICER_NOT_IN_VILLAGE`. This matches `referrals_officer_village_fk`.
  - The user is not an active OFFICER: `NOT_AN_OFFICER` (existing code).
- If the user doesn't exist, the call fails with `USER_NOT_FOUND` (existing code).
- A real change appends one `ASSIGNED` history row whose remarks read `"Assigned to <name>: <remarks>"` or `"Unassigned: <remarks>"`, and writes one `ASSIGN / REFERRAL / {id}` audit row.
- If the officer is unchanged, nothing is written.
- The UI lists candidate officers from the existing `GET /admin/village-assignments?communeCode=`, so no new lookup endpoint is needed.

## 4. Comment: `POST /referrals/{id}/comments`

```json
{ "remarks": "Phoned the household, visit booked for Friday" }
```

Returns `201` with `Detail` and code `REFERRAL_COMMENTED`.

- `remarks` is required, and is trimmed and limited to 1000 characters.
- Comments are allowed on closed referrals.
- Each comment appends one `COMMENTED` history row and writes one `UPDATE / REFERRAL` audit row.

## 5. Dashboard stats: `GET /referrals/stats?communeCode=&districtCode=`

```json
{
  "total": 42, "open": 30, "unassigned": 4,
  "byStatus":   { "PENDING_REVIEW": 12, "APPROVED": 5, "IN_ASSESSMENT": 8, "VERIFICATION_REQUIRED": 3, "FOLLOW_UP_REQUIRED": 2, "RESOLVED": 10, "REJECTED": 2 },
  "byPriority": { "URGENT": 1, "HIGH": 9, "MEDIUM": 18, "LOW": 2 },
  "byType":     { "INITIAL_ASSESSMENT": 10, "REASSESSMENT": 6, "ASSISTANCE_REVIEW": 4, "MANUAL_VERIFICATION": 7, "DISCREPANCY_REVIEW": 3 }
}
```

- `byPriority`, `byType` and `unassigned` count **open** referrals only. `byStatus` and `total` count all referrals.
- It uses the same scope, filters and `LOCATION_OUT_OF_SCOPE` behaviour as `GET /referrals`. Implement it as `GROUP BY` queries over the existing `referrals_*_status_idx` indexes.
- The `@GetMapping("/stats")` mapping must come before `/{referralId}`. Spring prefers the literal path, so this works.
- Today this path returns 400, because Spring tries to parse `"stats"` as a Long. The frontend treats 400, 404 or 405 as "not built yet" and uses the fallback.

## 6. Audit log: `GET /admin/audit?action=&resource=&outcome=&userId=&page=0&size=50`

Returns `PageResponse<AuditEntry>`, newest first. `size` must be between 1 and 200.

```json
{ "id": 812, "actor": { "id": 3, "username": "officer.sovann", "fullName": "Chea Sovann" },
  "action": "VIEW", "resource": "REFERRAL", "resourceId": "17",
  "communeCode": "010201", "villageId": 1004, "outcome": "ALLOWED", "createdAt": "2026-12-07T09:12:00+07:00" }
```

- `actor` is null for failed logins. In that case `resourceId` holds the attempted username.
- `access_audit_logs` needs `AccessAuditEntry` getters, a `createdAt` field, and an index on `(created_at DESC)` for the unfiltered view. The existing `(user_id, created_at DESC)` index already covers the `userId` filter.

## 7. Evidence photos

Officers attach photos (the household visit, signed forms) as proof of work. `ReferralViews.Detail` gains:

```json
"evidence": [
  { "id": 41, "fileName": "visit.jpg", "contentType": "image/jpeg", "sizeBytes": 284113,
    "caption": "Household visit, 3 Dec", "uploadedBy": { "id": 3, "username": "officer.sovann", "fullName": "Chea Sovann" },
    "uploadedAt": "2026-12-08T13:33:00+07:00" }
]
```

The frontend reads a missing `evidence` as `[]`, so today's backend still works.

New `HistoryAction`s: `EVIDENCE_ADDED`, `EVIDENCE_REMOVED` (remarks: the file name, plus `: <caption>` when there is one).
Suggested table: `referral_evidence (id, referral_id FK, file_name, content_type, size_bytes, caption, storage_key, uploaded_by FK users, uploaded_at)`. Keep the bytes in object storage (or a `bytea` column for the hackathon), never under a path built from `file_name`.

### Upload: `POST /referrals/{id}/evidence` (multipart/form-data)

Fields: `file` (one image, required), `caption` (optional, trimmed, at most 200 characters). Returns **201** with `Detail` and code `REFERRAL_EVIDENCE_ADDED`. The UI sends one request per photo.

- Same scope rule as section 1 (out-of-scope → 404 `REFERRAL_NOT_FOUND` + DENIED audit row).
- Closed referral → 409 `REFERRAL_CLOSED`. Once closed, the evidence is the record and is frozen.
- At most 5 MB → else **413 `FILE_TOO_LARGE`**. Set `spring.servlet.multipart.max-file-size=5MB` and `max-request-size=6MB`. The browser downscales photos to 1600px JPEG first (about 200–500 KB), which also strips EXIF/GPS.
- Only `image/jpeg`, `image/png`, `image/webp` → else **415 `UNSUPPORTED_MEDIA_TYPE`**. Check the magic bytes, not just the declared `Content-Type`.
- At most 20 photos per referral → else **409 `EVIDENCE_LIMIT_REACHED`**.
- Appends one `EVIDENCE_ADDED` history row and one `UPDATE / REFERRAL / {id}` audit row; bumps `updated_at`.

### Download: `GET /referrals/{id}/evidence/{evidenceId}/file`

Returns the raw bytes (not the envelope) with the stored `Content-Type`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, max-age=3600`. Needs `REFERRAL_VIEW` and the same scope check. The frontend fetches it with the Bearer token and shows it as a blob URL, so no cookie or signed URL is needed. 404 `EVIDENCE_NOT_FOUND` if the photo doesn't belong to that referral.

**Open question:** photos can show people. Admins see masked person data today; decide whether they should see evidence photos too. The mock shows them to anyone who can open the referral.

### Remove: `DELETE /referrals/{id}/evidence/{evidenceId}`

Returns `200` with `Detail` and code `REFERRAL_EVIDENCE_REMOVED`. Only while the referral is open (else 409 `REFERRAL_CLOSED`), and only by the uploader or someone with `REFERRAL_ASSIGN` (else **403 `EVIDENCE_NOT_YOURS`**). Appends one `EVIDENCE_REMOVED` history row and one audit row.

New `ErrorCode`s: `EVIDENCE_NOT_FOUND` (404), `EVIDENCE_REQUIRED` (409), `EVIDENCE_LIMIT_REACHED` (409), `EVIDENCE_NOT_YOURS` (403), `FILE_TOO_LARGE` (413), `UNSUPPORTED_MEDIA_TYPE` (415).

## Not covered

- **Optimistic locking.** `Referral` has `@Version`, but `Detail` doesn't expose it. Concurrent edits are last-write-wins until `version` is added to `Detail` and to the request bodies.
- **Status counts on the referrals list** use section 5 with the list's `communeCode`/`districtCode`, so nothing extra is needed.
- **Notifications on assignment.** `HistoryAction.NOTIFICATION_QUEUED` exists, but this contract doesn't queue anything.
