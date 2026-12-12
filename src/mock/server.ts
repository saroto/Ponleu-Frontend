/**
 * In-browser fake of ponleu-backend, used when VITE_MOCK=true (`npm run dev:mock`).
 *
 * It mirrors the real backend closely enough to check the UI against it:
 *  - same /api/v1 routes, { status, code, message, data, errors } envelope and ErrorCodes
 *  - same permission matrix (SecurityConfig), role rules (Role.canManage) and validation
 *  - same masking (Masking.java) and officer village scope (OfficerScope.covers)
 *  - referrals produced by running RuleSetV1 + ReferralOrchestrator logic over the
 *    backend's own seed dataset (db/dataset/R__seed_dataset_tables.sql -> dataset.json)
 *
 * State lives in localStorage so changes survive reloads; resetMockData() wipes it.
 */
import type { AuditAction, AuditEntry, AuditOutcome, AuditResource } from '@/types/audit'
import type {
  LoginPermission,
  LoginResponse,
  OfficerSummary,
  Permission,
  Role,
  UserDetail,
  UserDetailResponse,
  UserResponse,
} from '@/types/auth'
import type { Area, VillageArea, VillageLocation } from '@/types/geography'
import { OVERSIGHT_JOB_TYPES, type JobStatus, type JobView } from '@/types/jobs'
import type { ExchangeLog, OfficerStats, OversightDashboard, Submission } from '@/types/oversight'
import type { ReferralStats } from '@/types/referral-workflow'
import {
  PRIORITIES,
  REFERRAL_STATUSES,
  type EmploymentStatus,
  type HistoryAction,
  type Priority,
  type ReferralDetail,
  type ReferralStatus,
  type ReferralSummary,
  type ReferralType,
  type ResolutionReason,
} from '@/types/referrals'
import type { CheckpointStatus, SourceStatus } from '@/types/sources'
import {
  canEditEvidence,
  canTransition,
  EVIDENCE,
  EVIDENCE_REQUIRED_FOR,
  isClosed,
  REMARKS_MAX,
  REMARKS_REQUIRED,
  RESOLUTION_REASONS_FOR,
} from '@/lib/workflow'
import dataset from './dataset.json'

// ---------------------------------------------------------------------------
// Types for the fake database
// ---------------------------------------------------------------------------
interface UserRow {
  id: number
  username: string
  fullName: string
  email?: string
  password: string
  role: Role
  active: boolean
  createdAt: string
  sessionVersion?: number
  mustChangePassword?: boolean
  suspendedAt?: string | null
  suspensionReason?: string | null
}
interface VillageRow extends VillageArea {
  communeCode: string
}
interface EventRow {
  sourceReference: string
  transactionId: string
  employmentStatus: EmploymentStatus
  eventDate: string
  personReference: string | null
  nameEn: string
  nameKh: string
  referralId: number | null
}
interface HistoryRow {
  action: HistoryAction
  previousStatus: ReferralStatus | null
  newStatus: ReferralStatus | null
  remarks: string | null
  performedBy: number | null
  createdAt: string
}
interface EvidenceRow {
  id: number
  fileName: string
  contentType: string
  sizeBytes: number
  caption: string | null
  uploadedBy: number
  uploadedAt: string
}
/** What handle() turns an uploaded File into, so the synchronous router can use it. */
interface UploadedFile {
  name: string
  type: string
  size: number
  dataUrl: string
}
interface ReferralRow {
  id: number
  referralNumber: string
  type: ReferralType
  priority: Priority
  status: ReferralStatus
  householdReference: string | null
  communeCode: string
  villageId: number | null
  officerId: number | null
  reason: string
  recommendedAction: string
  ruleId: string
  baselineAssessmentReference: string | null
  baselineAssessmentDate: string | null
  resolutionReason: ResolutionReason | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
  history: HistoryRow[]
  /** Added after v2; rows stored before then lack it, so read it as `evidence ?? []`. */
  evidence?: EvidenceRow[]
}
type AuditRow = Omit<AuditEntry, 'actor'> & { userId: number | null }
interface Db {
  users: UserRow[]
  officerVillages: { officerId: number; villageId: number; assignedAt: string }[]
  referrals: ReferralRow[]
  events: EventRow[]
  jobs: JobView[]
  oversight?: { submissions: { taskId: number; summary: Submission }[]; exchanges: ExchangeLog[] }
  checkpoints: Record<string, CheckpointStatus[]>
  audit: AuditRow[]
  seq: { user: number; referral: number; job: number; audit: number; evidence?: number }
}

// ---------------------------------------------------------------------------
// Geography (derived from the seed dataset + a few extra mock villages so the
// assignment picker has something to choose from)
// ---------------------------------------------------------------------------
type Returnee = (typeof dataset.mlvt_returnees)[number]
type IdpoorRow = (typeof dataset.idpoor_household_statuses)[number]

const provinces = new Map<string, Area>()
const districts = new Map<string, Area & { provinceCode: string }>()
const communes = new Map<string, Area & { districtCode: string }>()
const villages = new Map<number, VillageRow>()

for (const r of dataset.mlvt_returnees) {
  if (!r.province_code || !r.district_code || !r.commune_code || !r.province_en) continue
  provinces.set(r.province_code, { code: r.province_code, nameEn: r.province_en, nameKh: r.province_kh! })
  districts.set(r.district_code, {
    code: r.district_code,
    nameEn: r.district_en!,
    nameKh: r.district_kh!,
    provinceCode: r.province_code,
  })
  communes.set(r.commune_code, {
    code: r.commune_code,
    nameEn: r.commune_en!,
    nameKh: r.commune_kh!,
    districtCode: r.district_code,
  })
}
const villageByCode = new Map<string, VillageRow>()
let villageId = 1000
for (const r of dataset.mlvt_returnees) {
  if (!r.village_code || villageByCode.has(r.village_code) || !communes.has(r.commune_code!)) continue
  const v: VillageRow = {
    id: ++villageId,
    code: r.village_code,
    nameEn: r.village_en!,
    nameKh: r.village_kh!,
    status: 'VALID',
    communeCode: r.commune_code!,
  }
  villageByCode.set(v.code, v)
  villages.set(v.id, v)
}
const KH_DIGITS = '០១២៣៤៥៦៧៨៩'
for (const commune of communes.values()) {
  for (let n = 2; n <= 4; n++) {
    const code = `${commune.code}0${n}`
    if (villageByCode.has(code)) continue
    const v: VillageRow = {
      id: ++villageId,
      code,
      nameEn: `Village ${n} (mock)`,
      nameKh: `ភូមិទី${KH_DIGITS[n]}`,
      status: 'VALID',
      communeCode: commune.code,
    }
    villageByCode.set(code, v)
    villages.set(v.id, v)
  }
}

const area = (a: Area): Area => ({ code: a.code, nameEn: a.nameEn, nameKh: a.nameKh })
const villageArea = (v: VillageRow): VillageArea => ({
  id: v.id,
  code: v.code,
  nameEn: v.nameEn,
  nameKh: v.nameKh,
  status: v.status,
})
function communeLocation(communeCode: string) {
  const c = communes.get(communeCode)!
  const d = districts.get(c.districtCode)!
  return { province: area(provinces.get(d.provinceCode)!), district: area(d), commune: area(c) }
}
const villageLocation = (v: VillageRow): VillageLocation => ({
  ...communeLocation(v.communeCode),
  village: villageArea(v),
})
const byName = (a: Area, b: Area) => a.nameEn.localeCompare(b.nameEn)

// ---------------------------------------------------------------------------
// Roles & permissions (Role.java)
// ---------------------------------------------------------------------------
const ALL_PERMISSIONS: Permission[] = [
  'REFERRAL_VIEW',
  'REFERRAL_VIEW_ALL',
  'PERSON_DATA_VIEW',
  'USER_VIEW',
  'USER_MANAGE',
  'VILLAGE_ASSIGN',
  'COMMUNE_ASSIGN',
  'DASHBOARD_VIEW',
  'OWN_STATS_VIEW',
  'EXCHANGE_LOG_VIEW',
  'SOURCE_VIEW',
  'SOURCE_SYNC',
  'JOB_VIEW',
  'JOB_RETRY',
  // Proposed in docs/backend-contract.md. Admins get them through Role.java's
  // complementOf(PERSON_DATA_VIEW) once they exist; officers get REFERRAL_UPDATE explicitly.
  'REFERRAL_UPDATE',
  'REFERRAL_ASSIGN',
  'AUDIT_VIEW',
]
const permissionsOf = (role: Role): Permission[] =>
  role === 'OFFICER'
    ? ['REFERRAL_VIEW', 'PERSON_DATA_VIEW', 'REFERRAL_UPDATE', 'OWN_STATS_VIEW']
    : [...ALL_PERMISSIONS.filter((p) => p !== 'PERSON_DATA_VIEW'), ...(role === 'SUPER_ADMIN' ? ['ROLE_ASSIGN' as const] : [])]
const canManage = (actor: Role, target: Role) =>
  actor === 'SUPER_ADMIN' ? target !== 'SUPER_ADMIN' : actor === 'ADMIN' ? target === 'OFFICER' : false

// ---------------------------------------------------------------------------
// Masking (Masking.java)
// ---------------------------------------------------------------------------
const mask = (v: string | null) => (v == null ? null : v.length <= 3 ? '*'.repeat(v.length) : '*'.repeat(v.length - 3) + v.slice(-3))
const maskName = (name: string | null) =>
  !name?.trim()
    ? name
    : name
        .trim()
        .split(/\s+/)
        .map((w) => {
          const cps = [...w]
          return cps[0] + '*'.repeat(cps.length - 1)
        })
        .join(' ')

