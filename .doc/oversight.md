# PONLEU API: Admin: oversight

Dashboard, sends to the ministries, exchange log and background jobs.

- Base URL: `{{base_url}}`
- Auth for all endpoints: Bearer token `{{admin_token}}`
- Response envelope: `{ status, code, message, data, errors }`. List endpoints also return `meta` and `links`.

| #   | Name                 | Method | Endpoint                                                |
| --- | -------------------- | ------ | ------------------------------------------------------- |
| 1   | Dashboard            | GET    | `/dashboard`                                            |
| 2   | Failed sends         | GET    | `/submissions?filter[status]=FAILED`                    |
| 3   | Resend a failed send | POST   | `/submissions/{{submission_id}}/resend`                 |
| 4   | Exchange log         | GET    | `/exchange-logs?filter[direction]=OUTBOUND&per_page=10` |
| 5   | Failed jobs          | GET    | `/jobs?filter[status]=FAILED`                           |
| 6   | Retry a job          | POST   | `/jobs/999999/retry`                                    |

None of these endpoints has a request body.

---

## 1. Dashboard

`GET {{base_url}}/dashboard`

Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": {
    "returneesReceived": 24,
    "householdsReceived": 17,
    "returneesWithoutTicket": 4,
    "ticketsByStatus": {
      "PENDING": 17,
      "IN_PROGRESS": 0,
      "ON_HOLD": 0,
      "COMPLETED": 2
    },
    "waitingForAdmin": {
      "MISSING_NATIONAL_ID": 2,
      "MISSING_LOCATION": 1,
      "UNKNOWN_COMMUNE": 1,
      "NO_OFFICER_FOR_COMMUNE": 1,
      "RETURNED_BY_OFFICER": 1
    },
    "visitsCompleted": 1,
    "averageDaysFromReturnToVisit": 3.0,
    "sentToMinistries": 2,
    "failedToSend": 0
  },
  "errors": []
}
```

---

## 2. Failed sends

`GET {{base_url}}/submissions?filter[status]=FAILED`

Filters: status, ministry, taskId. Sort: createdAt, sentAt.
Request body: none.

Response `200 OK` (no failed sends in this example)

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 0,
    "last_page": 1,
    "from": null,
    "to": null
  },
  "links": {
    "first": "/api/v1/submissions?filter%5Bstatus%5D=FAILED&page=1",
    "last": "/api/v1/submissions?filter%5Bstatus%5D=FAILED&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 3. Resend a failed send

`POST {{base_url}}/submissions/{{submission_id}}/resend`

Only for a FAILED send. Otherwise it returns `409 SUBMISSION_NOT_FAILED`, as in this example.
Request body: none.

Response `409 Conflict` (SUBMISSION_NOT_FAILED)

```json
{
  "status": "ERROR",
  "code": "SUBMISSION_NOT_FAILED",
  "message": "Only a failed submission can be sent again",
  "data": null,
  "errors": []
}
```

---

## 4. Exchange log

`GET {{base_url}}/exchange-logs?filter[direction]=OUTBOUND&per_page=10`

Shows which fields crossed in and out. It lists names only, never values.
Filters: direction, ministry, outcome, transactionId, recordReference.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [
    {
      "direction": "OUTBOUND",
      "ministry": "MLVT",
      "transactionId": "PONLEU-MLVT-TSK-00000019",
      "recordReference": "RET901",
      "fields": [
        "recordId",
        "nationalId",
        "fullNameKh",
        "fullNameEn",
        "sex",
        "dateOfBirth",
        "phone",
        "returnDate",
        "returnFrom",
        "returnReason",
        "employmentStatus",
        "address.provinceCode",
        "address.districtCode",
        "address.communeCode",
        "address.villageCode",
        "address.addressText",
        "skills[].code",
        "skills[].yearsExperience",
        "updatedAt"
      ],
      "outcome": "SENT",
      "createdAt": "2026-12-08T15:37:27.159654Z"
    },
    {
      "direction": "OUTBOUND",
      "ministry": "IDPOOR",
      "transactionId": "PONLEU-IDPOOR-TSK-00000019",
      "recordReference": "HH901",
      "fields": [
        "householdId",
        "registrationStatus",
        "registrationUnit",
        "equityCard.status",
        "equityCard.level",
        "equityCard.expiresOn",
        "assessment.status",
        "assessment.reference",
        "assessment.lastAssessedOn",
        "address.provinceCode",
        "address.districtCode",
        "address.communeCode",
        "address.villageCode",
        "members[].nationalId",
        "members[].fullNameKh",
        "members[].fullNameEn",
        "members[].sex",
        "members[].dateOfBirth",
        "members[].relationshipToHead",
        "members[].maritalStatus",
        "members[].disability",
        "members[].vitalStatus",
        "updatedAt"
      ],
      "outcome": "SENT",
      "createdAt": "2026-12-08T15:37:27.159654Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 10,
    "total": 2,
    "last_page": 1,
    "from": 1,
    "to": 2
  },
  "links": {
    "first": "/api/v1/exchange-logs?filter%5Bdirection%5D=OUTBOUND&per_page=10&page=1",
    "last": "/api/v1/exchange-logs?filter%5Bdirection%5D=OUTBOUND&per_page=10&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 5. Failed jobs

`GET {{base_url}}/jobs?filter[status]=FAILED`

Filters: status, type. Sort: createdAt, completedAt.
Request body: none.

Response `200 OK` (no failed jobs in this example)

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 0,
    "last_page": 1,
    "from": null,
    "to": null
  },
  "links": {
    "first": "/api/v1/jobs?filter%5Bstatus%5D=FAILED&page=1",
    "last": "/api/v1/jobs?filter%5Bstatus%5D=FAILED&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 6. Retry a job

`POST {{base_url}}/jobs/999999/retry`

Example of an unknown job.
Request body: none.

Response `404 Not Found` (JOB_NOT_FOUND)

```json
{
  "status": "ERROR",
  "code": "JOB_NOT_FOUND",
  "message": "Job not found",
  "data": null,
  "errors": []
}
```
