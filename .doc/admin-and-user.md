# PONLEU API: Admin: users and communes

Officers, their communes, deactivation and password reset.

- Base URL: `{{base_url}}`
- Auth for all endpoints: Bearer token `{{admin_token}}`
- Response envelope: `{ status, code, message, data, errors }`

| #   | Name               | Method | Endpoint                                                       |
| --- | ------------------ | ------ | -------------------------------------------------------------- |
| 1   | Officers           | GET    | `/users?filter[role]=OFFICER&filter[active]=true&per_page=100` |
| 2   | Create officer     | POST   | `/users`                                                       |
| 3   | Officer detail     | GET    | `/users/{{user_id}}`                                           |
| 4   | Replace communes   | PUT    | `/users/{{user_id}}/communes`                                  |
| 5   | Add communes       | POST   | `/users/{{user_id}}/communes`                                  |
| 6   | Remove a commune   | DELETE | `/users/{{user_id}}/communes/020101`                           |
| 7   | Commune coverage   | GET    | `/commune-assignments?filter[districtCode]=0102`               |
| 8   | Deactivate officer | PATCH  | `/users/{{user_id}}`                                           |
| 9   | Reset password     | PUT    | `/users/{{user_id}}/password`                                  |

---

## 1. Officers

`GET {{base_url}}/users?filter[role]=OFFICER&filter[active]=true&per_page=100`

Filters: role, active. Sort: username, fullName, role, createdAt.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [
    {
      "id": 2,
      "username": "officer.010201.a",
      "fullName": "Demo Officer Banteay Neang A",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.122801Z"
    },
    {
      "id": 3,
      "username": "officer.010201.b",
      "fullName": "Demo Officer Banteay Neang B",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.185316Z"
    },
    {
      "id": 4,
      "username": "officer.010202",
      "fullName": "Demo Officer Bat Trang",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.246265Z"
    },
    {
      "id": 5,
      "username": "officer.020101",
      "fullName": "Demo Officer Kantueu Muoy",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.305123Z"
    },
    {
      "id": 6,
      "username": "officer.020102",
      "fullName": "Demo Officer Kantueu Pir",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.363266Z"
    },
    {
      "id": 7,
      "username": "officer.170101",
      "fullName": "Demo Officer Char Chhuk",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.420723Z"
    },
    {
      "id": 8,
      "username": "officer.170102",
      "fullName": "Demo Officer Doun Paeng",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.480698Z"
    },
    {
      "id": 9,
      "username": "officer.220101",
      "fullName": "Demo Officer Anlung Veaeng",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.539674Z"
    },
    {
      "id": 10,
      "username": "officer.220103",
      "fullName": "Demo Officer Trapeang Tav",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.599204Z"
    },
    {
      "id": 11,
      "username": "officer.240101",
      "fullName": "Demo Officer Pailin",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.658569Z"
    },
    {
      "id": 12,
      "username": "officer.240102",
      "fullName": "Demo Officer Ou Ta Vau",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:12.719074Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 100,
    "total": 11,
    "last_page": 1,
    "from": 1,
    "to": 11
  },
  "links": {
    "first": "/api/v1/users?filter%5Brole%5D=OFFICER&filter%5Bactive%5D=true&per_page=100&page=1",
    "last": "/api/v1/users?filter%5Brole%5D=OFFICER&filter%5Bactive%5D=true&per_page=100&page=1",
    "prev": null,
    "next": null
  },
  "errors": []
}
```

---

## 2. Create officer

`POST {{base_url}}/users`

Saves `user_id` to a collection variable (test script).
Header: `Content-Type: application/json`

Request body

```json
{
  "username": "officer.postman",
  "fullName": "Postman Officer",
  "password": "postman-password",
  "role": "OFFICER"
}
```

Response `201 Created` (USER_CREATED)

```json
{
  "status": "SUCCESS",
  "code": "USER_CREATED",
  "message": "User created",
  "data": {
    "id": 13,
    "username": "officer.postman",
    "fullName": "Postman Officer",
    "role": "OFFICER",
    "active": true,
    "createdAt": "2026-12-08T15:37:27.645663Z"
  },
  "errors": []
}
```

---

## 3. Officer detail

`GET {{base_url}}/users/{{user_id}}`

Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": {
    "user": {
      "id": 13,
      "username": "officer.postman",
      "fullName": "Postman Officer",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:27.645663Z"
    },
    "permissions": ["TASK_VIEW", "TASK_WORK", "PERSON_DATA_VIEW"],
    "communes": []
  },
  "errors": []
}
```

---

## 4. Replace communes

`PUT {{base_url}}/users/{{user_id}}/communes`

Waiting tasks in these communes are assigned at once.
Header: `Content-Type: application/json`

Request body

```json
{ "communeCodes": ["010202"] }
```

Response `200 OK` (COMMUNES_REPLACED)

```json
{
  "status": "SUCCESS",
  "code": "COMMUNES_REPLACED",
  "message": "Communes replaced",
  "data": {
    "user": {
      "id": 13,
      "username": "officer.postman",
      "fullName": "Postman Officer",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:27.645663Z"
    },
    "permissions": ["TASK_VIEW", "TASK_WORK", "PERSON_DATA_VIEW"],
    "communes": [
      {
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
      }
    ]
  },
  "errors": []
}
```

---

## 5. Add communes

`POST {{base_url}}/users/{{user_id}}/communes`

Header: `Content-Type: application/json`

Request body

```json
{ "communeCodes": ["020101"] }
```

Response `200 OK` (COMMUNES_ASSIGNED)