// ---------------------------------------------------------------------------
// Errors (ErrorCode.java)
// ---------------------------------------------------------------------------
const ERRORS = {
  VALIDATION_FAILED: [400, 'Request validation failed'],
  UNAUTHENTICATED: [401, 'Authentication is required'],
  INVALID_CREDENTIALS: [401, 'Invalid username or password'],
  ACCOUNT_SUSPENDED: [403, 'Your account is suspended. Ask an administrator to restore it.'],
  USER_ALREADY_SUSPENDED: [409, 'The account is already suspended'],
  USER_NOT_SUSPENDED: [409, 'The account is already active'],
  PASSWORD_CHANGE_REQUIRED: [403, 'Change your temporary password to continue'],
  PASSWORD_UNCHANGED: [400, 'Choose a password different from the temporary password'],
  CURRENT_PASSWORD_INCORRECT: [400, 'The current password is not correct'],
  INVALID_REFRESH_TOKEN: [401, 'Refresh token is invalid, expired or revoked'],
  FORBIDDEN: [403, 'You do not have permission to perform this action'],
  ROLE_NOT_ALLOWED: [403, 'You cannot manage accounts with this role'],
  LOCATION_OUT_OF_SCOPE: [403, 'This location is not assigned to you'],
  NOT_FOUND: [404, 'Resource not found'],
  USER_NOT_FOUND: [404, 'User not found'],
  PROVINCE_NOT_FOUND: [404, 'Province not found'],
  DISTRICT_NOT_FOUND: [404, 'District not found'],
  COMMUNE_NOT_FOUND: [404, 'Commune not found'],
  VILLAGE_NOT_FOUND: [404, 'Village not found'],
  REFERRAL_NOT_FOUND: [404, 'Referral not found'],
  SOURCE_NOT_FOUND: [404, 'Data source not found'],
  JOB_NOT_FOUND: [404, 'Job not found'],
  SUBMISSION_NOT_FOUND: [404, 'Submission not found'],
  USERNAME_TAKEN: [409, 'Username is already taken'],
  EMAIL_TAKEN: [409, 'Email is already taken'],
  OFFICER_HAS_OPEN_TASKS: [409, 'The officer still has open tasks'],
  TRANSFER_TO_SAME_OFFICER: [409, 'Choose a different officer for the handover'],
  NOT_AN_OFFICER: [409, 'Villages can only be assigned to officers'],
  VILLAGE_OUTSIDE_COMMUNE: [400, 'Every village must belong to the given commune'],
  PULL_NOT_SUPPORTED: [409, 'This data source does not support scheduled pull'],
  JOB_NOT_FAILED: [409, 'Only failed jobs can be retried'],
  SUBMISSION_NOT_FAILED: [409, 'Only a failed submission can be sent again'],
  // Proposed (docs/backend-contract.md)
  INVALID_STATUS_TRANSITION: [409, 'The referral cannot move to that status from its current one'],
  REFERRAL_CLOSED: [409, 'The referral is resolved or rejected and can no longer change'],
  REFERRAL_HAS_NO_VILLAGE: [409, 'A referral without a village cannot be assigned'],
  OFFICER_NOT_IN_VILLAGE: [409, "The officer is not assigned to the referral's village"],
  EVIDENCE_NOT_FOUND: [404, 'Evidence not found'],
  EVIDENCE_REQUIRED: [409, 'Attach at least one evidence photo before resolving with this reason'],
  EVIDENCE_LIMIT_REACHED: [409, `A referral can hold at most ${EVIDENCE.maxPerReferral} evidence photos`],
  EVIDENCE_NOT_YOURS: [403, 'Only the uploader or an administrator can remove this photo'],
  FILE_TOO_LARGE: [413, `Files must be at most ${EVIDENCE.maxBytes / 1024 / 1024} MB`],
  UNSUPPORTED_MEDIA_TYPE: [415, 'Only JPEG, PNG or WebP images are accepted'],
} as const
type ErrorCode = keyof typeof ERRORS

class MockError extends Error {
  readonly code: ErrorCode
  readonly errors: { field: string; message: string }[]
  constructor(code: ErrorCode, errors: { field: string; message: string }[] = []) {
    super(ERRORS[code][1])
    this.code = code
    this.errors = errors
  }
}
const invalid = (field: string, message: string) => new MockError('VALIDATION_FAILED', [{ field, message }])

// ---------------------------------------------------------------------------
// Rules (RuleSetV1.java) + verification (VerificationWriter.classify)
// ---------------------------------------------------------------------------
type Decision =
  | { refer: true; ruleId: string; type: ReferralType; priority: Priority; reason: string; action: string }
  | { refer: false; ruleId: string }

function evaluate(r: Returnee, s: IdpoorRow | undefined): Decision {
  const identity = s?.identity_match_status ?? 'NOT_MATCHED'
  if (identity !== 'MATCHED')
    return {
      refer: true,
      ruleId: 'SP006',
      type: 'MANUAL_VERIFICATION',
      priority: 'MEDIUM',
      reason: `Identity could not be matched in IDPoor (${identity})`,
      action: "Verify the person's identity and household before any assessment",
    }
  if (s!.commune_code && s!.commune_code !== r.commune_code)
    return {
      refer: true,
      ruleId: 'SP007',
      type: 'DISCREPANCY_REVIEW',
      priority: 'MEDIUM',
      reason: 'MLVT and IDPoor report different communes for this person',
      action: 'Confirm the current place of residence with the responsible authority',
    }
  // Every MLVT record is a MIGRANT_RETURN event, so hasVulnerabilitySignal() is always true.
  if (s!.registration_status === 'NOT_REGISTERED')
    return {
      refer: true,
      ruleId: 'SP001',
      type: 'INITIAL_ASSESSMENT',
      priority: 'HIGH',
      reason: 'Returnee household is not registered in IDPoor',
      action: 'Visit the household and start an IDPoor assessment',
    }
  if (s!.assessment_status === 'PENDING' || s!.assessment_status === 'IN_PROGRESS') return { refer: false, ruleId: 'SP005' }
  const cutoff = new Date(r.return_date)
  cutoff.setMonth(cutoff.getMonth() - 12)
  const outdated = !s!.last_assessment_date || new Date(s!.last_assessment_date) < cutoff
  if (s!.registration_status === 'REGISTERED' && outdated)
    return {
      refer: true,
      ruleId: 'SP002',
      type: 'REASSESSMENT',
      priority: r.employment_status === 'UNEMPLOYED' ? 'HIGH' : 'MEDIUM',
      reason: 'Recent return with an IDPoor assessment older than 12 months',
      action: 'Review current circumstances and consider an on-demand reassessment',
    }
  if (s!.registration_status === 'REGISTERED' && s!.equity_card_status === 'ACTIVE' && r.employment_status === 'UNEMPLOYED')
    return {
      refer: true,
      ruleId: 'SP004',
      type: 'ASSISTANCE_REVIEW',
      priority: 'MEDIUM',
      reason: 'Equity card holder is unemployed after returning',
      action: 'Review whether further assistance is needed',
    }
  return { refer: false, ruleId: 'SP003' }
}

// ---------------------------------------------------------------------------
// Ingestion pipeline (EventIngestionService -> verify -> evaluate -> orchestrate)
// ---------------------------------------------------------------------------
const now = () => new Date().toISOString()

function addJob(db: Db, type: JobView['type'], targetId: number | null, status: JobStatus, lastError: string | null = null) {
  const target = { MATCH_RETURNEE: 'RETURNEE', SEND_SUBMISSION: 'SUBMISSION', SYNC_SOURCE: 'CHECKPOINT', VERIFY_EVENT: 'EVENT', EVALUATE_EVENT: 'EVENT', RECONCILE_REFERRAL: 'REFERRAL', DELIVER_NOTIFICATION: 'NOTIFICATION' } as const
  const ts = now()
  db.jobs.push({
    id: ++db.seq.job,
    type,
    targetType: target[type],
    targetId,
    status,
    attempts: status === 'FAILED' ? 4 : status === 'SUCCEEDED' ? 1 : 0,
    maxAttempts: 4,
    nextRunAt: ts,
    lastError,
    createdAt: ts,
    completedAt: status === 'SUCCEEDED' ? ts : null,
  })
}

function leastLoadedOfficer(db: Db, villageId: number): number | null {
  const candidates = db.officerVillages
    .filter((ov) => ov.villageId === villageId && db.users.find((u) => u.id === ov.officerId)?.active)
    .map((ov) => ({
      ...ov,
      open: db.referrals.filter((r) => r.officerId === ov.officerId && r.status !== 'RESOLVED' && r.status !== 'REJECTED').length,
    }))
    .sort((a, b) => a.open - b.open || a.assignedAt.localeCompare(b.assignedAt))
  return candidates[0]?.officerId ?? null
}

/** Ingest every dataset returnee not yet seen. Returns how many referrals were created. */
function ingest(db: Db): number {
  const statusByPerson = new Map(dataset.idpoor_household_statuses.map((s) => [s.person_id, s]))
  const transactionId = `MOCK-TX-${Date.now()}`
  let created = 0
  for (const r of dataset.mlvt_returnees) {
    if (db.events.some((e) => e.sourceReference === r.returnee_id)) continue // idempotent, like the unique constraint
    // Quarantine cases: no person reference or unknown commune -> no referral.
    if (!r.person_id || !communes.has(r.commune_code ?? '')) continue
    const s = statusByPerson.get(r.person_id)
    const event: EventRow = {
      sourceReference: r.returnee_id,
      transactionId,
      employmentStatus: r.employment_status as EmploymentStatus,
      eventDate: r.return_date,
      personReference: r.person_id,
      nameEn: r.full_name_en,
      nameKh: r.full_name_kh,
      referralId: null,
    }
    db.events.push(event)
    const decision = evaluate(r, s)
    if (!decision.refer) continue

    const household = s?.identity_match_status === 'MATCHED' ? s.household_id : null
    const existing = household
      ? db.referrals.find(
          (x) => x.householdReference === household && x.type === decision.type && x.status !== 'RESOLVED' && x.status !== 'REJECTED',
        )
      : undefined
    const ts = r.updated_at
    if (existing) {
      event.referralId = existing.id
      existing.history.push({
        action: 'EVENT_LINKED',
        previousStatus: null,
        newStatus: null,
        remarks: `Linked MLVT record ${r.returnee_id} from transaction ${transactionId}`,
        performedBy: null,
        createdAt: ts,
      })
      continue
    }
    const village = r.village_code ? villageByCode.get(r.village_code) : undefined
    const officerId = village ? leastLoadedOfficer(db, village.id) : null
    const id = ++db.seq.referral
    const referral: ReferralRow = {
      id,
      referralNumber: `REF-${String(id).padStart(8, '0')}`,
      type: decision.type,
      priority: decision.priority,
      status: 'PENDING_REVIEW',
      householdReference: household,
      communeCode: r.commune_code!,
      villageId: village?.id ?? null,
      officerId,
      reason: decision.reason,
      recommendedAction: decision.action,
      ruleId: decision.ruleId,
      baselineAssessmentReference: s?.assessment_reference ?? null,
      baselineAssessmentDate: s?.last_assessment_date ?? null,
      resolutionReason: null,
      resolvedAt: null,
      createdAt: ts,
      updatedAt: ts,
      history: [
        {
          action: 'CREATED',
          previousStatus: null,
          newStatus: 'PENDING_REVIEW',
          remarks: `${decision.ruleId} v1: ${decision.reason}`,
          performedBy: null,
          createdAt: ts,
        },
      ],
    }
    if (officerId)
      referral.history.push({
        action: 'ASSIGNED',
        previousStatus: null,
        newStatus: null,
        remarks: 'Assigned to the village officer with the fewest open referrals',
        performedBy: null,
        createdAt: ts,
      })
    event.referralId = id
    db.referrals.push(referral)
    addJob(db, 'VERIFY_EVENT', db.events.length, 'SUCCEEDED')
    addJob(db, 'EVALUATE_EVENT', db.events.length, 'SUCCEEDED')
    created++
  }
  return created
}

// ---------------------------------------------------------------------------
// Seed + persistence
// ---------------------------------------------------------------------------
export const MOCK_PASSWORD = 'password123'
// v2: referrals gained resolutionReason/resolvedAt and the db an audit log.
const STORAGE_KEY = 'ponleu.mock.db.v2'

