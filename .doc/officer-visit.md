# PONLEU API: Officer: visit

Start, fill in the visit form, upload the photo and complete. Use the officer token on a task assigned to that officer.

- Base URL: `{{base_url}}`
- Auth for all endpoints: Bearer token `{{officer_token}}`
- Response envelope: `{ status, code, message, data, errors }`

| #   | Name                         | Method | Endpoint                                |
| --- | ---------------------------- | ------ | --------------------------------------- |
| 1   | Start                        | POST   | `/tasks/{{task_id}}/start`              |
| 2   | Get visit form               | GET    | `/tasks/{{task_id}}/visit`              |
| 3   | Save visit form              | PUT    | `/tasks/{{task_id}}/visit`              |
| 4   | Look up a household ID       | GET    | `/tasks/{{task_id}}/households/HH002`   |
| 5   | Upload visit photo           | POST   | `/tasks/{{task_id}}/visit/photo`        |
| 6   | Complete                     | POST   | `/tasks/{{task_id}}/complete`           |
| 7   | Task detail after completing | GET    | `/tasks/{{task_id}}`                    |
| 8   | Visit photo (image)          | GET    | `/tasks/{{task_id}}/visit/photo`        |
| 9   | Start another task           | POST   | `/tasks/{{other_task_id}}/start`        |
| 10  | Hold                         | POST   | `/tasks/{{other_task_id}}/hold`         |
| 11  | Resume                       | POST   | `/tasks/{{other_task_id}}/resume`       |
| 12  | Close without a visit        | POST   | `/tasks/{{other_task_id}}/close`        |
| 13  | Hand back                    | POST   | `/tasks/{{other_task_id}}/hand-back`    |
| 14  | Resend a failed send         | POST   | `/submissions/{{submission_id}}/resend` |

---

## 1. Start

`POST {{base_url}}/tasks/{{task_id}}/start`

PENDING to IN_PROGRESS.
Request body: none.

Response `200 OK` (TASK_STARTED). The `data` object is the task summary and is reused by endpoints 6, 9, 10, 11, 12 and 13.

```json
{
  "status": "SUCCESS",
  "code": "TASK_STARTED",
  "message": "Task started",
  "data": {
    "id": 19,
    "taskNumber": "TSK-00000019",
    "type": "REASSESSMENT",
    "priority": "URGENT",
    "status": "IN_PROGRESS",
    "matchResult": "MATCHED",
    "representative": {
      "mlvtRecordId": "RET901",
      "fullNameEn": "Ly Vichet",
      "fullNameKh": "លី វិចិត្រ"
    },
    "location": {
      "province": {
        "code": "01",
        "nameEn": "Banteay Meanchey",
        "nameKh": "បន្ទាយមានជ័យ"
      },
      "district": {
        "code": "0102",
        "nameEn": "Mangkul Bourei",
        "nameKh": "មង្គលបូរី"
      },
      "commune": {
        "code": "010201",
        "nameEn": "Banteay Neang",
        "nameKh": "បន្ទាយនាង"
      }
    },
    "assignedOfficer": {
      "id": 3,
      "username": "officer.010201.b",
      "fullName": "Demo Officer Banteay Neang B"
    },
    "unassignedReason": null,
    "createdAt": "2026-12-08T15:37:25.085401Z"
  },
  "errors": []
}
```

---

## 2. Get visit form

`GET {{base_url}}/tasks/{{task_id}}/visit`