```json
{
  "status": "SUCCESS",
  "code": "COMMUNES_ASSIGNED",
  "message": "Communes assigned",
  "data": {
    "user": {
      "id": 13,
      "username": "officer.postman",
      "fullName": "Postman Officer",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:27.645663Z"
    },
    "permissions": ["TASK_VIEW", "TASK_WORK", "PERSON_DATA_VIEW"],
    "communes": [
      {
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
      {
        "province": {
          "code": "02",
          "nameEn": "Battambang",
          "nameKh": "បាត់ដំបង"
        },
        "district": { "code": "0201", "nameEn": "Banan", "nameKh": "បាណន់" },
        "commune": {
          "code": "020101",
          "nameEn": "Kantueu Muoy",
          "nameKh": "កន្ទឺ ១"
        }
      }
    ]
  },
  "errors": []
}
```

---

## 6. Remove a commune

`DELETE {{base_url}}/users/{{user_id}}/communes/020101`

The officer's open tasks there go to another officer of the commune, or to the queue.
Request body: none.

Response `200 OK` (COMMUNE_REVOKED)

```json
{
  "status": "SUCCESS",
  "code": "COMMUNE_REVOKED",
  "message": "Commune revoked",
  "data": {
    "user": {
      "id": 13,
      "username": "officer.postman",
      "fullName": "Postman Officer",
      "role": "OFFICER",
      "active": true,
      "createdAt": "2026-12-08T15:37:27.645663Z"
    },
    "permissions": ["TASK_VIEW", "TASK_WORK", "PERSON_DATA_VIEW"],
    "communes": [
      {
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
      }
    ]
  },
  "errors": []
}
```

---

## 7. Commune coverage

`GET {{base_url}}/commune-assignments?filter[districtCode]=0102`

Each commune with its officers and open tasks. Filters: districtCode, provinceCode.
Request body: none.

Response `200 OK`

```json
{
  "status": "SUCCESS",
  "code": "OK",
  "message": "Success",
  "data": [
    {
      "commune": {
        "code": "010201",
        "nameEn": "Banteay Neang",
        "nameKh": "បន្ទាយនាង"
      },
      "openTasks": 3,
      "officers": [
        {
          "id": 2,
          "username": "officer.010201.a",
          "fullName": "Demo Officer Banteay Neang A",
          "openTasks": 1
        },
        {
          "id": 3,
          "username": "officer.010201.b",
          "fullName": "Demo Officer Banteay Neang B",
          "openTasks": 1
        }
      ]
    },
    {
      "commune": {
        "code": "010202",
        "nameEn": "Bat Trang",
        "nameKh": "បត់ត្រង់"
      },
      "openTasks": 1,
      "officers": [
        {
          "id": 4,
          "username": "officer.010202",
          "fullName": "Demo Officer Bat Trang",
          "openTasks": 1
        },
        {
          "id": 13,
          "username": "officer.postman",
          "fullName": "Postman Officer",
          "openTasks": 0
        }
      ]
    },
    {
      "commune": { "code": "010203", "nameEn": "Chamnaom", "nameKh": "ចំណោម" },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010204",
        "nameEn": "Kouk Ballang",
        "nameKh": "គោកបល្ល័ង្គ"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010205",
        "nameEn": "Koy Maeng",
        "nameKh": "គយម៉ែង"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010206",
        "nameEn": "Ou Prasat",
        "nameKh": "អូរប្រាសាទ"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010207",
        "nameEn": "Phnum Touch",
        "nameKh": "ភ្នំតូច"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010208",
        "nameEn": "Rohat Tuek",
        "nameKh": "រហាត់ទឹក"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010209",
        "nameEn": "Ruessei Kraok",
        "nameKh": "ឫស្សីក្រោក"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": { "code": "010210", "nameEn": "Sambuor", "nameKh": "សំបួរ" },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": { "code": "010211", "nameEn": "Soea", "nameKh": "សឿ" },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": {
        "code": "010212",
        "nameEn": "Srah Reang",
        "nameKh": "ស្រះរាំង"
      },
      "openTasks": 0,
      "officers": []
    },
    {
      "commune": { "code": "010213", "nameEn": "Ta Lam", "nameKh": "តាឡំ" },
      "openTasks": 0,
      "officers": []
    }
  ],
  "errors": []
}
```

---

## 8. Deactivate officer

`PATCH {{base_url}}/users/{{user_id}}`

Ends their sessions; their open tasks move on. `{"active": true}` reactivates.
Header: `Content-Type: application/json`

Request body

```json
{ "active": false }
```

Response `200 OK` (USER_UPDATED)

```json
{
  "status": "SUCCESS",
  "code": "USER_UPDATED",
  "message": "User updated",
  "data": {
    "user": {
      "id": 13,
      "username": "officer.postman",
      "fullName": "Postman Officer",
      "role": "OFFICER",
      "active": false,
      "createdAt": "2026-12-08T15:37:27.645663Z"
    },
    "permissions": ["TASK_VIEW", "TASK_WORK", "PERSON_DATA_VIEW"],
    "communes": [
      {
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
      }
    ]
  },
  "errors": []
}
```

---

## 9. Reset password

`PUT {{base_url}}/users/{{user_id}}/password`

Ends the user's sessions.
Header: `Content-Type: application/json`

Request body

```json
{ "password": "a-new-password-1" }
```

Response `200 OK` (PASSWORD_RESET)

```json
{
  "status": "SUCCESS",
  "code": "PASSWORD_RESET",
  "message": "Password reset; the user must log in again",
  "data": {
    "id": 13,
    "username": "officer.postman",
    "fullName": "Postman Officer",
    "role": "OFFICER",
    "active": false,
    "createdAt": "2026-12-08T15:37:27.645663Z"
  },
  "errors": []
}
```