function seed(): Db {
  const t = '2026-11-01T09:00:00+07:00'
  const user = (id: number, username: string, fullName: string, role: Role): UserRow => ({
    id,
    username,
    fullName,
    password: MOCK_PASSWORD,
    role,
    active: true,
    createdAt: t,
  })
  const db: Db = {
    users: [
      user(1, 'superadmin', 'Super Administrator', 'SUPER_ADMIN'),
      user(2, 'admin', 'Ly Sopheak', 'ADMIN'),
      user(3, 'officer.sovann', 'Chea Sovann', 'OFFICER'),
      user(4, 'officer.malis', 'Long Malis', 'OFFICER'),
      user(5, 'officer.vichea', 'Prak Vichea', 'OFFICER'),
      { ...user(6, 'officer.1208.old', 'Former Officer Saen Sokh', 'OFFICER'), active: false,
        suspendedAt: t, suspensionReason: 'Handed over to Officer Saen Sokh' },
    ],
    officerVillages: [],
    referrals: [],
    events: [],
    jobs: [],
    checkpoints: {
      MLVT: [{ id: 1, serviceName: 'returnees', lastCursor: null, lastSuccessfulSync: null, lastAttemptAt: null, consecutiveFailures: 0, lastError: null }],
      IDPOOR: [{ id: 2, serviceName: 'assessment-status', lastCursor: null, lastSuccessfulSync: null, lastAttemptAt: null, consecutiveFailures: 0, lastError: null }],
    },
    audit: [],
    seq: { user: 6, referral: 0, job: 0, audit: 0 },
  }
  // officer.sovann covers Banteay Meanchey communes; officer.malis covers the first Battambang + Siem Reap communes.
  const assign = (officerId: number, communePrefix: string) =>
    [...villages.values()]
      .filter((v) => v.communeCode.startsWith(communePrefix))
      .forEach((v) => db.officerVillages.push({ officerId, villageId: v.id, assignedAt: t }))
  assign(3, '0102')
  assign(4, '020101')
  assign(4, '1701')
  // officer.vichea has no villages: shows the "nothing assigned" state.

  ingest(db)
  db.checkpoints.MLVT[0] = { ...db.checkpoints.MLVT[0], lastCursor: 'RET016', lastSuccessfulSync: now(), lastAttemptAt: now() }
  addJob(db, 'SYNC_SOURCE', 1, 'SUCCEEDED')
  addJob(db, 'VERIFY_EVENT', 10, 'FAILED', 'MISSING_PERSON_REFERENCE: MLVT record RET010 has no person_id')
  addJob(db, 'SYNC_SOURCE', 2, 'FAILED', 'CamDX IDPOOR assessment-status: read timed out after PT20S')
  // A little history for the audit page.
  recordAudit(db, null, 'LOGIN', 'SESSION', 'officer.sovan', null, 'FAILED')
  recordAudit(db, 3, 'LIST', 'REFERRAL', null, '020101', 'DENIED')
  return db
}

// ---------------------------------------------------------------------------
// Audit (AccessAuditLog.record / recordVillage). Append-only, capped in the mock.
// ---------------------------------------------------------------------------
const AUDIT_CAP = 2000
function recordAudit(
  target: Db,
  userId: number | null,
  action: AuditAction,
  resource: AuditResource,
  resourceId: string | null,
  communeCode: string | null,
  outcome: AuditOutcome,
  villageId: number | null = null,
) {
  target.audit.push({ id: ++target.seq.audit, userId, action, resource, resourceId, communeCode, villageId, outcome, createdAt: now() })
  if (target.audit.length > AUDIT_CAP) target.audit.splice(0, target.audit.length - AUDIT_CAP)
}
const audit = (...args: Parameters<typeof recordAudit> extends [Db, ...infer R] ? R : never) => recordAudit(db, ...args)

let db: Db = load()

function load(): Db {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const stored = JSON.parse(raw) as Db
      // The APPROVED step was removed: referrals saved in it carry on as assessments.
      for (const r of stored.referrals) if ((r.status as string) === 'APPROVED') r.status = 'IN_ASSESSMENT'
      return stored
    }
  } catch {
    /* fall through to a fresh seed */
  }
  return seed()
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    /* storage unavailable: state is in-memory only */
  }
}

// Photo bytes live outside the db blob, one key each, so a full localStorage quota only
// loses photos (kept in memory for the session) instead of every other mock change.
const EVIDENCE_KEY = 'ponleu.mock.evidence.'
const evidenceFiles = new Map<number, string>()
function storeEvidenceFile(id: number, dataUrl: string) {
  evidenceFiles.set(id, dataUrl)
  try {
    localStorage.setItem(EVIDENCE_KEY + id, dataUrl)
  } catch {
    console.warn('[mock] localStorage full: evidence photo', id, 'kept in memory only')
  }
}
function readEvidenceFile(id: number): string | null {
  if (!evidenceFiles.has(id)) {
    try {
      const stored = localStorage.getItem(EVIDENCE_KEY + id)
      if (stored) evidenceFiles.set(id, stored)
    } catch {
      /* unavailable */
    }
  }
  return evidenceFiles.get(id) ?? null
}
function dropEvidenceFile(id: number) {
  evidenceFiles.delete(id)
  try {
    localStorage.removeItem(EVIDENCE_KEY + id)
  } catch {
    /* unavailable */
  }
}

export function resetMockData() {
  for (const ref of db.referrals) for (const e of ref.evidence ?? []) dropEvidenceFile(e.id)
  db = seed()
  save()
}

// ---------------------------------------------------------------------------
// Auth helpers
// ---------------------------------------------------------------------------
const tokenFor = (u: UserRow): Omit<LoginResponse, 'profile'> => ({
  token_type: 'Bearer',
  access_token: `mock-access-${u.id}-${u.sessionVersion ?? 0}`,
  expires_in: 3600,
  refresh_token: `mock-refresh-${u.id}-${u.sessionVersion ?? 0}-${Math.random().toString(36).slice(2)}`,
  refresh_token_expires_in: 43200,
})
function userFromToken(token: string | null, prefix: string): UserRow | null {
  if (!token?.startsWith(prefix)) return null
  const [id, version, nonce] = token.slice(prefix.length).split('-')
  const sessionVersion = prefix === 'mock-refresh-' && !nonce ? 0 : Number(version ?? 0)
  const u = db.users.find((x) => x.id === Number(id))
  return u?.active && (u.sessionVersion ?? 0) === sessionVersion ? u : null
}

const userResponse = (u: UserRow): UserResponse => ({
  id: u.id,
  username: u.username,
  fullName: u.fullName,
  email: u.email ?? `${u.username}@example.com`,
  role: u.role,
  active: u.active,
  suspendedAt: u.suspendedAt ?? null,
  suspensionReason: u.suspensionReason ?? null,
  mustChangePassword: u.mustChangePassword ?? false,
  createdAt: u.createdAt,
})
const officerSummary = (id: number | null): OfficerSummary | null => {
  const u = db.users.find((x) => x.id === id)
  return u ? { id: u.id, username: u.username, fullName: u.fullName } : null
}
function userDetail(u: UserRow): UserDetailResponse {
  const vs = db.officerVillages
    .filter((ov) => ov.officerId === u.id)
    .map((ov) => villages.get(ov.villageId)!)
    .sort((a, b) => a.code.localeCompare(b.code))
  return { user: userResponse(u), permissions: permissionsOf(u.role), villages: vs.map(villageLocation) }
}
function scopeOf(userId: number) {
  const ids = new Set(db.officerVillages.filter((ov) => ov.officerId === userId).map((ov) => ov.villageId))
  const communeCodes = new Set([...ids].map((id) => villages.get(id)!.communeCode))
  return {
    ids,
    communeCodes,
    covers: (communeCode: string, villageId: number | null) => (villageId == null ? communeCodes.has(communeCode) : ids.has(villageId)),
  }
}

function taskPermissions(role: Role): LoginPermission[] {
  if (role === 'OFFICER') return ['TASK_VIEW', 'TASK_WORK', 'PERSON_DATA_VIEW', 'OWN_STATS_VIEW']
  const permissions: LoginPermission[] = [
    'TASK_VIEW', 'TASK_VIEW_ALL', 'TASK_ASSIGN', 'DASHBOARD_VIEW', 'OWN_STATS_VIEW', 'EXCHANGE_LOG_VIEW',
    'USER_VIEW', 'USER_MANAGE', 'COMMUNE_ASSIGN', 'JOB_VIEW', 'JOB_RETRY',
  ]
  if (role === 'SUPER_ADMIN') permissions.push('ROLE_ASSIGN')
  return permissions
}

function communeUserDetail(u: UserRow): UserDetail {
  return { user: userResponse(u), permissions: taskPermissions(u.role), communes: [...scopeOf(u.id).communeCodes].sort().map(communeLocation) }
}

/** Route -> required permission, same order as SecurityConfig (plus the proposed routes). */
function requiredPermission(method: string, path: string): Permission | null {
  if (path === '/dashboard') return 'DASHBOARD_VIEW'
  if (path === '/dashboard/me') return 'OWN_STATS_VIEW'
  if (path === '/exchange-logs') return 'EXCHANGE_LOG_VIEW'
  if (path === '/jobs' || path === '/submissions') return 'JOB_VIEW'
  if (/^\/(jobs|submissions)\/\d+\/(retry|resend)$/.test(path)) return 'JOB_RETRY'
  if (path === '/admin/audit') return 'AUDIT_VIEW'
  if (method === 'PUT' && /^\/referrals\/\d+\/assignment$/.test(path)) return 'REFERRAL_ASSIGN'
  if (method === 'POST' && /^\/referrals\/\d+\/(status|comments|evidence)$/.test(path)) return 'REFERRAL_UPDATE'
  if (method === 'DELETE' && /^\/referrals\/\d+\/evidence\/\d+$/.test(path)) return 'REFERRAL_UPDATE'
  if (/^\/admin\/users\/\d+\/(villages|communes)/.test(path) || path === '/admin/village-assignments') return 'VILLAGE_ASSIGN'
  if (path.startsWith('/admin/users')) return method === 'GET' ? 'USER_VIEW' : 'USER_MANAGE'
  if (path === '/commune-assignments' || /^\/users\/\d+\/communes(?:\/|$)/.test(path)) return 'COMMUNE_ASSIGN'
  if (path === '/roles') return 'USER_VIEW'
  if (path === '/users' || path.startsWith('/users/')) return method === 'GET' ? 'USER_VIEW' : 'USER_MANAGE'
  if (path.startsWith('/admin/sources')) return method === 'GET' ? 'SOURCE_VIEW' : 'SOURCE_SYNC'
  if (path.startsWith('/admin/jobs')) return method === 'GET' ? 'JOB_VIEW' : 'JOB_RETRY'
  if (path.startsWith('/referrals')) return 'REFERRAL_VIEW'
  return null
}

