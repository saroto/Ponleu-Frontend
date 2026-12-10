# PONLEU API: Admin: tasks

All tasks (personal data masked), the unassigned queue and manual assignment.

- Base URL: `{{base_url}}`
- Auth for all endpoints: Bearer token `{{admin_token}}`
- Response envelope: `{ status, code, message, data, errors }`. List endpoints also return `meta` and `links`.

| #   | Name                  | Method | Endpoint                                                                                                       |
| --- | --------------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| 1   | All tasks             | GET    | `/tasks?filter[status]=PENDING,IN_PROGRESS&filter[provinceCode]=01&sort=-priority,createdAt&page=1&per_page=5` |
| 2   | Unassigned queue      | GET    | `/tasks?filter[assignee]=none`                                                                                 |
| 3   | Task detail (masked)  | GET    | `/tasks/{{task_id}}`                                                                                           |
| 4   | Assign a task by hand | PUT    | `/tasks/{{queue_task_id}}/assignee`                                                                            |

---

## 1. All tasks

`GET {{base_url}}/tasks?filter[status]=PENDING,IN_PROGRESS&filter[provinceCode]=01&sort=-priority,createdAt&page=1&per_page=5`

- Filters (a comma means any of): status, priority, type, matchResult, unassignedReason, assignee (`me`, `none` or an officer ID), provinceCode, districtCode, communeCode, taskNumber.
- Sort: priority, createdAt, updatedAt, taskNumber. Prefix `-` for descending.
- Paging: page, per_page (up to 100).
- Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [
    {
      "id": 5,
      "taskNumber": "TSK-00000005",
      "type": "REASSESSMENT",
      "priority": "URGENT",
      "status": "PENDING",
      "matchResult": "MATCHED",
      "representative": {
        "mlvtRecordId": "RET001",
        "fullNameEn": "S** D***",
        "fullNameKh": "ស** ដ****"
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
        "id": 2,
        "username": "officer.010201.a",
        "fullName": "Demo Officer Banteay Neang A"
      },
      "unassignedReason": null,
      "createdAt": "2026-12-08T15:37:15.036575Z"
    },
    {
      "id": 1,
      "taskNumber": "TSK-00000001",
      "type": "REASSESSMENT",
      "priority": "URGENT",
      "status": "PENDING",
      "matchResult": "MATCHED",
      "representative": {
        "mlvtRecordId": "RET003",
        "fullNameEn": "C*** V****",
        "fullNameKh": "ច*** វ****"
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
          "code": "010202",
          "nameEn": "Bat Trang",
          "nameKh": "បត់ត្រង់"
        }
      },
      "assignedOfficer": {
        "id": 4,
        "username": "officer.010202",
        "fullName": "Demo Officer Bat Trang"
      },
      "unassignedReason": null,
      "createdAt": "2026-12-08T15:37:15.03697Z"
    },
    {
      "id": 14,
      "taskNumber": "TSK-00000014",
      "type": "INITIAL_ASSESSMENT",
      "priority": "HIGH",
      "status": "PENDING",
      "matchResult": "NO_IDPOOR_DATA",
      "representative": {
        "mlvtRecordId": "RET020",
        "fullNameEn": "S** D***",
        "fullNameKh": "ស** ដ****"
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
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 5,
    "total": 3,
    "last_page": 1,
    "from": 1,
    "to": 3
  },
  "links": {
    "first": "/api/v1/tasks?filter%5Bstatus%5D=PENDING,IN_PROGRESS&filter%5BprovinceCode%5D=01&sort=-priority,createdAt&per_page=5&page=1",
    "last": "/api/v1/tasks?filter%5Bstatus%5D=PENDING,IN_PROGRESS&filter%5BprovinceCode%5D=01&sort=-priority,createdAt&per_page=5&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 2. Unassigned queue

`GET {{base_url}}/tasks?filter[assignee]=none`

- Lists tasks waiting for an admin, with `unassignedReason`.
- A test script saves one task with no address as `queue_task_id`.
- Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [
    {
      "id": 11,
      "taskNumber": "TSK-00000011",
      "type": "REASSESSMENT",
      "priority": "URGENT",
      "status": "PENDING",
      "matchResult": "MATCHED",
      "representative": {
        "mlvtRecordId": "RET016",
        "fullNameEn": "P*** R******",
        "fullNameKh": "ព**** រ***"
      },
      "location": null,
      "assignedOfficer": null,
      "unassignedReason": "UNKNOWN_COMMUNE",
      "createdAt": "2026-12-08T15:37:17.051679Z"
    },
    {
      "id": 13,
      "taskNumber": "TSK-00000013",
      "type": "INITIAL_ASSESSMENT",
      "priority": "HIGH",
      "status": "PENDING",
      "matchResult": "NO_IDPOOR_DATA",
      "representative": {
        "mlvtRecordId": "RET018",
        "fullNameEn": "M*** R****",
        "fullNameKh": "ម** រ****"
      },
      "location": null,
      "assignedOfficer": null,
      "unassignedReason": "MISSING_LOCATION",
      "createdAt": "2026-12-08T15:37:19.053908Z"
    },
    {
      "id": 14,
      "taskNumber": "TSK-00000014",
      "type": "INITIAL_ASSESSMENT",
      "priority": "HIGH",
      "status": "PENDING",
      "matchResult": "NO_IDPOOR_DATA",
      "representative": {
        "mlvtRecordId": "RET020",
        "fullNameEn": "S** D***",
        "fullNameKh": "ស** ដ****"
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
    {
      "id": 12,
      "taskNumber": "TSK-00000012",
      "type": "INITIAL_ASSESSMENT",
      "priority": "HIGH",
      "status": "PENDING",
      "matchResult": "NO_IDPOOR_DATA",
      "representative": {
        "mlvtRecordId": "RET017",
        "fullNameEn": "S*** D***",
        "fullNameKh": "ស* ឌ***"
      },
      "location": {
        "province": {
          "code": "12",
          "nameEn": "Phnom Penh",
          "nameKh": "រាជធានីភ្នំពេញ"
        },
        "district": {
          "code": "1201",
          "nameEn": "Chamkar Mon",
          "nameKh": "ចំការមន"
        },
        "commune": {
          "code": "120101",
          "nameEn": "Tonle Basak",
          "nameKh": "ទន្លេបាសាក់"
        }
      },
      "assignedOfficer": null,
      "unassignedReason": "NO_OFFICER_FOR_COMMUNE",
      "createdAt": "2026-12-08T15:37:19.053979Z"
    },
    {
      "id": 18,
      "taskNumber": "TSK-00000018",
      "type": "INITIAL_ASSESSMENT",
      "priority": "HIGH",
      "status": "PENDING",
      "matchResult": "NO_IDPOOR_DATA",
      "representative": {
        "mlvtRecordId": "RET903",
        "fullNameEn": "K** S*****",
        "fullNameKh": "គ** ស***"
      },
      "location": null,
      "assignedOfficer": null,
      "unassignedReason": "MISSING_LOCATION",
      "createdAt": "2026-12-08T15:37:25.086248Z"
    },
    {
      "id": 6,
      "taskNumber": "TSK-00000006",
      "type": "DATA_VERIFICATION",
      "priority": "MEDIUM",
      "status": "PENDING",
      "matchResult": "NOT_CHECKED",
      "representative": {
        "mlvtRecordId": "RET010",
        "fullNameEn": "C**** S*****",
        "fullNameKh": "ឆ** ស***"
      },
      "location": {
        "province": { "code": "24", "nameEn": "Pailin", "nameKh": "ប៉ៃលិន" },
        "district": { "code": "2401", "nameEn": "Pailin", "nameKh": "ប៉ៃលិន" },
        "commune": { "code": "240101", "nameEn": "Pailin", "nameKh": "ប៉ៃលិន" }
      },
      "assignedOfficer": null,
      "unassignedReason": "MISSING_NATIONAL_ID",
      "createdAt": "2026-12-08T15:37:17.047598Z"
    },
    {
      "id": 17,
      "taskNumber": "TSK-00000017",
      "type": "DATA_VERIFICATION",
      "priority": "MEDIUM",
      "status": "PENDING",
      "matchResult": "NOT_CHECKED",
      "representative": {
        "mlvtRecordId": "RET902",
        "fullNameEn": "S** D****",
        "fullNameKh": "ស*** ដ****"
      },
      "location": null,
      "assignedOfficer": null,
      "unassignedReason": "MISSING_NATIONAL_ID",
      "createdAt": "2026-12-08T15:37:25.085694Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 7,
    "last_page": 1,
    "from": 1,
    "to": 7
  },
  "links": {
    "first": "/api/v1/tasks?filter%5Bassignee%5D=none&page=1",
    "last": "/api/v1/tasks?filter%5Bassignee%5D=none&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 3. Task detail (masked)

`GET {{base_url}}/tasks/{{task_id}}`

Request body: none. Personal data is masked (`personDataMasked: true`).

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
    "personDataMasked": true,
    "representative": {
      "nationalId": "*********002",
      "fullNameEn": "L* V*****",
      "fullNameKh": "ល* វ******",
      "sex": "M",
      "dateOfBirth": null,
      "age": 30,
      "phone": "******901",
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
      "addressText": null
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
          "nationalId": "*********001",
          "fullNameEn": "L* S********",
          "fullNameKh": "ល* ស******",
          "sex": "F",
          "age": 56,
          "relationshipToHead": "HEAD",
          "maritalStatus": "WIDOWED",
          "disability": "NONE",
          "vitalStatus": "ALIVE",
          "isRepresentative": false
        },
        {
          "nationalId": "*********002",
          "fullNameEn": "L* V*****",
          "fullNameKh": "ល* វ******",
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

## 4. Assign a task by hand

`PUT {{base_url}}/tasks/{{queue_task_id}}/assignee`

- Gives `queue_task_id` (RET903, which has no address) the commune 010201 and the logged-in officer.
- The officer must cover the commune.
- Header: `Content-Type: application/json`

Request body

```json
{
  "officerId": {{officer_id}},
  "communeCode": "010201"
}
```

Response `200 OK` (TASK_ASSIGNED)

```json
{
  "status": "SUCCESS",
  "code": "TASK_ASSIGNED",
  "message": "Task assigned",
  "data": {
    "id": 18,
    "taskNumber": "TSK-00000018",
    "type": "INITIAL_ASSESSMENT",
    "priority": "HIGH",
    "status": "PENDING",
    "matchResult": "NO_IDPOOR_DATA",
    "representative": {
      "mlvtRecordId": "RET903",
      "fullNameEn": "K** S*****",
      "fullNameKh": "គ** ស***"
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
    "createdAt": "2026-12-08T15:37:25.086248Z"
  },
  "errors": []
}
```