Returns the saved form, or one pre-filled from Labour and IDPoor.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": {
    "form": {
      "returnee": {
        "nationalId": "300000000002",
        "employmentStatus": "UNEMPLOYED",
        "phone": "012901901",
        "address": {
          "provinceCode": "01",
          "districtCode": "0102",
          "communeCode": "010201",
          "villageCode": "01020101",
          "addressText": "Near the pagoda"
        }
      },
      "household": {
        "householdId": "HH901",
        "members": [
          {
            "nationalId": "300000000001",
            "fullNameKh": "លី ស្រីនាង",
            "fullNameEn": "Ly Sreyneang",
            "sex": "F",
            "dateOfBirth": "1970-04-04",
            "relationshipToHead": "HEAD",
            "maritalStatus": "WIDOWED",
            "disability": "NONE",
            "vitalStatus": "ALIVE"
          },
          {
            "nationalId": "300000000002",
            "fullNameKh": "លី វិចិត្រ",
            "fullNameEn": "Ly Vichet",
            "sex": "M",
            "dateOfBirth": "1996-06-06",
            "relationshipToHead": "CHILD",
            "maritalStatus": "SINGLE",
            "disability": "NONE",
            "vitalStatus": "ALIVE"
          }
        ]
      },
      "skills": [],
      "notes": null
    },
    "idpoorDataFound": true,
    "savedAt": null,
    "submittedAt": null,
    "hasPhoto": false,
    "warnings": []
  },
  "errors": []
}
```

---

## 3. Save visit form

`PUT {{base_url}}/tasks/{{task_id}}/visit`

Send the whole `form` object back. Save as often as needed.
Header: `Content-Type: application/json`

Request body

```json
{
  "returnee": {
    "nationalId": "300000000002",
    "employmentStatus": "UNEMPLOYED",
    "phone": "098111222",
    "address": {
      "provinceCode": "01",
      "districtCode": "0102",
      "communeCode": "010201",
      "villageCode": "01020101",
      "addressText": "Near the pagoda"
    }
  },
  "household": {
    "householdId": "HH901",
    "members": [
      {
        "nationalId": "300000000001",
        "fullNameKh": "លី ស្រីនាង",
        "fullNameEn": "Ly Sreyneang",
        "sex": "F",
        "dateOfBirth": "1970-04-04",
        "relationshipToHead": "HEAD",
        "maritalStatus": "WIDOWED",
        "disability": "NONE",
        "vitalStatus": "ALIVE"
      },
      {
        "nationalId": "300000000002",
        "fullNameKh": "លី វិចិត្រ",
        "fullNameEn": "Ly Vichet",
        "sex": "M",
        "dateOfBirth": "1996-06-06",
        "relationshipToHead": "CHILD",
        "maritalStatus": "SINGLE",
        "disability": "NONE",
        "vitalStatus": "ALIVE"
      }
    ]
  },
  "skills": [
    { "code": "CONSTRUCTION_WORKER", "otherText": null, "yearsExperience": 4 }
  ],
  "notes": "Lost his job at the border; mother is a widow"
}
```

Response `200 OK` (VISIT_SAVED)

```json
{
  "status": "SUCCESS",
  "code": "VISIT_SAVED",
  "message": "Visit saved",
  "data": {
    "form": {
      "returnee": {
        "nationalId": "300000000002",
        "employmentStatus": "UNEMPLOYED",
        "phone": "098111222",
        "address": {
          "provinceCode": "01",
          "districtCode": "0102",
          "communeCode": "010201",
          "villageCode": "01020101",
          "addressText": "Near the pagoda"
        }
      },
      "household": {
        "householdId": "HH901",
        "members": [
          {
            "nationalId": "300000000001",
            "fullNameKh": "លី ស្រីនាង",
            "fullNameEn": "Ly Sreyneang",
            "sex": "F",
            "dateOfBirth": "1970-04-04",
            "relationshipToHead": "HEAD",
            "maritalStatus": "WIDOWED",
            "disability": "NONE",
            "vitalStatus": "ALIVE"
          },
          {
            "nationalId": "300000000002",
            "fullNameKh": "លី វិចិត្រ",
            "fullNameEn": "Ly Vichet",
            "sex": "M",
            "dateOfBirth": "1996-06-06",
            "relationshipToHead": "CHILD",
            "maritalStatus": "SINGLE",
            "disability": "NONE",
            "vitalStatus": "ALIVE"
          }
        ]
      },
      "skills": [
        {
          "code": "CONSTRUCTION_WORKER",
          "otherText": null,
          "yearsExperience": 4
        }
      ],
      "notes": "Lost his job at the border; mother is a widow"
    },
    "idpoorDataFound": true,
    "savedAt": "2026-12-08T22:37:25.907843+07:00",
    "submittedAt": null,
    "hasPhoto": false,
    "warnings": []
  },
  "errors": []
}
```

---

## 4. Look up a household ID

`GET {{base_url}}/tasks/{{task_id}}/households/HH002`

Only households IDPoor sent to PONLEU; otherwise 404 HOUSEHOLD_NOT_FOUND.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": {
    "household": {
      "householdId": "HH002",
      "members": [
        {
          "nationalId": "100000000002",
          "fullNameKh": "ចាន់ សុខា",
          "fullNameEn": "Chan Sokha",
          "sex": "M",
          "dateOfBirth": "1990-05-02",
          "relationshipToHead": "HEAD",
          "maritalStatus": "MARRIED",
          "disability": "NONE",
          "vitalStatus": "ALIVE"
        },
        {
          "nationalId": "100000000052",
          "fullNameKh": "មក ស្រីលក្ខ",
          "fullNameEn": "Mok Sreyleak",
          "sex": "F",
          "dateOfBirth": "1992-02-10",
          "relationshipToHead": "SPOUSE",
          "maritalStatus": "MARRIED",
          "disability": "NONE",
          "vitalStatus": "ALIVE"
        },
        {
          "nationalId": "100000000003",
          "fullNameKh": "ចាន់ វណ្ណា",
          "fullNameEn": "Chan Vanna",
          "sex": "M",
          "dateOfBirth": "1994-09-18",
          "relationshipToHead": "SIBLING",
          "maritalStatus": "SINGLE",
          "disability": "NONE",
          "vitalStatus": "ALIVE"
        },
        {
          "nationalId": "100000000053",
          "fullNameKh": "ចាន់ បុប្ផា",
          "fullNameEn": "Chan Bopha",
          "sex": "F",
          "dateOfBirth": "1958-07-01",
          "relationshipToHead": "PARENT",
          "maritalStatus": "WIDOWED",
          "disability": "NONE",
          "vitalStatus": "ALIVE"
        }
      ]
    },
    "communeCode": "010202"
  },
  "errors": []
}
```