function targetOfficer(actor: UserRow, id: number): UserRow {
  const u = db.users.find((x) => x.id === id)
  if (!u) throw new MockError('USER_NOT_FOUND')
  if (u.role !== 'OFFICER') throw new MockError('NOT_AN_OFFICER')
  if (!canManage(actor.role, u.role)) throw new MockError('ROLE_NOT_ALLOWED')
  return u
}
function assignVillage(actorId: number, officerId: number, villageId: number) {
  if (!db.officerVillages.some((ov) => ov.officerId === officerId && ov.villageId === villageId)) {
    db.officerVillages.push({ officerId, villageId, assignedAt: now() })
    audit(actorId, 'ASSIGN', 'VILLAGE_ASSIGNMENT', String(officerId), villages.get(villageId)!.communeCode, 'ALLOWED', villageId)
  }
}
function revokeVillage(actorId: number, officerId: number, villageId: number) {
  db.officerVillages = db.officerVillages.filter((ov) => !(ov.officerId === officerId && ov.villageId === villageId))
  // Same as referrals_officer_village_fk ON DELETE SET NULL: silent, no history row.
  db.referrals.filter((r) => r.officerId === officerId && r.villageId === villageId).forEach((r) => (r.officerId = null))
  audit(actorId, 'REVOKE', 'VILLAGE_ASSIGNMENT', String(officerId), villages.get(villageId)!.communeCode, 'ALLOWED', villageId)
}

function reassignOpenTasks(communeCodes: Set<string>, fromOfficer: number | null) {
  for (const task of db.referrals) {
    if (task.officerId !== fromOfficer || !communeCodes.has(task.communeCode) || isClosed(task.status)) continue
    task.officerId = task.villageId == null
      ? db.users.find((user) => user.active && scopeOf(user.id).communeCodes.has(task.communeCode))?.id ?? null
      : leastLoadedOfficer(db, task.villageId)
  }
}

