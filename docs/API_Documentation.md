# IBA Connect API Reference

**API version:** 1.1.0 (replaces 1.0.0 from Deliverable 4)
**Updated:** 16 December 2026
**Team:** RAD-UL-FASAD

IBA Connect is a REST API for a platform open only to verified IBA students and alumni. It covers job and internship postings, application tracking, company reviews and alumni discovery. It is built with Django REST Framework. Every endpoint except registration, email confirmation, login and password reset needs a JWT issued at login.

---

## Contents

0\. [What changed since version 1.0.0](#0-what-changed-since-version-100)\
1\. [Basics](#1-basics): base URL, authentication, errors, pagination, roles\
2\. [Auth](#2-auth)\
3\. [Own profile](#3-own-profile)\
4\. [Alumni contact links](#4-alumni-contact-links)\
5\. [Alumni work history](#5-alumni-work-history)\
6\. [Public user profiles](#6-public-user-profiles)\
7\. [Companies](#7-companies)\
8\. [Postings](#8-postings)\
9\. [Applications](#9-applications)\
10\. [Reviews](#10-reviews)\
11\. [Data models](#11-data-models)\
12\. [Endpoint summary](#12-endpoint-summary)

---

## 0. What changed since version 1.0.0

### Changed

| Area | Version 1.0.0 | Version 1.1.0 | Why |
|---|---|---|---|
| Base URL | `/api` | `/api/v1` | Versioned, so future changes can't break the current frontend |
| Own profile | `GET` / `PATCH /users/me/` | `GET` / `PATCH /profile/` | `/users/{id}/` is now used for public profiles, so the "me" route moved |
| `PATCH /profile/` response | User object | `{ message, user }` | The frontend shows the confirmation message |
| Edit posting | `PATCH /postings/{id}/`, only title, description and deadline | `PUT /postings/{id}/` with the full posting | Alumni can fix every field on the same form used to create it. `type` still can't change |
| Posting company field | `companyId` | `company: { id, name, industry }` | Lists can show the company name without a second request |
| Application statuses | `Applied`, `UnderReview`, `Interview`, `Offer`, `Rejected` | `Applied`, `Interviewing`, `Offer`, `Rejected` | `UnderReview` and `Interview` overlapped. Status now only moves forward |
| Application object | `applicantId`, `postingId`, `appliedVia`, `createdAt`, `updatedAt` | `posting { id, title, type, status, company }`, `trackedBy`, `canUpdate`, `appliedAt`, `statusUpdatedAt` | Shows who updates the status and whether the current user can |
| Alumni profile | `PATCH /alumni-profile/me/` with `companyId` + contact links | `GET` / `PATCH` / `DELETE /profile/contact/` for contact links only (`/alumni-profile/me/` still works) | The employer now comes from the work history (section 5) |
| Company page `alumni` | Employer list with contact fields | Only alumni who opted in, with `role`, `isCurrent` and a `contact` object | Privacy: alumni choose whether to be listed |
| `averageRatings` | Always numbers | `null` for each rating when there are no reviews | Avoids showing 0 stars for unreviewed companies |
| Login | Email had to match letter case | Email is matched in any letter case | Bug fix: `Name@khi.iba.edu.pk` was refused |

### Added

| Endpoint | Purpose |
|---|---|
| `POST /auth/password-reset/` | Email a password reset link |
| `POST /auth/password-reset/confirm/` | Set a new password from the link |
| `GET /users/{id}/` | Someone's public profile |
| `DELETE /postings/{id}/` | Author deletes a posting |
| `GET /postings/mine/` | The alumnus's own postings, with application counts |
| `GET /applications/` | Same as `/applications/mine/`, with a `posting` filter |
| `GET` / `PATCH /applications/{id}/` | The applicant views one application, or updates a Shared one |
| `GET /reviews/mine/` | The user's own reviews |
| `GET` / `PATCH` / `DELETE /reviews/{id}/` | View, edit or delete your own review |
| `GET` / `POST` / `PATCH /profile/work/` | Alumni work history and the company page opt-in |
| `PATCH` / `DELETE /profile/work/{id}/` | Edit or remove a work history entry |

### Removed

- `appliedVia` on applications. The posting `type` already says whether the student applied in the app (Referral) or on the company site (Shared).

---

## 1. Basics

### Base URL

| Environment | URL |
|---|---|
| Local development | `http://localhost:8000/api/v1` |

Every path below is relative to the base URL. Requests and responses are JSON.

### Authentication

Log in with `POST /auth/login/` to get a token. Send it on every other request:

```
Authorization: Bearer <token>
```

- The token is a SimpleJWT access token. It lasts **1 day**.
- There is no logout endpoint. Tokens are stateless, so logging out means the frontend deletes its stored token.
- Accounts must confirm their email before they can log in or use protected endpoints.

SimpleJWT's standard routes are also available, outside `/v1`:

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/auth/token/` | `{ email, password }` | `{ refresh, access }` |
| POST | `/api/auth/token/refresh/` | `{ refresh }` | `{ access }` |

### Errors

Every error has the same shape:

```json
{ "code": 400, "message": "deadline: Deadline cannot be in the past." }
```

| Status | Meaning |
|---|---|
| 400 | Invalid input, or a rule was broken (closed posting, invalid status change) |
| 401 | Missing, invalid or expired token. Also wrong email or password at login |
| 403 | Logged in but not allowed (wrong role, not the owner, email not confirmed) |
| 404 | Not found, including malformed IDs |
| 409 | Duplicate (email registered, already applied, similar company name exists) |

### Pagination

List endpoints are paginated. Query parameters: `page` (default 1) and `pageSize` (default 10, maximum 50).

```json
{
  "count": 23,
  "next": "http://localhost:8000/api/v1/postings/?page=2",
  "previous": null,
  "results": [ ... ]
}
```

### Roles

| Role | How it is set | Extra abilities |
|---|---|---|
| Student | Graduation year after the current year | None |
| Alumni | Graduation year in the current year or earlier | Create and manage postings, manage Referral applicants, contact links, work history |

`role` is returned as `"Student"` or `"Alumni"`. The role can't be changed by the user.

---

## 2. Auth

### 2.1 `POST /auth/register/`

Creates an unconfirmed account and sends a confirmation email.

**Auth:** none

```json
{
  "email": "a.khan.30224@khi.iba.edu.pk",
  "password": "a-strong-password",
  "name": "Ali Khan",
  "program": "BS Computer Science",
  "graduationYear": 2027
}
```

- `email` must end in `@khi.iba.edu.pk`. It is stored in lowercase.
- `password` must pass Django's password rules (length, not too common, not all numbers, not too similar to the user's details).
- `graduationYear` must be between 1950 and 2100. It sets the role.

| Status | Body |
|---|---|
| 201 | `{ "message": "Account created. Check your email to confirm it.", "userId": "uuid" }` |
| 400 | Validation error (for example, not an IBA email, or a weak password) |
| 409 | `An account with this email already exists.` |

### 2.2 `GET /auth/confirm/{token}/`

Activates the account from the emailed link. Links last 24 hours. Alumni get an empty alumni profile.

**Auth:** none

| Status | Body |
|---|---|
| 200 | `{ "message": "Account activated. You can now log in." }` |
| 400 | Link invalid, or already used |
| 404 | Link expired, or account not found |

### 2.3 `POST /auth/login/`

**Auth:** none

```json
{ "email": "A.Khan.30224@khi.iba.edu.pk", "password": "..." }
```

The email is matched in any letter case.

**200**
```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": "uuid",
    "email": "a.khan.30224@khi.iba.edu.pk",
    "name": "Ali Khan",
    "program": "BS Computer Science",
    "graduationYear": 2027,
    "role": "Student",
    "isConfirmed": true
  }
}
```

| Status | Body |
|---|---|
| 401 | `Invalid email or password.` |
| 403 | `Account is not confirmed yet. Check your email for the confirmation link.` |

### 2.4 `POST /auth/password-reset/` (new)

Sends a reset link to the email if a confirmed, active account exists. The answer is the same either way, so the endpoint can't be used to find out which emails are registered.

**Auth:** none

```json
{ "email": "a.khan.30224@khi.iba.edu.pk" }
```

**200** `{ "message": "If an account exists for this email, a reset link has been sent." }`

### 2.5 `POST /auth/password-reset/confirm/` (new)

Sets a new password. `uid` and `token` come from the link `/reset-password/{uid}/{token}`. Links last 1 hour and stop working once used.

**Auth:** none

```json
{ "uid": "MjQ4...", "token": "c2x9k-...", "password": "new-strong-password" }
```

| Status | Body |
|---|---|
| 200 | `{ "message": "Password updated. You can now log in." }` |
| 400 | `This reset link is invalid or has expired.`, or a password rule message |

---

## 3. Own profile

### 3.1 `GET /profile/` (changed: was `/users/me/`)

**Auth:** Bearer, email confirmed

**200:** a [User](#user).

### 3.2 `PATCH /profile/` (changed: was `/users/me/`)

Only `name` and `program` can be changed. `email`, `role`, `graduationYear`, `id` and `isConfirmed` are locked: the email is the verified identity, and the role comes from the graduation year.

```json
{ "name": "Ali Ahmed Khan", "program": "BS Computer Science" }
```

| Status | Body |
|---|---|
| 200 | `{ "message": "Profile updated.", "user": User }` |
| 400 | `Name can't be empty.`, or `These fields can't be changed: email, graduationYear.` |

---

## 4. Alumni contact links

Alumni can share a WhatsApp number and a LinkedIn link. Sharing is **off** by default. When it is off, other users never see the links.

`/profile/contact/` and `/alumni-profile/me/` are the same endpoint. The old path is kept for compatibility.

**Auth:** Bearer, email confirmed, **Alumni only** (403 for students)

### 4.1 `GET /profile/contact/`

**200**
```json
{ "contactVisible": true, "whatsapp": "+923001234567", "linkedinUrl": "https://www.linkedin.com/in/ali-khan" }
```

### 4.2 `PATCH /profile/contact/`

Every field is optional. Send `""` or `null` to remove a link.

```json
{ "whatsapp": "0300-1234567", "linkedinUrl": "linkedin.com/in/ali-khan", "contactVisible": true }
```

- **WhatsApp** accepts `+92 300 1234567`, `0300-1234567`, `00923001234567` or a `wa.me` link. It is stored as `+923001234567`.
- **LinkedIn** must be a `linkedin.com/in/...` profile link. It is stored as `https://...`.
- Sharing can't be turned on without at least one link. Removing the last link turns sharing off automatically.

| Status | Body |
|---|---|
| 200 | `{ "message": "Sharing turned on.", "contact": { ... } }`. The message can also be `Contact links updated.`, `Sharing turned off.` or `Sharing turned off because no links are left.` |
| 400 | `Add a WhatsApp number or LinkedIn link before turning on sharing.`, or a format message |

### 4.3 `DELETE /profile/contact/`

Removes both links and turns sharing off.

**200** `{ "message": "Contact links removed.", "contact": { "contactVisible": false, "whatsapp": "", "linkedinUrl": "" } }`

---

## 5. Alumni work history (new)

An alumnus lists the companies they work or worked at, with one entry per company. The entry marked `isCurrent` becomes their current employer. They appear on those companies' pages only after they turn on `listedOnCompanyPages`, which is off by default.

**Auth:** Bearer, email confirmed, **Alumni only**

The response for every endpoint in this section:

```json
{
  "message": "Acme Software added.",
  "listedOnCompanyPages": false,
  "experiences": [
    { "id": "uuid", "company": { "id": "uuid", "name": "Acme Software" }, "role": "Backend Engineer", "isCurrent": true }
  ]
}
```

`GET` has no `message`. Current entries come first.

### 5.1 `GET /profile/work/`

**200:** the shape above.

### 5.2 `POST /profile/work/`

```json
{ "companyId": "uuid", "role": "Backend Engineer", "isCurrent": true }
```

Marking an entry current clears `isCurrent` on the others.

| Status | Body |
|---|---|
| 201 | The shape above |
| 400 | `Enter your role at this company.`, or `Company not found.` |
| 409 | `Acme Software is already in your work history. Edit it instead.` |

### 5.3 `PATCH /profile/work/`

Turns listing on company pages on or off.

```json
{ "listedOnCompanyPages": true }
```

| Status | Body |
|---|---|
| 200 | The shape above |
| 400 | `Add a company you work or worked at before showing yourself on company pages.` |

### 5.4 `PATCH /profile/work/{id}/`

Changes `role` and/or `isCurrent`. The company can't change: remove the entry and add a new one.

| Status | Body |
|---|---|
| 200 | `message: "Work history updated."` and the shape above |
| 400 | `The company can't be changed. Remove this entry and add a new one.` |
| 404 | `Work history entry not found.` (including someone else's entry) |

### 5.5 `DELETE /profile/work/{id}/`

**200:** `message: "Acme Software removed."`. If it was the last entry, listing is turned off and the message says so.

---

## 6. Public user profiles

### 6.1 `GET /users/{id}/` (new)

Someone's public profile. Used for "Posted by" links and alumni on company pages. Never includes the email.

**Auth:** Bearer, email confirmed

**200**
```json
{
  "id": "uuid",
  "name": "Sara Ahmed",
  "program": "BBA",
  "graduationYear": 2021,
  "role": "Alumni",
  "alumniProfile": {
    "currentEmployer": { "id": "uuid", "name": "Indus Fintech" },
    "contactVisible": true,
    "whatsapp": "+923001234567",
    "linkedinUrl": "https://www.linkedin.com/in/sara-ahmed"
  }
}
```

- `alumniProfile` is `null` for students.
- `whatsapp` and `linkedinUrl` are `null` unless `contactVisible` is true.

**404:** user not found, or not confirmed.

---

## 7. Companies

All three endpoints share one list of companies, used by Create Posting, Write a Review and Work History, so there are no duplicates like "Google" and "Google Pakistan".

### 7.1 `GET /companies/`

**Auth:** Bearer

| Query | Type | Description |
|---|---|---|
| `search` | string | Case-insensitive partial match on the name |
| `page`, `pageSize` | integer | Pagination |

**200:** paginated `[{ "id": "uuid", "name": "Acme Software", "industry": "Software" }]`, ordered by name.

### 7.2 `POST /companies/`

Adds a company after a search finds nothing.

**Auth:** Bearer

```json
{ "name": "Acme Software", "industry": "Software" }
```

`industry` is optional.

| Status | Body |
|---|---|
| 201 | `{ "id": "uuid", "name": "Acme Software", "industry": "Software" }` |
| 400 | Validation error |
| 409 | `A similar company already exists: "Acme Software". Select it instead of adding a new one.` Names are compared ignoring case, punctuation and endings like Ltd, Pvt, Inc |

### 7.3 `GET /companies/{id}/`

The company page. It is built from current data on every request.

**Auth:** Bearer, email confirmed

**200**
```json
{
  "id": "uuid",
  "name": "Acme Software",
  "industry": "Software",
  "averageRatings": { "culture": 4.3, "learning": 4.0, "compensation": 3.7 },
  "reviews": [
    {
      "id": "uuid",
      "companyId": "uuid",
      "cultureRating": 5,
      "learningRating": 4,
      "compensationRating": 4,
      "comment": "Good mentorship for interns.",
      "createdAt": "2026-12-01T10:15:00Z"
    }
  ],
  "alumni": [
    {
      "userId": "uuid",
      "name": "Sara Ahmed",
      "role": "Backend Engineer",
      "graduationYear": 2021,
      "isCurrent": true,
      "contact": { "whatsapp": "+923001234567", "linkedinUrl": null }
    }
  ]
}
```

- `averageRatings` values are rounded to 1 decimal place, or `null` when there are no reviews.
- Reviews are newest first and never include the reviewer.
- `alumni` lists only alumni who turned on `listedOnCompanyPages`: current employees first, then the most recent graduates.
- `contact` is `null` unless the alumnus shares their contact links.

**404:** `Company not found.`

---

## 8. Postings

| Type | How students apply | Fields |
|---|---|---|
| **Referral** | Inside the app, with an optional cover note. The alumnus reviews applicants | `requirements` and `deadline` are required. `externalUrl` is null |
| **Shared** | On the company's own site. The app records it so the student can track it | `externalUrl` is required. `requirements` and `deadline` are null |

### 8.1 `GET /postings/`

Lists **Active** postings. Filters are combined with AND.

**Auth:** Bearer

| Query | Values | Description |
|---|---|---|
| `company` | uuid | One company |
| `roleType` | `internship`, `fulltime` | |
| `type` | `Referral`, `Shared` | |
| `ordering` | `createdAt`, `deadline`, `title`, with `-` for descending | Default `-createdAt` |
| `page`, `pageSize` | integer | Pagination |

**200:** paginated [Posting](#posting) objects.
**400:** an invalid filter value (for example `roleType: Must be internship or fulltime.`).

The home page calls `GET /postings/?pageSize=3` for the latest postings.

### 8.2 `POST /postings/`

**Auth:** Bearer, **Alumni only**

```json
{
  "type": "Referral",
  "title": "Backend Developer Intern",
  "description": "Work on our Django services.",
  "requirements": "Python, SQL, Git",
  "deadline": "2027-01-31",
  "externalUrl": null,
  "roleType": "internship",
  "companyId": "uuid"
}
```

- Referral: `requirements` and `deadline` are required, and the deadline can't be in the past.
- Shared: `externalUrl` is required.

| Status | Body |
|---|---|
| 201 | [Posting](#posting) with `status: "Active"` |
| 400 | `requirements: Required for Referral postings.`, `externalUrl: Required for Shared postings.`, `companyId: Company not found.` |
| 403 | `Only alumni can do this.` |

### 8.3 `GET /postings/mine/` (new)

The alumnus's own postings, Active and Closed, newest first.

**Auth:** Bearer, **Alumni only**

| Query | Values |
|---|---|
| `status` | `Active`, `Closed` |
| `type` | `Referral`, `Shared` |
| `page`, `pageSize` | integer |

**200:** paginated list:
```json
{
  "id": "uuid",
  "type": "Referral",
  "title": "Backend Developer Intern",
  "roleType": "internship",
  "status": "Active",
  "deadline": "2027-01-31",
  "company": { "id": "uuid", "name": "Acme Software" },
  "applicationCount": 4,
  "createdAt": "2026-12-01T09:00:00Z"
}
```

`applicationCount` is `null` for Shared postings, because students track those themselves.

### 8.4 `GET /postings/{id}/`

Any posting, Active or Closed.

**Auth:** Bearer

**200:** [Posting](#posting). **404:** `Posting not found.`

### 8.5 `PUT /postings/{id}/` (changed: was `PATCH`)

The author edits the posting. Send the same body as `POST /postings/`.

- `type` must stay the same, because existing applications are tracked by type.
- The company and every other field can change.
- An existing deadline that has already passed can be kept. A new deadline can't be in the past.

**Auth:** Bearer, author only

| Status | Body |
|---|---|
| 200 | Updated [Posting](#posting) |
| 400 | `type: Posting type can't be changed.`, or the same validation as create |
| 403 | `You can only edit your own postings.` |
| 404 | `Posting not found.` |

### 8.6 `PATCH /postings/{id}/close/`

Sets `status` to `Closed`. The posting disappears from browsing and new applications are refused. Existing applications are kept. Calling it again changes nothing.

**Auth:** Bearer, email confirmed, author only

| Status | Body |
|---|---|
| 200 | [Posting](#posting) with `status: "Closed"` |
| 403 | `You can only close your own postings.` |
| 404 | `Posting not found.` |

### 8.7 `DELETE /postings/{id}/` (new)

Permanently deletes the posting and its applications. The frontend suggests closing instead when a posting has applicants.

**Auth:** Bearer, author only

| Status | Body |
|---|---|
| 204 | Empty |
| 403 | `You can only delete your own postings.` |
| 404 | `Posting not found.` |

---

## 9. Applications

### Status rules

```
Applied ──► Interviewing ──► Offer
   │              │
   └──────────────┴──► Rejected
```

- Status only moves forward, and stages can be skipped (Applied to Offer is allowed).
- `Rejected` can be set from any open stage.
- `Offer` and `Rejected` are final.

| Posting type | Who updates the status | Email |
|---|---|---|
| Referral | The alumnus who posted it (`trackedBy: "alumni"`) | The student is emailed on every change |
| Shared | The student (`trackedBy: "student"`) | None |

### 9.1 `POST /postings/{id}/apply/`

**Auth:** Bearer, email confirmed

```json
{ "coverNote": "I have built two Django projects..." }
```

`coverNote` is optional, up to 1000 characters, and only kept for Referral postings. For Shared postings, send `{}` when the student opens the external link.

| Status | Body |
|---|---|
| 201 | [Application](#application) with `status: "Applied"` |
| 400 | `This posting is closed.`, or `The deadline for this posting has passed.` |
| 403 | `You can't apply to your own posting.` |
| 404 | `Posting not found.` |
| 409 | `You have already applied to this posting.` |

### 9.2 `GET /applications/mine/` and `GET /applications/`

The user's own applications, most recently updated first.

**Auth:** Bearer, email confirmed

| Query | Values |
|---|---|
| `status` | `Applied`, `Interviewing`, `Offer`, `Rejected` |
| `posting` | uuid, to check whether the user applied to one posting |
| `page`, `pageSize` | integer |

**200:** paginated [Application](#application) objects.

### 9.3 `GET /applications/{id}/` (new)

**Auth:** Bearer, the applicant only

| Status | Body |
|---|---|
| 200 | [Application](#application) |
| 403 | `You can only view your own applications.` |
| 404 | `Application not found.` |

### 9.4 `PATCH /applications/{id}/` (new)

The applicant updates a **Shared** application. Body: `{ "status": "Interviewing" }`.

| Status | Body |
|---|---|
| 200 | [Application](#application) |
| 403 | `On Referral postings, the alumnus who posted it updates the status.` |

### 9.5 `GET /applications/manage/`

Applications to the alumnus's own **Referral** postings. Shared postings never appear here.

**Auth:** Bearer, **Alumni only**

| Query | Values |
|---|---|
| `postingId` | uuid, to show one posting's applicants |
| `page`, `pageSize` | integer |

**200:** paginated list:
```json
{
  "id": "uuid",
  "posting": { "id": "uuid", "title": "Backend Developer Intern", "type": "Referral", "status": "Active", "company": "Acme Software" },
  "applicant": { "id": "uuid", "name": "Ali Khan", "email": "a.khan.30224@khi.iba.edu.pk", "program": "BS Computer Science", "graduationYear": 2027 },
  "status": "Applied",
  "coverNote": "I have built two Django projects...",
  "appliedAt": "2026-12-02T08:00:00Z",
  "statusUpdatedAt": "2026-12-02T08:00:00Z"
}
```

### 9.6 `PATCH /applications/{id}/status/`

One endpoint for both roles. The server decides who is allowed (see [Status rules](#status-rules)).

**Auth:** Bearer, email confirmed

```json
{ "status": "Interviewing" }
```

| Status | Body |
|---|---|
| 200 | [Application](#application) |
| 400 | `Status must be Applied, Interviewing, Offer or Rejected.`, `Status can't move back from Interviewing to Applied.`, `This application is already Offer and can't be changed.` |
| 403 | `You can't update the status of this application.` |
| 404 | `Application not found.` |

On a Referral posting, the email is sent after the change is saved. If the email fails, the status change is still kept.

---

## 10. Reviews

Any confirmed user can review any company. The reviewer is stored for moderation in the admin panel but is **never** returned by the API.

### 10.1 `POST /reviews/`

**Auth:** Bearer, email confirmed

```json
{ "companyId": "uuid", "cultureRating": 4, "learningRating": 5, "compensationRating": 3, "comment": "Great mentors." }
```

Each rating is a whole number from 1 to 5. `comment` is optional, up to 2000 characters.

| Status | Body |
|---|---|
| 201 | [Review](#review) |
| 400 | Validation error, for example `cultureRating: Ensure this value is less than or equal to 5.` |
| 404 | `Company not found.` |

### 10.2 `GET /reviews/mine/` (new)

The user's own reviews, newest first. Paginated [Review](#review) objects, each with `company: { id, name }`.

### 10.3 `GET /reviews/{id}/` (new)

The reviewer only. Returns a Review with `company`.

### 10.4 `PATCH /reviews/{id}/` (new)

Any of `cultureRating`, `learningRating`, `compensationRating` and `comment`. The company can't change.

| Status | Body |
|---|---|
| 200 | Review with `company` |
| 400 | `companyId: The company of a review can't be changed.` |
| 403 | `You can only change your own reviews.` |
| 404 | `Review not found.` |

### 10.5 `DELETE /reviews/{id}/` (new)

**204** on success. Same 403 and 404 as above. The company's averages update straight away.

---

## 11. Data models

### User
| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `email` | string | Lowercase `@khi.iba.edu.pk`. Read-only |
| `name` | string | Editable |
| `program` | string | Editable |
| `graduationYear` | integer | Read-only |
| `role` | `"Student"` / `"Alumni"` | Read-only, set from `graduationYear` |
| `isConfirmed` | boolean | True after the email link is opened |

### Posting
| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `type` | `"Referral"` / `"Shared"` | Can't change after creation |
| `title`, `description` | string | |
| `requirements` | string or null | Referral only |
| `deadline` | date (`YYYY-MM-DD`) or null | Referral only |
| `externalUrl` | url or null | Shared only |
| `roleType` | `"internship"` / `"fulltime"` | |
| `status` | `"Active"` / `"Closed"` | |
| `company` | `{ id, name, industry }` | |
| `createdBy` | uuid | The author. Use `GET /users/{id}/` for their name |
| `createdAt` | datetime | |

### Application
| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `posting` | `{ id, title, type, status, company }` | `company` is the company name |
| `status` | `"Applied"` / `"Interviewing"` / `"Offer"` / `"Rejected"` | |
| `coverNote` | string | Empty for Shared postings |
| `trackedBy` | `"student"` / `"alumni"` | Who updates the status |
| `canUpdate` | boolean | True when the applicant can update it (Shared) |
| `appliedAt` | datetime | |
| `statusUpdatedAt` | datetime | |

### Review
| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `companyId` | uuid | |
| `cultureRating`, `learningRating`, `compensationRating` | integer 1 to 5 | |
| `comment` | string or null | |
| `createdAt` | datetime | |
| `company` | `{ id, name }` | Only in the owner's own views (`/reviews/mine/`, `/reviews/{id}/`) |

### Company
| Field | Type |
|---|---|
| `id` | uuid |
| `name` | string, unique |
| `industry` | string or null |

---

## 12. Endpoint summary

"Confirmed" means a valid token for an account whose email is confirmed.

| # | Method | Path | Who | Status |
|---|---|---|---|---|
| 1 | POST | `/auth/register/` | Public | |
| 2 | GET | `/auth/confirm/{token}/` | Public | |
| 3 | POST | `/auth/login/` | Public | Changed |
| 4 | POST | `/auth/password-reset/` | Public | New |
| 5 | POST | `/auth/password-reset/confirm/` | Public | New |
| 6 | GET | `/profile/` | Confirmed | Changed path |
| 7 | PATCH | `/profile/` | Confirmed | Changed path |
| 8 | GET, PATCH, DELETE | `/profile/contact/` (also `/alumni-profile/me/`) | Alumni | Changed |
| 9 | GET, POST, PATCH | `/profile/work/` | Alumni | New |
| 10 | PATCH, DELETE | `/profile/work/{id}/` | Alumni, owner | New |
| 11 | GET | `/users/{id}/` | Confirmed | New |
| 12 | GET | `/companies/` | Logged in | |
| 13 | POST | `/companies/` | Logged in | |
| 14 | GET | `/companies/{id}/` | Confirmed | Changed |
| 15 | GET | `/postings/` | Logged in | Changed |
| 16 | POST | `/postings/` | Alumni | |
| 17 | GET | `/postings/mine/` | Alumni | New |
| 18 | GET | `/postings/{id}/` | Logged in | |
| 19 | PUT | `/postings/{id}/` | Author | Changed (was PATCH) |
| 20 | DELETE | `/postings/{id}/` | Author | New |
| 21 | PATCH | `/postings/{id}/close/` | Author | |
| 22 | POST | `/postings/{id}/apply/` | Confirmed | Changed |
| 23 | GET | `/applications/mine/`, `/applications/` | Confirmed | Changed |
| 24 | GET, PATCH | `/applications/{id}/` | Applicant | New |
| 25 | GET | `/applications/manage/` | Alumni | Changed |
| 26 | PATCH | `/applications/{id}/status/` | Applicant (Shared) or author (Referral) | Changed |
| 27 | POST | `/reviews/` | Confirmed | |
| 28 | GET | `/reviews/mine/` | Confirmed | New |
| 29 | GET, PATCH, DELETE | `/reviews/{id}/` | Reviewer | New |