---

## 5. Upload visit photo

`POST {{base_url}}/tasks/{{task_id}}/visit/photo`

Multipart field `file`: choose a JPEG or PNG up to 5 MB in the Body tab.

Request body (`multipart/form-data`)
| Key | Type | Value |
|-----|------|-------|
| file | file | JPEG or PNG, up to 5 MB |

Response `200 OK` (VISIT_PHOTO_UPLOADED). It has the same shape as the Save visit form response, with these differences:

```json
{
  "status": "SUCCESS",
  "code": "VISIT_PHOTO_UPLOADED",
  "message": "Visit photo uploaded",
  "data": {
    "form": { "...": "same form object as in Save visit form" },
    "idpoorDataFound": true,
    "savedAt": "2026-12-08T15:37:25.907843Z",
    "submittedAt": null,
    "hasPhoto": true,
    "warnings": []
  },
  "errors": []
}
```

---

## 6. Complete

`POST {{base_url}}/tasks/{{task_id}}/complete`

Needs the saved form and the photo. Sends each ministry its updated record.
Request body: none.

Response `200 OK` (TASK_COMPLETED). `data` is the task summary from endpoint 1, with `status` set to `COMPLETED`.

```json
{
  "status": "SUCCESS",
  "code": "TASK_COMPLETED",
  "message": "Visit completed; updates are being sent to the ministries",
  "data": {
    "id": 19,
    "taskNumber": "TSK-00000019",
    "status": "COMPLETED",
    "...": "other fields as in Start"
  },
  "errors": []
}
```

---

## 7. Task detail after completing

`GET {{base_url}}/tasks/{{task_id}}`