function changeMockSuspension(user: UserRow, suspend: boolean, reason: string | null = null) {
  const counts = { tasksReassigned: 0, tasksWaiting: 0, tasksPickedUp: 0 }
  if (user.active !== suspend) return counts
  user.active = !suspend
  user.suspendedAt = suspend ? now() : null
  user.suspensionReason = suspend ? reason : null
  if (suspend) {
    user.sessionVersion = (user.sessionVersion ?? 0) + 1
    const owned = db.referrals.filter((task) => task.officerId === user.id && !isClosed(task.status))
    reassignOpenTasks(new Set(owned.map(({ communeCode }) => communeCode)), user.id)
    counts.tasksWaiting = owned.filter(({ officerId }) => officerId == null).length
    counts.tasksReassigned = owned.length - counts.tasksWaiting
  } else if (user.role === 'OFFICER') {
    const scope = scopeOf(user.id).communeCodes
    const waiting = db.referrals.filter((task) => task.officerId == null && !isClosed(task.status) && scope.has(task.communeCode))
    reassignOpenTasks(scope, null)
    counts.tasksPickedUp = waiting.filter(({ officerId }) => officerId === user.id).length
  }
  return counts
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
type Query = Record<string, string>
type Body = Record<string, unknown> | undefined
const ok = (data: unknown, code = 'OK', message = 'Success', status = 200) => ({
  status,
  body: { status: 'SUCCESS', code, message, data, errors: [] },
})

function oversightData() {
  if (!db.oversight) {
    const createdAt = now()
    db.oversight = {
      submissions: [
        { taskId: 1, summary: { id: 1, ministry: 'MLVT', transactionId: 'MOCK-MLVT-1', status: 'FAILED', response: null, lastError: 'Upstream request timed out', sentAt: null } },
        { taskId: 1, summary: { id: 2, ministry: 'IDPOOR', transactionId: 'MOCK-IDPOOR-1', status: 'SENT', response: 'Accepted', lastError: null, sentAt: createdAt } },
      ],
      exchanges: [
        { direction: 'INBOUND', ministry: 'MOSVY', transactionId: 'MOCK-MOSVY-1', recordReference: 'MOCK-SHOCK-1', fields: ['eventId', 'eventType', 'occurredOn', 'areaId'], outcome: 'ACCEPTED', createdAt },
        { direction: 'INBOUND', ministry: 'MOI', transactionId: 'MOCK-MOI-1', recordReference: 'MOCK-HH-1', fields: ['householdId', 'members'], outcome: 'ACCEPTED', createdAt },
        { direction: 'OUTBOUND', ministry: 'MLVT', transactionId: 'MOCK-MLVT-1', recordReference: 'MOCK-RET-1', fields: ['recordId', 'returnDate', 'address.communeCode'], outcome: 'FAILED', createdAt },
        { direction: 'OUTBOUND', ministry: 'IDPOOR', transactionId: 'MOCK-IDPOOR-1', recordReference: 'MOCK-HH-1', fields: ['householdId', 'assessment.status'], outcome: 'SENT', createdAt },
        { direction: 'INBOUND', ministry: 'MLVT', transactionId: 'MOCK-INTAKE-1', recordReference: 'MOCK-RET-1', fields: ['recordId', 'returnDate'], outcome: 'ACCEPTED', createdAt },
      ],
    }
    addJob(db, 'SEND_SUBMISSION', 1, 'FAILED', 'Upstream request timed out')
    addJob(db, 'MATCH_RETURNEE', 1, 'SUCCEEDED')
  }
  return db.oversight
}

function oversightDashboard(): OversightDashboard {
  const { submissions } = oversightData()
  const count = (...statuses: ReferralStatus[]) => db.referrals.filter((row) => statuses.includes(row.status)).length
  return {
    returneesReceived: dataset.mlvt_returnees.length,
    householdsReceived: dataset.idpoor_household_statuses.length,
    returneesWithoutTicket: dataset.mlvt_returnees.length - db.events.filter((event) => event.referralId != null).length,
    ticketsByStatus: {
      PENDING: count('PENDING_REVIEW'), IN_PROGRESS: count('IN_ASSESSMENT'),
      ON_HOLD: count('VERIFICATION_REQUIRED', 'FOLLOW_UP_REQUIRED'), COMPLETED: count('RESOLVED', 'REJECTED'),
    },
    waitingForAdmin: {
      MISSING_NATIONAL_ID: 0, MISSING_LOCATION: 0,
      UNKNOWN_COMMUNE: dataset.mlvt_returnees.filter((row) => !communes.has(row.commune_code ?? '')).length,
      NO_OFFICER_FOR_COMMUNE: db.referrals.filter((row) => row.officerId == null && !isClosed(row.status)).length,
      RETURNED_BY_OFFICER: 0,
    },
    visitsCompleted: 0,
    averageDaysFromReturnToVisit: null,
    sentToMinistries: submissions.filter(({ summary }) => summary.status === 'SENT').length,
    failedToSend: submissions.filter(({ summary }) => summary.status === 'FAILED').length,
  }
}

function mockOfficerStats(officerId: number): OfficerStats {
  const own = db.referrals.filter(({ officerId: assigned }) => assigned === officerId)
  const closed = own.filter(({ status }) => isClosed(status))
  const open = own.filter(({ status }) => !isClosed(status))
  const outcomes: Record<string, number> = {}
  const day = 86_400_000
  const phnomPenh = 7 * 60 * 60 * 1000
  const today = new Date(Date.now() + phnomPenh)
  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()
  const monthStart = Date.UTC(year, month, 1) - phnomPenh
  const weekStart = Date.UTC(year, month, today.getUTCDate() - ((today.getUTCDay() + 6) % 7)) - phnomPenh
  const withDates = closed.filter(({ resolvedAt }) => resolvedAt != null)
  for (const { resolutionReason } of closed) {
    if (resolutionReason) outcomes[resolutionReason] = (outcomes[resolutionReason] ?? 0) + 1
  }
  const completedIds = new Set(closed.map(({ id }) => id))
  const sentToMinistries = { MLVT: 0, IDPOOR: 0 }
  for (const { taskId, summary } of oversightData().submissions) {
    if (completedIds.has(taskId) && summary.status === 'SENT') sentToMinistries[summary.ministry] += 1
  }
  return {
    openTasks: open.length,
    tasksByStatus: {
      PENDING: open.filter(({ status }) => status === 'PENDING_REVIEW').length,
      IN_PROGRESS: open.filter(({ status }) => status === 'IN_ASSESSMENT').length,
      ON_HOLD: open.filter(({ status }) => status === 'VERIFICATION_REQUIRED' || status === 'FOLLOW_UP_REQUIRED').length,
      COMPLETED: closed.length,
    },
    completedThisWeek: withDates.filter(({ resolvedAt }) => Date.parse(resolvedAt!) >= weekStart).length,
    completedThisMonth: withDates.filter(({ resolvedAt }) => Date.parse(resolvedAt!) >= monthStart).length,
    completedTotal: closed.length,
    outcomes,
    averageDaysToComplete: withDates.length ? withDates.reduce((sum, row) => sum + Math.max(0, Date.parse(row.resolvedAt!) - Date.parse(row.createdAt)), 0) / withDates.length / day : null,
    oldestOpenTaskDays: open.length ? Math.max(0, Math.floor((Date.now() - Math.min(...open.map(({ createdAt }) => Date.parse(createdAt)))) / day)) : null,
    sentToMinistries,
  }
}

function oversightPage<T>(rows: T[], query: Query) {
  const page = Math.max(1, Number(query.page) || 1)
  const size = Math.min(100, Math.max(1, Number(query.per_page) || 20))
  const response = ok(rows.slice((page - 1) * size, page * size))
  return { ...response, body: { ...response.body, meta: { current_page: page, per_page: size, last_page: Math.max(1, Math.ceil(rows.length / size)), total: rows.length } } }
}

export async function handle(method: string, path: string, query: Query, body: Body, token: string | null) {
  await new Promise((r) => setTimeout(r, 150 + Math.random() * 250)) // feel like a network
  try {
    // Multipart bodies arrive as { field: File | string }: read files up front, the router is synchronous.
    if (body) {
      for (const [key, value] of Object.entries(body)) {
        if (value instanceof File) body[key] = await readUpload(value)
      }
    }
    return route(method, path, query, body, token)
  } catch (err) {
    if (err instanceof MockError) {
      return { status: ERRORS[err.code][0], body: { status: 'ERROR', code: err.code, message: err.message, data: null, errors: err.errors } }
    }
    console.error('[mock]', err)
    return { status: 500, body: { status: 'ERROR', code: 'INTERNAL_ERROR', message: 'Unexpected server error', data: null, errors: [] } }
  } finally {
    save() // also on errors, so DENIED/FAILED audit rows persist
  }
}

async function readUpload(file: File): Promise<UploadedFile> {
  // Don't read huge files into memory just to reject them.
  if (file.size > EVIDENCE.maxBytes) return { name: file.name, type: file.type, size: file.size, dataUrl: '' }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  return { name: file.name, type: file.type, size: file.size, dataUrl }
}

/** GET /referrals/{id}/evidence/{evidenceId}/file: the raw image, not an envelope. */
export async function handleBlob(path: string, token: string | null): Promise<{ status: number; blob?: Blob }> {
  await new Promise((r) => setTimeout(r, 80 + Math.random() * 150))
  try {
    const match = path.match(/^\/referrals\/(\d+)\/evidence\/(\d+)\/file$/)
    if (!match) return { status: 404 }
    const actor = userFromToken(token, 'mock-access-')
    if (!actor) return { status: 401 }
    if (actor.mustChangePassword) return { status: 403 }
    const perms = permissionsOf(actor.role)
    if (!perms.includes('REFERRAL_VIEW')) return { status: 403 }
    const ref = referralInScope(actor, perms, Number(match[1]), 'VIEW')
    const evidence = (ref.evidence ?? []).find((e) => e.id === Number(match[2]))
    const dataUrl = evidence && readEvidenceFile(evidence.id)
    if (!dataUrl) return { status: 404 }
    return { status: 200, blob: await (await fetch(dataUrl)).blob() }
  } catch (err) {
    if (err instanceof MockError) return { status: ERRORS[err.code][0] }
    throw err
  } finally {
    save()
  }
}

function route(method: string, path: string, query: Query, body: Body, token: string | null) {
  const m = (pattern: RegExp) => path.match(pattern)

  // ---- public auth ----
  if (method === 'POST' && path === '/auth/login') {
    const username = String(body?.username ?? '').trim()
    const password = String(body?.password ?? '')
    if (!username) throw invalid('username', 'must not be blank')
    if (!password) throw invalid('password', 'must not be blank')
    const u = db.users.find((x) => x.username === username)
    if (!u || u.password !== password) {
      audit(null, 'LOGIN', 'SESSION', username, null, 'FAILED')
      throw new MockError('INVALID_CREDENTIALS')
    }
    if (!u.active) {
      audit(u.id, 'LOGIN', 'SESSION', username, null, 'DENIED')
      throw new MockError('ACCOUNT_SUSPENDED')
    }
    audit(u.id, 'LOGIN', 'SESSION', `mock-session-${u.id}`, null, 'ALLOWED')
    const response: LoginResponse = { ...tokenFor(u), profile: communeUserDetail(u) }
    return ok(response, 'LOGGED_IN', 'Logged in')
  }
  if (method === 'POST' && path === '/auth/refresh') {
    const u = userFromToken(String(body?.refresh_token ?? ''), 'mock-refresh-')
    if (!u) throw new MockError('INVALID_REFRESH_TOKEN')
    return ok(tokenFor(u), 'TOKEN_REFRESHED', 'Access token refreshed')
  }
  if (method === 'POST' && path === '/auth/logout') {
    const u = userFromToken(String(body?.refresh_token ?? ''), 'mock-refresh-')
    if (u) audit(u.id, 'LOGOUT', 'SESSION', `mock-session-${u.id}`, null, 'ALLOWED')
    return ok(null, 'LOGGED_OUT', 'Logged out')
  }

  // ---- everything else needs a valid access token ----
  const actor = userFromToken(token, 'mock-access-')
  if (!actor) throw new MockError('UNAUTHENTICATED')
  if (method === 'GET' && path === '/auth/me') return ok(userDetail(actor))
  if (method === 'POST' && path === '/auth/password') {
    const currentPassword = String(body?.currentPassword ?? '')
    const password = String(body?.newPassword ?? '')
    if (!currentPassword.trim() || currentPassword.length > 72) {
      throw invalid('currentPassword', 'must be between 1 and 72 characters')
    }
    if (currentPassword !== actor.password) throw new MockError('CURRENT_PASSWORD_INCORRECT')
    if (!password.trim() || password.length < 8 || new TextEncoder().encode(password).length > 72) {
      throw invalid('newPassword', 'must be between 8 characters and 72 bytes')
    }
    if (password === actor.password) throw new MockError('PASSWORD_UNCHANGED')
    actor.password = password
    actor.mustChangePassword = false
    actor.sessionVersion = (actor.sessionVersion ?? 0) + 1
    audit(actor.id, 'UPDATE', 'USER', `${actor.id}:PASSWORD`, null, 'ALLOWED')
    const response: LoginResponse = { ...tokenFor(actor), profile: communeUserDetail(actor) }
    return ok(response, 'PASSWORD_CHANGED', 'Password changed')
  }
  if (actor.mustChangePassword) throw new MockError('PASSWORD_CHANGE_REQUIRED')
  const perms = permissionsOf(actor.role)
  const needed = requiredPermission(method, path)
  if (needed && !perms.includes(needed)) throw new MockError('FORBIDDEN')
  const reveal = perms.includes('PERSON_DATA_VIEW')

  if (method === 'GET' && path === '/dashboard/me') return ok(mockOfficerStats(actor.id))

  // ---- geography ----
  const perPage = Number(query.per_page ?? 100)
  const geographyPage = (locations: Area[]) => ok(locations.map(area).sort(byName).slice(0, perPage))
  if (method === 'GET' && path === '/provinces') return geographyPage([...provinces.values()])
  if (method === 'GET' && path === '/districts') {
    const provinceCode = query['filter[provinceCode]']
    return geographyPage([...districts.values()].filter((district) => district.provinceCode === provinceCode))
  }
  if (method === 'GET' && path === '/communes') {
    const districtCode = query['filter[districtCode]']
    return geographyPage([...communes.values()].filter((commune) => commune.districtCode === districtCode))
  }
  if (method === 'GET' && path === '/villages') {
    const communeCode = query['filter[communeCode]']
    if (!communeCode || !/^\d{6}$/.test(communeCode)) throw invalid('filter[communeCode]', 'must be a valid commune code')
    return ok([...villages.values()].filter((village) => village.communeCode === communeCode && village.status === 'VALID').map(area).sort(byName))
  }
  if (method === 'GET' && path === '/geography/provinces') return ok([...provinces.values()].map(area).sort(byName))
  let g = m(/^\/geography\/provinces\/(\d{2})\/districts$/)
  if (method === 'GET' && g) {
    if (!provinces.has(g[1])) throw new MockError('PROVINCE_NOT_FOUND')
    return ok([...districts.values()].filter((d) => d.provinceCode === g![1]).map(area).sort(byName))
  }
  g = m(/^\/geography\/districts\/(\d{4})\/communes$/)
  if (method === 'GET' && g) {
    if (!districts.has(g[1])) throw new MockError('DISTRICT_NOT_FOUND')
    return ok([...communes.values()].filter((c) => c.districtCode === g![1]).map(area).sort(byName))
  }
  g = m(/^\/geography\/communes\/(\d{6})\/villages$/)
  if (method === 'GET' && g) {
    if (!communes.has(g[1])) throw new MockError('COMMUNE_NOT_FOUND')
    return ok([...villages.values()].filter((v) => v.communeCode === g![1]).map(villageArea).sort(byName))
  }
  if (path.startsWith('/geography/')) throw invalid('path', 'must match the location code format')

  // ---- referrals ----
  if (method === 'GET' && path === '/referrals') {
    const { status, communeCode, districtCode } = query
    const page = Number(query.page ?? 0)
    const size = Number(query.size ?? 20)
    if (communeCode && !/^\d{6}$/.test(communeCode)) throw invalid('communeCode', 'must match "^[0-9]{6}$"')
    if (districtCode && !/^\d{4}$/.test(districtCode)) throw invalid('districtCode', 'must match "^[0-9]{4}$"')
    if (size < 1 || size > 100) throw invalid('size', 'must be between 1 and 100')
    let rows = db.referrals
    if (!perms.includes('REFERRAL_VIEW_ALL')) {
      const scope = scopeOf(actor.id)
      if (communeCode && !scope.communeCodes.has(communeCode)) {
        audit(actor.id, 'LIST', 'REFERRAL', null, communeCode, 'DENIED')
        throw new MockError('LOCATION_OUT_OF_SCOPE')
      }
      rows = rows.filter((r) => scope.covers(r.communeCode, r.villageId))
    }
    audit(actor.id, 'LIST', 'REFERRAL', null, communeCode ?? null, 'ALLOWED')
    rows = rows
      .filter((r) => !status || r.status === status)
      .filter((r) => !communeCode || r.communeCode === communeCode)
      .filter((r) => !districtCode || r.communeCode.startsWith(districtCode))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.referralNumber.localeCompare(a.referralNumber))
    return ok({
      items: rows.slice(page * size, (page + 1) * size).map((r) => summary(r, reveal)),
      page,
      size,
      totalItems: rows.length,
    })
  }
  if (method === 'GET' && path === '/referrals/stats') return ok(referralStats(actor, perms, query))

  let r = m(/^\/referrals\/(\d+)$/)
  if (method === 'GET' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'VIEW')
    audit(actor.id, 'VIEW', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    return ok(detail(ref, reveal))
  }

  // ---- referral workflow (proposed) ----
  r = m(/^\/referrals\/(\d+)\/status$/)
  if (method === 'POST' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'UPDATE')
    const target = body?.status as ReferralStatus
    const remarks = optionalRemarks(body?.remarks)
    const reason = (body?.resolutionReason ?? null) as ResolutionReason | null
    if (!REFERRAL_STATUSES.includes(target)) throw invalid('status', 'must not be null')
    if (isClosed(ref.status)) throw new MockError('REFERRAL_CLOSED')
    if (!canTransition(ref.status, target)) throw new MockError('INVALID_STATUS_TRANSITION')
    const allowedReasons = RESOLUTION_REASONS_FOR[target]
    if (allowedReasons && !reason) throw invalid('resolutionReason', `is required when moving to ${target}`)
    if (allowedReasons && !allowedReasons.includes(reason!))
      throw invalid('resolutionReason', `must be one of ${allowedReasons.join(', ')}`)
    if (!allowedReasons && reason) throw invalid('resolutionReason', `must be empty unless resolving or rejecting`)
    if (REMARKS_REQUIRED.has(target) && !remarks) throw invalid('remarks', `must not be blank when moving to ${target}`)
    if (target === 'RESOLVED' && reason && EVIDENCE_REQUIRED_FOR.has(reason) && !(ref.evidence ?? []).length)
      throw new MockError('EVIDENCE_REQUIRED')
    const ts = now()
    ref.history.push({ action: 'STATUS_CHANGED', previousStatus: ref.status, newStatus: target, remarks, performedBy: actor.id, createdAt: ts })
    ref.status = target
    ref.updatedAt = ts
    if (isClosed(target)) {
      ref.resolutionReason = reason
      ref.resolvedAt = ts
    }
    audit(actor.id, 'UPDATE', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    return ok(detail(ref, reveal), 'REFERRAL_STATUS_CHANGED', 'Referral status changed')
  }
  r = m(/^\/referrals\/(\d+)\/assignment$/)
  if (method === 'PUT' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'ASSIGN')
    const remarks = optionalRemarks(body?.remarks)
    if (body?.officerId !== null && typeof body?.officerId !== 'number') throw invalid('officerId', 'must be a user id or null')
    const officerId = body.officerId as number | null
    if (isClosed(ref.status)) throw new MockError('REFERRAL_CLOSED')
    if (ref.villageId == null) throw new MockError('REFERRAL_HAS_NO_VILLAGE')
    if (officerId !== null) {
      const officer = db.users.find((u) => u.id === officerId)
      if (!officer) throw new MockError('USER_NOT_FOUND')
      if (officer.role !== 'OFFICER' || !officer.active) throw new MockError('NOT_AN_OFFICER')
      if (!db.officerVillages.some((ov) => ov.officerId === officerId && ov.villageId === ref.villageId))
        throw new MockError('OFFICER_NOT_IN_VILLAGE')
    }
    if (officerId !== ref.officerId) {
      const ts = now()
      const who = officerSummary(officerId)?.fullName
      ref.history.push({
        action: 'ASSIGNED',
        previousStatus: null,
        newStatus: null,
        remarks: [who ? `Assigned to ${who}` : 'Unassigned', remarks].filter(Boolean).join(': '),
        performedBy: actor.id,
        createdAt: ts,
      })
      ref.officerId = officerId
      ref.updatedAt = ts
      audit(actor.id, 'ASSIGN', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    }
    return ok(detail(ref, reveal), 'REFERRAL_ASSIGNED', 'Referral assignment updated')
  }
  r = m(/^\/referrals\/(\d+)\/comments$/)
  if (method === 'POST' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'UPDATE')
    const remarks = optionalRemarks(body?.remarks)
    if (!remarks) throw invalid('remarks', 'must not be blank')
    ref.history.push({ action: 'COMMENTED', previousStatus: null, newStatus: null, remarks, performedBy: actor.id, createdAt: now() })
    audit(actor.id, 'UPDATE', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    return { ...ok(detail(ref, reveal), 'REFERRAL_COMMENTED', 'Comment added'), status: 201 }
  }
  r = m(/^\/referrals\/(\d+)\/evidence$/)
  if (method === 'POST' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'UPDATE')
    const file = body?.file as UploadedFile | undefined
    if (!file || typeof file !== 'object' || !('dataUrl' in file)) throw invalid('file', 'must not be empty')
    const caption = body?.caption == null ? null : String(body.caption).trim() || null
    if (caption && caption.length > EVIDENCE.captionMax) throw invalid('caption', `size must be at most ${EVIDENCE.captionMax}`)
    if (!canEditEvidence(ref.status)) throw new MockError('REFERRAL_CLOSED')
    if (file.size === 0) throw invalid('file', 'must not be empty')
    if (file.size > EVIDENCE.maxBytes) throw new MockError('FILE_TOO_LARGE')
    // Trust the bytes, not the declared type (the backend should sniff magic numbers too).
    const sniffed = file.dataUrl.match(/^data:([^;,]+)/)?.[1] ?? ''
    if (!EVIDENCE.contentTypes.includes(file.type) || !EVIDENCE.contentTypes.includes(sniffed))
      throw new MockError('UNSUPPORTED_MEDIA_TYPE')
    ref.evidence ??= []
    if (ref.evidence.length >= EVIDENCE.maxPerReferral) throw new MockError('EVIDENCE_LIMIT_REACHED')
    const ts = now()
    const row: EvidenceRow = {
      id: (db.seq.evidence = (db.seq.evidence ?? 0) + 1),
      fileName: file.name.slice(0, 255) || 'photo.jpg',
      contentType: file.type,
      sizeBytes: file.size,
      caption,
      uploadedBy: actor.id,
      uploadedAt: ts,
    }
    storeEvidenceFile(row.id, file.dataUrl)
    ref.evidence.push(row)
    ref.history.push({ action: 'EVIDENCE_ADDED', previousStatus: null, newStatus: null, remarks: caption ? `${row.fileName}: ${caption}` : row.fileName, performedBy: actor.id, createdAt: ts })
    ref.updatedAt = ts
    audit(actor.id, 'UPDATE', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    return { ...ok(detail(ref, reveal), 'REFERRAL_EVIDENCE_ADDED', 'Evidence added'), status: 201 }
  }
  r = m(/^\/referrals\/(\d+)\/evidence\/(\d+)$/)
  if (method === 'DELETE' && r) {
    const ref = referralInScope(actor, perms, Number(r[1]), 'UPDATE')
    const row = (ref.evidence ?? []).find((e) => e.id === Number(r![2]))
    if (!row) throw new MockError('EVIDENCE_NOT_FOUND')
    if (!canEditEvidence(ref.status)) throw new MockError('REFERRAL_CLOSED')
    if (row.uploadedBy !== actor.id && !perms.includes('REFERRAL_ASSIGN')) throw new MockError('EVIDENCE_NOT_YOURS')
    const ts = now()
    ref.evidence = ref.evidence!.filter((e) => e.id !== row.id)
    dropEvidenceFile(row.id)
    ref.history.push({ action: 'EVIDENCE_REMOVED', previousStatus: null, newStatus: null, remarks: row.fileName, performedBy: actor.id, createdAt: ts })
    ref.updatedAt = ts
    audit(actor.id, 'UPDATE', 'REFERRAL', String(ref.id), ref.communeCode, 'ALLOWED', ref.villageId)
    return ok(detail(ref, reveal), 'REFERRAL_EVIDENCE_REMOVED', 'Evidence removed')
  }

  // ---- users ----
  if (method === 'GET' && path === '/roles') {
    return ok((['SUPER_ADMIN', 'ADMIN', 'OFFICER'] as const).map((role) => ({
      role, permissions: taskPermissions(role), assignable: canManage(actor.role, role),
    })))
  }
  if (method === 'GET' && path === '/users') {
    const role = query['filter[role]']
    const active = query['filter[active]']
    const sort = query.sort === 'fullName' || query.sort === 'role' || query.sort === 'createdAt' ? query.sort : 'username'
    const page = Math.max(1, Number(query.page) || 1)
    const size = Math.min(100, Math.max(1, Number(query.per_page) || 100))
    const users = db.users.filter((user) => (!role || user.role === role) && (!active || String(user.active) === active))
      .sort((left, right) => left[sort].localeCompare(right[sort]) || left.id - right.id)
    const response = ok(users.slice((page - 1) * size, page * size).map(userResponse))
    return { ...response, body: { ...response.body, meta: { current_page: page, last_page: Math.ceil(users.length / size), total: users.length } } }
  }
  if (method === 'GET' && path === '/admin/users') {
    return ok(
      db.users
        .filter((u) => !query.role || u.role === query.role)
        .sort((a, b) => a.id - b.id)
        .map(userResponse),
    )
  }
  if (method === 'POST' && (path === '/users' || path === '/admin/users')) {
    const legacy = path === '/admin/users'
    const username = String(body?.username ?? '')
    const fullName = String(body?.fullName ?? '').trim()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const suppliedPassword = String(body?.password ?? '')
    const role = body?.role as Role
    if (!/^[a-z0-9._-]{3,64}$/.test(username)) throw invalid('username', 'must match "^[a-z0-9._-]{3,64}$"')
    if (!fullName || fullName.length > 120) throw invalid('fullName', 'size must be between 1 and 120')
    if (legacy) {
      if (suppliedPassword.length < 8 || suppliedPassword.length > 72) throw invalid('password', 'size must be between 8 and 72')
    } else if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) {
      throw invalid('email', 'Enter a valid email address')
    }
    if (!['SUPER_ADMIN', 'ADMIN', 'OFFICER'].includes(role)) throw invalid('role', 'must not be null')
    if (!canManage(actor.role, role)) {
      audit(actor.id, 'CREATE', 'USER', username, null, 'DENIED')
      throw new MockError('ROLE_NOT_ALLOWED')
    }
    if (db.users.some((u) => u.username === username)) throw new MockError('USERNAME_TAKEN')
    if (!legacy && db.users.some((user) => userResponse(user).email === email)) throw new MockError('EMAIL_TAKEN')
    const password = legacy ? suppliedPassword : Array.from(crypto.getRandomValues(new Uint8Array(6)),
      (byte) => byte.toString(16).padStart(2, '0')).join('')
    const user: UserRow = {
      id: ++db.seq.user, username, fullName, email: legacy ? undefined : email, password, role, active: true,
      createdAt: now(), mustChangePassword: !legacy,
    }
    db.users.push(user)
    audit(actor.id, 'CREATE', 'USER', String(user.id), null, 'ALLOWED')
    const result = legacy ? userResponse(user) : { account: communeUserDetail(user), temporaryPassword: password }
    return ok(result, 'USER_CREATED', 'User created', 201)
  }
  r = m(/^\/users\/(\d+)$/)
  if (r && (method === 'GET' || method === 'PATCH')) {
    const u = db.users.find((user) => user.id === Number(r![1]))
    if (!u) throw new MockError('USER_NOT_FOUND')
    if (method === 'GET') return ok(communeUserDetail(u))
    if (u.id === actor.id || !canManage(actor.role, u.role)) throw new MockError('ROLE_NOT_ALLOWED')
    const { fullName, email, role, active, communeCodes } = body ?? {}
    if ([fullName, email, role, active, communeCodes].every((value) => value === undefined)) {
      throw invalid('user', 'Send at least one field')
    }
    if (fullName !== undefined && (typeof fullName !== 'string' || !fullName.trim() || fullName.length > 120)) {
      throw invalid('fullName', 'Enter a name up to 120 characters')
    }
    if (email !== undefined && (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email))) {
      throw invalid('email', 'Enter a valid email address')
    }
    if (typeof email === 'string' && db.users.some((account) => account.id !== u.id && userResponse(account).email === email.toLowerCase())) {
      throw new MockError('EMAIL_TAKEN')
    }
    if (role !== undefined && role !== 'ADMIN' && role !== 'OFFICER' && role !== 'SUPER_ADMIN') {
      throw invalid('role', 'Choose a valid role')
    }
    const nextRole = role ?? u.role
    if (nextRole !== u.role) {
      if (actor.role !== 'SUPER_ADMIN' || !canManage(actor.role, nextRole)) throw new MockError('ROLE_NOT_ALLOWED')
      if (u.role === 'OFFICER' && db.referrals.some((task) => task.officerId === u.id && !isClosed(task.status))) {
        throw new MockError('OFFICER_HAS_OPEN_TASKS')
      }
    }
    if (active !== undefined && typeof active !== 'boolean') throw invalid('active', 'must be a boolean')
    if (communeCodes !== undefined) {
      if (!Array.isArray(communeCodes) || communeCodes.length > 200 || communeCodes.some((code) => typeof code !== 'string' || !/^\d{6}$/.test(code))) {
        throw invalid('communeCodes', 'Choose valid commune codes')
      }
      if (nextRole !== 'OFFICER' || (!u.active && active !== true)) throw new MockError('NOT_AN_OFFICER')
      if (communeCodes.some((code) => !communes.has(code))) throw new MockError('COMMUNE_NOT_FOUND')
    }

    if (typeof fullName === 'string') u.fullName = fullName.trim()
    if (typeof email === 'string') u.email = email.toLowerCase()
    if (u.role === 'OFFICER' && nextRole === 'ADMIN') {
      db.officerVillages = db.officerVillages.filter((assignment) => assignment.officerId !== u.id)
    }
    u.role = nextRole
    if (active === true) changeMockSuspension(u, false)
    if (Array.isArray(communeCodes)) {
      const requested = new Set<string>(communeCodes)
      const removed = new Set([...scopeOf(u.id).communeCodes].filter((code) => !requested.has(code)))
      db.officerVillages = db.officerVillages.filter((assignment) =>
        assignment.officerId !== u.id || !removed.has(villages.get(assignment.villageId)!.communeCode))
      for (const village of villages.values()) {
        if (requested.has(village.communeCode)) assignVillage(actor.id, u.id, village.id)
      }
      reassignOpenTasks(removed, u.id)
      reassignOpenTasks(requested, null)
    }
    if (active === false) changeMockSuspension(u, true)
    audit(actor.id, 'UPDATE', 'USER', String(u.id), null, 'ALLOWED')
    return ok(communeUserDetail(u), 'USER_UPDATED', 'User updated')
  }
  r = m(/^\/users\/(\d+)\/(suspend|unsuspend)$/)
  if (r && method === 'POST') {
    const user = db.users.find(({ id }) => id === Number(r![1]))
    if (!user) throw new MockError('USER_NOT_FOUND')
    if (user.id === actor.id || !canManage(actor.role, user.role)) throw new MockError('ROLE_NOT_ALLOWED')
    const suspend = r[2] === 'suspend'
    if (suspend === !user.active) throw new MockError(suspend ? 'USER_ALREADY_SUSPENDED' : 'USER_NOT_SUSPENDED')
    const reason = suspend ? body?.reason : undefined
    if (reason != null && (typeof reason !== 'string' || reason.length > 500)) throw invalid('reason', 'Use at most 500 characters')
    const counts = changeMockSuspension(user, suspend, typeof reason === 'string' ? reason.trim() || null : null)
    audit(actor.id, 'UPDATE', 'USER', String(user.id), null, 'ALLOWED')
    return ok({ user: communeUserDetail(user), ...counts }, suspend ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED')
  }
  r = m(/^\/users\/(\d+)\/transfer$/)
  if (r && method === 'POST') {
    const fromId = Number(r[1])
    const toId = body?.toOfficerId
    if (typeof toId !== 'number' || !Number.isSafeInteger(toId) || toId <= 0) throw invalid('toOfficerId', 'Choose a replacement officer')
    if (fromId === toId) throw new MockError('TRANSFER_TO_SAME_OFFICER')
    const from = targetOfficer(actor, fromId)
    const to = targetOfficer(actor, toId)
    if (!to.active) throw new MockError('NOT_AN_OFFICER')
    const scope = scopeOf(fromId).communeCodes
    for (const village of villages.values()) {
      if (scope.has(village.communeCode)) assignVillage(actor.id, toId, village.id)
    }
    const open = db.referrals.filter((task) => task.officerId === fromId && !isClosed(task.status))
    for (const task of open) task.officerId = toId
    const reason = `Handed over to ${to.fullName}`
    changeMockSuspension(from, true, reason)
    from.suspendedAt ??= now()
    from.suspensionReason = reason
    db.officerVillages = db.officerVillages.filter((assignment) => assignment.officerId !== fromId)
    reassignOpenTasks(scope, null)
    audit(actor.id, 'ASSIGN', 'USER', `${fromId}:TRANSFER:${toId}`, null, 'ALLOWED')
    return ok({
      from: userResponse(from), to: userResponse(to), communeCodes: [...scope].sort(), tasksTransferred: open.length,
    }, 'OFFICER_TRANSFERRED', 'Communes and open tasks handed over')
  }
  r = m(/^\/users\/(\d+)\/password$/)
  if (r && method === 'PUT') {
    const u = db.users.find((user) => user.id === Number(r![1]))
    if (!u) throw new MockError('USER_NOT_FOUND')
    if (!canManage(actor.role, u.role)) throw new MockError('ROLE_NOT_ALLOWED')
    const bytes = crypto.getRandomValues(new Uint8Array(24))
    const temporaryPassword = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    u.password = temporaryPassword
    u.mustChangePassword = true
    u.sessionVersion = (u.sessionVersion ?? 0) + 1
    audit(actor.id, 'UPDATE', 'USER', `${u.id}:PASSWORD`, null, 'ALLOWED')
    return ok({ account: communeUserDetail(u), temporaryPassword }, 'PASSWORD_RESET', 'Temporary password generated')
  }
  r = m(/^\/users\/(\d+)\/communes(?:\/(\d{6}))?$/)
  if (r && (method === 'PUT' || method === 'POST' || method === 'DELETE')) {
    const u = targetOfficer(actor, Number(r[1]))
    if (!u.active) throw new MockError('NOT_AN_OFFICER')
    const current = scopeOf(u.id).communeCodes
    const codes = method === 'DELETE' ? [r[2]] : body?.communeCodes
    if (!Array.isArray(codes)) throw invalid('communeCodes', 'must be an array')
    if (codes.some((code) => !communes.has(code))) throw new MockError('COMMUNE_NOT_FOUND')
    const requested = new Set<string>(codes)
    const removed = method === 'DELETE' ? requested : new Set([...current].filter((code) => method === 'PUT' && !requested.has(code)))
    db.officerVillages = db.officerVillages.filter((assignment) =>
      assignment.officerId !== u.id || !removed.has(villages.get(assignment.villageId)!.communeCode))
    if (method !== 'DELETE') {
      for (const village of villages.values()) {
        if (requested.has(village.communeCode)) assignVillage(actor.id, u.id, village.id)
      }
      reassignOpenTasks(requested, null)
    }
    reassignOpenTasks(removed, u.id)
    const result = method === 'DELETE' ? ['COMMUNE_REVOKED', 'Commune revoked']
      : method === 'PUT' ? ['COMMUNES_REPLACED', 'Communes replaced'] : ['COMMUNES_ASSIGNED', 'Communes assigned']
    return ok(communeUserDetail(u), ...result)
  }
  if (method === 'GET' && path === '/commune-assignments') {
    const districtCode = query['filter[districtCode]']
    const provinceCode = query['filter[provinceCode]']
    return ok([...communes.values()]
      .filter((commune) => (!districtCode || commune.districtCode === districtCode) &&
        (!provinceCode || districts.get(commune.districtCode)?.provinceCode === provinceCode))
      .sort(byName)
      .map((commune) => {
        const tasks = db.referrals.filter((task) => task.communeCode === commune.code && !isClosed(task.status))
        const officers = db.users.filter((user) => user.active && scopeOf(user.id).communeCodes.has(commune.code))
          .map((user) => ({ ...officerSummary(user.id)!, openTasks: tasks.filter((task) => task.officerId === user.id).length }))
        return { commune: area(commune), officers, openTasks: tasks.length }
      }))
  }
  r = m(/^\/admin\/users\/(\d+)$/)
  if (method === 'GET' && r) {
    const u = db.users.find((x) => x.id === Number(r![1]))
    if (!u) throw new MockError('USER_NOT_FOUND')
    return ok(userDetail(u))
  }
  r = m(/^\/admin\/users\/(\d+)\/status$/)
  if (method === 'PATCH' && r) {
    const u = db.users.find((x) => x.id === Number(r![1]))
    if (!u) throw new MockError('USER_NOT_FOUND')
    if (!canManage(actor.role, u.role)) throw new MockError('ROLE_NOT_ALLOWED')
    if (typeof body?.active !== 'boolean') throw invalid('active', 'must not be null')
    u.active = body.active
    audit(actor.id, 'UPDATE', 'USER', String(u.id), null, 'ALLOWED')
    return ok(userDetail(u))
  }
  r = m(/^\/admin\/users\/(\d+)\/villages$/)
  if (method === 'POST' && r) {
    const u = targetOfficer(actor, Number(r[1]))
    const ids = (body?.villageIds as number[] | undefined) ?? []
    if (ids.length === 0) throw invalid('villageIds', 'must not be empty')
    if (ids.some((id) => !villages.has(id))) throw new MockError('VILLAGE_NOT_FOUND')
    ids.forEach((id) => assignVillage(actor.id, u.id, id))
    return ok(userDetail(u), 'VILLAGES_ASSIGNED', 'Villages assigned')
  }
  if (method === 'PUT' && r) {
    const u = targetOfficer(actor, Number(r[1]))
    const communeCode = query.communeCode
    if (!/^\d{6}$/.test(communeCode ?? '')) throw invalid('communeCode', 'must match "^[0-9]{6}$"')
    if (!communes.has(communeCode)) throw new MockError('COMMUNE_NOT_FOUND')
    const ids = (body?.villageIds as number[] | undefined) ?? []
    if (ids.some((id) => villages.get(id)?.communeCode !== communeCode)) throw new MockError('VILLAGE_OUTSIDE_COMMUNE')
    db.officerVillages
      .filter((ov) => ov.officerId === u.id && villages.get(ov.villageId)!.communeCode === communeCode && !ids.includes(ov.villageId))
      .forEach((ov) => revokeVillage(actor.id, u.id, ov.villageId))
    ids.forEach((id) => assignVillage(actor.id, u.id, id))
    return ok(userDetail(u), 'VILLAGES_REPLACED', 'Villages in commune replaced')
  }
  r = m(/^\/admin\/users\/(\d+)\/villages\/(\d+)$/)
  if (method === 'DELETE' && r) {
    const u = targetOfficer(actor, Number(r[1]))
    const villageId = Number(r[2])
    if (!db.officerVillages.some((ov) => ov.officerId === u.id && ov.villageId === villageId)) throw new MockError('VILLAGE_NOT_FOUND')
    revokeVillage(actor.id, u.id, villageId)
    return ok(userDetail(u), 'VILLAGE_REVOKED', 'Village revoked')
  }
  r = m(/^\/admin\/users\/(\d+)\/communes$/)
  if (method === 'POST' && r) {
    const u = targetOfficer(actor, Number(r[1]))
    const codes = (body?.communeCodes as string[] | undefined) ?? []
    if (codes.length === 0) throw invalid('communeCodes', 'must not be empty')
    if (codes.some((c) => !communes.has(c))) throw new MockError('COMMUNE_NOT_FOUND')
    ;[...villages.values()].filter((v) => codes.includes(v.communeCode)).forEach((v) => assignVillage(actor.id, u.id, v.id))
    return ok(userDetail(u), 'VILLAGES_ASSIGNED', 'Every village in the communes assigned')
  }
  if (method === 'GET' && path === '/admin/village-assignments') {
    const communeCode = query.communeCode
    if (!/^\d{6}$/.test(communeCode ?? '')) throw invalid('communeCode', 'must match "^[0-9]{6}$"')
    if (!communes.has(communeCode)) throw new MockError('COMMUNE_NOT_FOUND')
    return ok(
      [...villages.values()]
        .filter((v) => v.communeCode === communeCode)
        .sort(byName)
        .map((v) => ({
          village: villageArea(v),
          officers: db.officerVillages.filter((ov) => ov.villageId === v.id).map((ov) => officerSummary(ov.officerId)!),
        })),
    )
  }

  // ---- sources ----
  if (method === 'GET' && path === '/admin/sources') return ok(sources())
  r = m(/^\/admin\/sources\/([A-Z_]+)\/sync$/)
  if (method === 'POST' && r) {
    const source = sources().find((s) => s.code === r![1])
    if (!source) throw new MockError('SOURCE_NOT_FOUND')
    if (source.mode !== 'PULL' && source.mode !== 'PULL_AND_PUSH') throw new MockError('PULL_NOT_SUPPORTED')
    const cps = db.checkpoints[source.code] ?? []
    // The real backend only queues jobs; the mock runs them instantly.
    cps.forEach((cp) => {
      cp.lastAttemptAt = now()
      cp.lastSuccessfulSync = now()
      cp.consecutiveFailures = 0
      cp.lastError = null
      addJob(db, 'SYNC_SOURCE', cp.id, 'SUCCEEDED')
    })
    ingest(db)
    audit(actor.id, 'UPDATE', 'SOURCE', source.code, null, 'ALLOWED')
    return { ...ok({ sourceCode: source.code, jobsQueued: cps.length }, 'SYNC_QUEUED', 'Sync queued'), status: 202 }
  }

  // ---- jobs ----
  if (method === 'GET' && path === '/dashboard') return ok(oversightDashboard())
  if (method === 'GET' && path === '/exchange-logs') {
    const filters = ['direction', 'ministry', 'outcome', 'transactionId', 'recordReference'] as const
    const { exchanges } = oversightData()
    return oversightPage(exchanges.filter((row) => filters.every((field) => !query['filter[' + field + ']'] || row[field] === query['filter[' + field + ']'])), query)
  }
  if (method === 'GET' && path === '/submissions') {
    const { submissions } = oversightData()
    const status = query['filter[status]']
    const ministry = query['filter[ministry]']
    const taskId = query['filter[taskId]']
    const rows = submissions.filter((row) => (!status || row.summary.status === status) &&
      (!ministry || row.summary.ministry === ministry) && (!taskId || row.taskId === Number(taskId)))
      .map(({ summary }) => summary)
    rows.sort((left, right) => query.sort === '-sentAt' ? (right.sentAt ?? '').localeCompare(left.sentAt ?? '') : right.id - left.id)
    return oversightPage(rows, query)
  }
  r = m(/^\/submissions\/(\d+)\/resend$/)
  if (method === 'POST' && r) {
    const { submissions } = oversightData()
    const submission = submissions.find(({ summary }) => summary.id === Number(r![1]))?.summary
    if (!submission) throw new MockError('SUBMISSION_NOT_FOUND')
    if (submission.status !== 'FAILED') throw new MockError('SUBMISSION_NOT_FAILED')
    submission.status = 'PENDING'
    submission.lastError = null
    addJob(db, 'SEND_SUBMISSION', submission.id, 'QUEUED')
    return ok(submission, 'SUBMISSION_QUEUED', 'Submission queued to be sent again')
  }
  if (method === 'GET' && path === '/jobs') {
    oversightData()
    const status = query['filter[status]']
    const type = query['filter[type]']
    const sort = query.sort === '-completedAt' ? 'completedAt' : 'createdAt'
    const rows = db.jobs.filter((job) => OVERSIGHT_JOB_TYPES.some((jobType) => jobType === job.type) && (!status || job.status === status) && (!type || job.type === type))
    rows.sort((left, right) => (right[sort] ?? '').localeCompare(left[sort] ?? '') || right.id - left.id)
    return oversightPage(rows, query)
  }
  if (method === 'GET' && path === '/admin/jobs') {
    const status = (query.status ?? 'FAILED') as JobStatus
    const limit = Number(query.limit ?? 50)
    if (limit < 1 || limit > 200) throw invalid('limit', 'must be between 1 and 200')
    return ok(
      db.jobs
        .filter((j) => j.status === status)
        .sort((a, b) => b.id - a.id)
        .slice(0, limit),
    )
  }
  r = m(/^\/(?:admin\/)?jobs\/(\d+)\/retry$/)
  if (method === 'POST' && r) {
    if (path.startsWith('/jobs/')) oversightData()
    const job = db.jobs.find((j) => j.id === Number(r![1]))
    if (!job) throw new MockError('JOB_NOT_FOUND')
    if (job.status !== 'FAILED') throw new MockError('JOB_NOT_FAILED')
    Object.assign(job, { status: 'QUEUED', attempts: 0, nextRunAt: now(), completedAt: null })
    audit(actor.id, 'RETRY', 'JOB', String(job.id), null, 'ALLOWED')
    return { ...ok(job, 'JOB_REQUEUED', 'Job queued for another run'), status: 202 }
  }

  // ---- audit log (proposed) ----
  if (method === 'GET' && path === '/admin/audit') {
    const page = Number(query.page ?? 0)
    const size = Number(query.size ?? 50)
    if (size < 1 || size > 200) throw invalid('size', 'must be between 1 and 200')
    const userId = query.userId ? Number(query.userId) : null
    const rows = db.audit
      .filter((a) => !query.action || a.action === query.action)
      .filter((a) => !query.resource || a.resource === query.resource)
      .filter((a) => !query.outcome || a.outcome === query.outcome)
      .filter((a) => userId == null || a.userId === userId)
      .sort((a, b) => b.id - a.id)
    return ok({
      items: rows.slice(page * size, (page + 1) * size).map(({ userId: uid, ...rest }) => ({ ...rest, actor: officerSummary(uid) })),
      page,
      size,
      totalItems: rows.length,
    })
  }

  throw new MockError('NOT_FOUND')
}

/** Loads a referral the actor may see; officers outside its villages get 404, like the backend's detail(). */
function referralInScope(actor: UserRow, perms: Permission[], id: number, action: AuditAction): ReferralRow {
  const ref = db.referrals.find((x) => x.id === id)
  if (!ref) throw new MockError('REFERRAL_NOT_FOUND')
  if (!perms.includes('REFERRAL_VIEW_ALL') && !scopeOf(actor.id).covers(ref.communeCode, ref.villageId)) {
    audit(actor.id, action, 'REFERRAL', String(id), ref.communeCode, 'DENIED', ref.villageId)
    throw new MockError('REFERRAL_NOT_FOUND') // backend hides existence, too
  }
  return ref
}

function optionalRemarks(value: unknown): string | null {
  if (value == null) return null
  if (typeof value !== 'string') throw invalid('remarks', 'must be text')
  const trimmed = value.trim()
  if (trimmed.length > REMARKS_MAX) throw invalid('remarks', `size must be at most ${REMARKS_MAX}`)
  return trimmed || null
}

/** GET /referrals/stats: same scope and location filters as the list. */
function referralStats(actor: UserRow, perms: Permission[], query: Query): ReferralStats {
  const { communeCode, districtCode } = query
  if (communeCode && !/^\d{6}$/.test(communeCode)) throw invalid('communeCode', 'must match "^[0-9]{6}$"')
  if (districtCode && !/^\d{4}$/.test(districtCode)) throw invalid('districtCode', 'must match "^[0-9]{4}$"')
  let rows = db.referrals
  if (!perms.includes('REFERRAL_VIEW_ALL')) {
    const scope = scopeOf(actor.id)
    if (communeCode && !scope.communeCodes.has(communeCode)) {
      audit(actor.id, 'LIST', 'REFERRAL', null, communeCode, 'DENIED')
      throw new MockError('LOCATION_OUT_OF_SCOPE')
    }
    rows = rows.filter((r) => scope.covers(r.communeCode, r.villageId))
  }
  rows = rows.filter((r) => !communeCode || r.communeCode === communeCode).filter((r) => !districtCode || r.communeCode.startsWith(districtCode))
  const open = rows.filter((r) => !isClosed(r.status))
  const count = <K extends string>(keys: readonly K[], list: ReferralRow[], key: (r: ReferralRow) => K) =>
    Object.fromEntries(keys.map((k) => [k, list.filter((r) => key(r) === k).length])) as Record<K, number>
  const TYPES: ReferralType[] = ['INITIAL_ASSESSMENT', 'REASSESSMENT', 'ASSISTANCE_REVIEW', 'MANUAL_VERIFICATION', 'DISCREPANCY_REVIEW']
  return {
    total: rows.length,
    open: open.length,
    unassigned: open.filter((r) => r.officerId == null).length,
    byStatus: count(REFERRAL_STATUSES, rows, (r) => r.status),
    byPriority: count(PRIORITIES, open, (r) => r.priority),
    byType: count(TYPES, open, (r) => r.type),
  }
}