`submissions` shows each send and the ministry's answer.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": {
    "id": 19,
    "taskNumber": "TSK-00000019",
    "type": "REASSESSMENT",
    "priority": "URGENT",
    "status": "COMPLETED",
    "holdReason": null,
    "outcome": "VISITED",
    "allowedActions": [],
    "ruleCode": "INCOME_LOST",
    "reason": "Returned 5 Dec 2026 from TH after border conflict. Unemployed. Household HH901's equity card expired on 31 Mar 2026. Priority raised: a woman heads the household.",
    "recommendedAction": "Visit the household and update its details for IDPoor.",
    "matchResult": "MATCHED",
    "differingFields": [],
    "matchEvidence": [
      { "field": "nationalId", "result": "SAME" },
      { "field": "fullNameEn", "result": "SAME" },
      { "field": "dateOfBirth", "result": "SAME" },
      { "field": "communeCode", "result": "SAME" }
    ],
    "personDataMasked": false,
    "representative": {
      "nationalId": "300000000002",
      "fullNameEn": "Ly Vichet",
      "fullNameKh": "លី វិចិត្រ",
      "sex": "M",
      "dateOfBirth": "1996-06-06",
      "age": 30,
      "phone": "012901901",
      "documents": []
    },
    "return": {
      "mlvtRecordId": "RET901",
      "returnDate": "2026-12-05",
      "returnFrom": "TH",
      "returnReason": "BORDER_CONFLICT",
      "employmentStatus": "UNEMPLOYED"
    },
    "location": {
      "province": {
        "code": "01",
        "nameEn": "Banteay Meanchey",
        "nameKh": "បន្ទាយមានជ័យ"
      },
      "district": {
        "code": "0102",
        "nameEn": "Mangkul Bourei",
        "nameKh": "មង្គលបូរី"
      },
      "commune": {
        "code": "010201",
        "nameEn": "Banteay Neang",
        "nameKh": "បន្ទាយនាង"
      },
      "village": { "code": "01020101", "nameEn": "Ou Thum", "nameKh": "អូរធំ" },
      "reportedCommuneCode": "010201",
      "addressText": "Near the pagoda"
    },
    "household": {
      "householdId": "HH901",
      "registrationStatus": "REGISTERED",
      "registrationUnit": "HOUSEHOLD",
      "equityCard": {
        "status": "EXPIRED",
        "level": "POOR_2",
        "expiresOn": "2026-03-31"
      },
      "assessment": {
        "status": "COMPLETED",
        "reference": "ASM901",
        "lastAssessedOn": "2023-03-01"
      },
      "size": 2,
      "flags": ["FEMALE_HEADED"],
      "members": [
        {
          "nationalId": "300000000001",
          "fullNameEn": "Ly Sreyneang",
          "fullNameKh": "លី ស្រីនាង",
          "sex": "F",
          "age": 56,
          "relationshipToHead": "HEAD",
          "maritalStatus": "WIDOWED",
          "disability": "NONE",
          "vitalStatus": "ALIVE",
          "isRepresentative": false
        },
        {
          "nationalId": "300000000002",
          "fullNameEn": "Ly Vichet",
          "fullNameKh": "លី វិចិត្រ",
          "sex": "M",
          "age": 30,
          "relationshipToHead": "CHILD",
          "maritalStatus": "SINGLE",
          "disability": "NONE",
          "vitalStatus": "ALIVE",
          "isRepresentative": true
        }
      ]
    },
    "linkedRecordIds": ["RET901"],
    "assignedOfficer": {
      "id": 3,
      "username": "officer.010201.b",
      "fullName": "Demo Officer Banteay Neang B"
    },
    "unassignedReason": null,
    "previousTaskNumber": null,
    "createdAt": "2026-12-08T15:37:25.085401Z",
    "updatedAt": "2026-12-08T15:37:25.937234Z",
    "finishedAt": "2026-12-08T15:37:25.938222Z",
    "visit": {
      "savedAt": "2026-12-08T15:37:25.907843Z",
      "submittedAt": "2026-12-08T15:37:25.938222Z",
      "hasPhoto": true
    },
    "submissions": [
      {
        "id": 2,
        "ministry": "IDPOOR",
        "transactionId": "PONLEU-IDPOOR-TSK-00000019",
        "status": "SENT",
        "response": "UPDATED_EXISTING HH901",
        "lastError": null,
        "sentAt": "2026-12-08T15:37:27.16015Z"
      },
      {
        "id": 1,
        "ministry": "MLVT",
        "transactionId": "PONLEU-MLVT-TSK-00000019",
        "status": "SENT",
        "response": "RECORD_UPDATED",
        "lastError": null,
        "sentAt": "2026-12-08T15:37:27.16015Z"
      }
    ],
    "activities": [
      {
        "action": "CREATED",
        "fromStatus": null,
        "toStatus": null,
        "remarks": "INCOME_LOST v2",
        "performedBy": null,
        "createdAt": "2026-12-08T15:37:25.085401Z"
      },
      {
        "action": "ASSIGNED",
        "fromStatus": null,
        "toStatus": null,
        "remarks": "Automatic: fewest open tasks in Banteay Neang",
        "performedBy": null,
        "createdAt": "2026-12-08T15:37:25.085401Z"
      },
      {
        "action": "STATUS_CHANGED",
        "fromStatus": "PENDING",
        "toStatus": "IN_PROGRESS",
        "remarks": null,
        "performedBy": {
          "id": 3,
          "username": "officer.010201.b",
          "fullName": "Demo Officer Banteay Neang B"
        },
        "createdAt": "2026-12-08T15:37:25.885696Z"
      },
      {
        "action": "VISIT_SAVED",
        "fromStatus": null,
        "toStatus": null,
        "remarks": null,
        "performedBy": {
          "id": 3,
          "username": "officer.010201.b",
          "fullName": "Demo Officer Banteay Neang B"
        },
        "createdAt": "2026-12-08T15:37:25.905469Z"
      },
      {
        "action": "STATUS_CHANGED",
        "fromStatus": "IN_PROGRESS",
        "toStatus": "COMPLETED",
        "remarks": "Visit completed with photo",
        "performedBy": {
          "id": 3,
          "username": "officer.010201.b",
          "fullName": "Demo Officer Banteay Neang B"
        },
        "createdAt": "2026-12-08T15:37:25.937234Z"
      },
      {
        "action": "VISIT_SUBMITTED",
        "fromStatus": null,
        "toStatus": null,
        "remarks": null,
        "performedBy": {
          "id": 3,
          "username": "officer.010201.b",
          "fullName": "Demo Officer Banteay Neang B"
        },
        "createdAt": "2026-12-08T15:37:25.937234Z"
      },
      {
        "action": "RESULTS_SENT",
        "fromStatus": null,
        "toStatus": null,
        "remarks": "Sent to MLVT: RECORD_UPDATED",
        "performedBy": null,
        "createdAt": "2026-12-08T15:37:27.159654Z"
      },
      {
        "action": "RESULTS_SENT",
        "fromStatus": null,
        "toStatus": null,
        "remarks": "Sent to IDPOOR: UPDATED_EXISTING HH901",
        "performedBy": null,
        "createdAt": "2026-12-08T15:37:27.159654Z"
      }
    ]
  },
  "errors": []
}
```

---

## 8. Visit photo (image)

`GET {{base_url}}/tasks/{{task_id}}/visit/photo`

Request body: none.

Response `200 OK`

- Header: `Content-Type: image/jpeg`
- Body: binary image. It is not JSON.

---

## 9. Start another task

`POST {{base_url}}/tasks/{{other_task_id}}/start`

Starts `other_task_id` for the hold, resume and close examples.
Request body: none.

Response `200 OK` (TASK_STARTED). Same shape as endpoint 1, with these values:

```json
{
  "status": "SUCCESS",
  "code": "TASK_STARTED",
  "message": "Task started",
  "data": {
    "id": 15,
    "taskNumber": "TSK-00000015",
    "type": "REASSESSMENT",
    "priority": "HIGH",
    "status": "IN_PROGRESS",
    "matchResult": "MATCHED",
    "representative": {
      "mlvtRecordId": "RET019",
      "fullNameEn": "Seng Kanha",
      "fullNameKh": "សេង កញ្ញា"
    },
    "location": "(Banteay Neang, 010201, as in endpoint 1)",
    "assignedOfficer": {
      "id": 3,
      "username": "officer.010201.b",
      "fullName": "Demo Officer Banteay Neang B"
    },
    "unassignedReason": null,
    "createdAt": "2026-12-08T15:37:19.053891Z"
  },
  "errors": []
}
```

---

## 10. Hold

`POST {{base_url}}/tasks/{{other_task_id}}/hold`

From IN_PROGRESS.
Header: `Content-Type: application/json`

Request body

```json
{
  "holdReason": "CANNOT_CONTACT",
  "remarks": "Called twice, no answer"
}
```

Response `200 OK` (TASK_ON_HOLD). The `data` object is task 15, same shape as endpoint 9, with `status: "ON_HOLD"`.

```json
{
  "status": "SUCCESS",
  "code": "TASK_ON_HOLD",
  "message": "Task put on hold",
  "data": {
    "id": 15,
    "taskNumber": "TSK-00000015",
    "status": "ON_HOLD",
    "...": "as endpoint 9"
  },
  "errors": []
}
```

---

## 11. Resume

`POST {{base_url}}/tasks/{{other_task_id}}/resume`

ON_HOLD back to IN_PROGRESS.
Request body: none.

Response `200 OK` (TASK_RESUMED). The `data` object is task 15 with `status: "IN_PROGRESS"`.

```json
{
  "status": "SUCCESS",
  "code": "TASK_RESUMED",
  "message": "Task resumed",
  "data": {
    "id": 15,
    "taskNumber": "TSK-00000015",
    "status": "IN_PROGRESS",
    "...": "as endpoint 9"
  },
  "errors": []
}
```

---

## 12. Close without a visit

`POST {{base_url}}/tasks/{{other_task_id}}/close`

- Outcomes: NOT_FOUND, MOVED_AWAY, DECEASED, REFUSED, DUPLICATE (needs `duplicateOfTaskNumber`), NO_VISIT_NEEDED.
- Nothing is sent to the ministries.
- Header: `Content-Type: application/json`

Request body

```json
{
  "outcome": "MOVED_AWAY",
  "remarks": "Neighbours say the family moved to Phnom Penh",
  "duplicateOfTaskNumber": null
}
```

Response `200 OK` (TASK_CLOSED). The `data` object is task 15 with `status: "COMPLETED"`.

```json
{
  "status": "SUCCESS",
  "code": "TASK_CLOSED",
  "message": "Task closed",
  "data": {
    "id": 15,
    "taskNumber": "TSK-00000015",
    "status": "COMPLETED",
    "...": "as endpoint 9"
  },
  "errors": []
}
```

---

## 13. Hand back

`POST {{base_url}}/tasks/{{other_task_id}}/hand-back`

- Sends the task back to the admin queue as RETURNED_BY_OFFICER.
- Close and Hand back both end your work on a task. Use another task for the second one.
- Header: `Content-Type: application/json`

Request body

```json
{ "remarks": "Not the person in the record" }
```

Response `200 OK` (TASK_HANDED_BACK)

```json
{
  "status": "SUCCESS",
  "code": "TASK_HANDED_BACK",
  "message": "Task handed back to the admin queue",
  "data": {
    "id": 14,
    "taskNumber": "TSK-00000014",
    "type": "INITIAL_ASSESSMENT",
    "priority": "HIGH",
    "status": "PENDING",
    "matchResult": "NO_IDPOOR_DATA",
    "representative": {
      "mlvtRecordId": "RET020",
      "fullNameEn": "Sok Dara",
      "fullNameKh": "សុខ ដារ៉ា"
    },
    "location": {
      "province": {
        "code": "01",
        "nameEn": "Banteay Meanchey",
        "nameKh": "បន្ទាយមានជ័យ"
      },
      "district": {
        "code": "0102",
        "nameEn": "Mangkul Bourei",
        "nameKh": "មង្គលបូរី"
      },
      "commune": {
        "code": "010201",
        "nameEn": "Banteay Neang",
        "nameKh": "បន្ទាយនាង"
      }
    },
    "assignedOfficer": null,
    "unassignedReason": "RETURNED_BY_OFFICER",
    "createdAt": "2026-12-08T15:37:19.053939Z"
  },
  "errors": []
}
```

---

## 14. Resend a failed send

`POST {{base_url}}/submissions/{{submission_id}}/resend`

Only for a FAILED send. Otherwise it returns 409 SUBMISSION_NOT_FAILED, as in this example.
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