// ---------------------------------------------------------------------------
// View builders (ReferralViews.java)
// ---------------------------------------------------------------------------
function summary(r: ReferralRow, reveal: boolean): ReferralSummary {
  const village = r.villageId ? villages.get(r.villageId) : undefined
  return {
    id: r.id,
    referralNumber: r.referralNumber,
    type: r.type,
    priority: r.priority,
    status: r.status,
    householdReference: reveal ? r.householdReference : mask(r.householdReference),
    location: communeLocation(r.communeCode),
    village: village ? villageArea(village) : null,
    assignedOfficer: officerSummary(r.officerId),
    createdAt: r.createdAt,
  }
}

function detail(r: ReferralRow, reveal: boolean): ReferralDetail {
  return {
    ...summary(r, reveal),
    reason: r.reason,
    recommendedAction: r.recommendedAction,
    ruleId: r.ruleId,
    ruleVersion: 1,
    baselineAssessmentReference: r.baselineAssessmentReference,
    baselineAssessmentDate: r.baselineAssessmentDate,
    resolutionReason: r.resolutionReason,
    updatedAt: r.updatedAt,
    resolvedAt: r.resolvedAt,
    personDataMasked: !reveal,
    events: db.events
      .filter((e) => e.referralId === r.id)
      .map((e) => ({
        sourceCode: 'MLVT',
        sourceReference: e.sourceReference,
        transactionId: e.transactionId,
        channel: 'SCHEDULED_PULL' as const,
        type: 'MIGRANT_RETURN' as const,
        employmentStatus: e.employmentStatus,
        eventDate: e.eventDate,
        personReference: reveal ? e.personReference : mask(e.personReference),
        personNameEn: reveal ? e.nameEn : maskName(e.nameEn),
        personNameKh: reveal ? e.nameKh : maskName(e.nameKh),
      })),
    history: r.history.map((h) => ({ ...h, performedBy: officerSummary(h.performedBy) })),
    evidence: (r.evidence ?? []).map((e) => ({ ...e, uploadedBy: officerSummary(e.uploadedBy) })),
  }
}

function sources(): SourceStatus[] {
  // Same rows as V11__seed_data_sources.sql
  const base = [
    ['COMMUNITY', 'Village chief community referrals', 'COMMUNITY', 'PUSH', null],
    ['DATAEF', 'DataEF public reference datasets', 'REFERENCE_PROVIDER', 'MANUAL', null],
    ['IDPOOR', 'Ministry of Planning IDPoor household status', 'VERIFICATION_PROVIDER', 'ON_DEMAND', 60],
    ['MLVT', 'Ministry of Labour and Vocational Training returnee registry', 'EVENT_PROVIDER', 'PULL_AND_PUSH', 30],
  ] as const
  return base.map(([code, name, kind, mode, interval]) => ({
    code,
    name,
    kind,
    mode,
    syncIntervalMinutes: interval,
    active: true,
    checkpoints: db.checkpoints[code] ?? [],
  }))
}
