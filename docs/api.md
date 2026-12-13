# KanjiHanzi Studio — API Reference

REST API for the KanjiHanzi Studio web application. This document reflects the
endpoints implemented in `apps/api` and the shared contracts in
`packages/shared`. The authoritative contract for endpoint intent and product
semantics is the [PRD section 20](../kanjihanzi-studio-prd-system-design.md#20-api-design-and-contracts);
where this document and the code differ, the code wins for the current build.

- **Base URL (local):** `http://localhost:4000/api/v1`
- **Web base URL (local):** `http://localhost:3000`
- **OpenAPI / Swagger UI:** `http://localhost:4000/docs`
- **Health probes (outside the `/api/v1` prefix):** `/health`, `/health/ready`

## Conventions

These apply to every endpoint ([PRD 20.1](../kanjihanzi-studio-prd-system-design.md#201-api-conventions)).

| Concern       | Rule                                                                |
| ------------- | ------------------------------------------------------------------- |
| Body format   | JSON (`Content-Type: application/json`)                             |
| Identifiers   | UUID v4 strings                                                     |
| Timestamps    | ISO-8601 UTC strings (e.g. `2026-12-12T04:00:00.000Z`)              |
| Auth          | Signed HttpOnly session cookie `kh_session` (set by register/login) |
| Validation    | `class-validator` DTOs at the API boundary; unknown fields rejected |
| Errors        | Consistent error envelope with machine-readable `code`              |
| Pagination    | Cursor pagination for larger lists (`limit` + `cursor`)             |
| Rate limiting | Register, login, and analytics ingestion are rate-limited           |

### Success envelope

Every `2xx` body is wrapped in `data`. Most responses also omit `meta`:

```json
{ "data": {} }
```

Paginated lists use a top-level `page` object instead of `meta`:

```json
{
  "data": [],
  "page": { "limit": 20, "nextCursor": "opaque-or-null" }
}
```

### Error envelope

Every non-`2xx` response uses this shape ([PRD 20.1](../kanjihanzi-studio-prd-system-design.md#201-api-conventions)):

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Invalid request",
  "details": [{ "field": "characterId", "message": "characterId must be a valid UUID" }],
  "timestamp": "2026-12-12T04:00:00.000Z",
  "path": "/api/v1/practice/attempts"
}
```

`code` values are defined in `packages/shared/src/api/envelope.ts`
(`ApiErrorCode`), including `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`,
`NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `EMAIL_ALREADY_REGISTERED`,
`INVALID_CREDENTIALS`, `SESSION_EXPIRED`, `IDEMPOTENCY_KEY_REUSED`,
`UNKNOWN_DATASET_VERSION`, and `REVIEW_ITEM_NOT_FOUND`.

### Pagination

Requests accept `?limit=<1..100>&cursor=<opaque>` ([PRD 20.10](../kanjihanzi-studio-prd-system-design.md#2010-api-pagination)).
Responses return `page.nextCursor`, which is `null` when the list is exhausted.

## Authentication

| Method | Path                 | Auth           | Purpose                                 |
| ------ | -------------------- | -------------- | --------------------------------------- |
| POST   | `/auth/register`     | Public         | Create account and open a session       |
| POST   | `/auth/login`        | Public         | Authenticate and open a session         |
| POST   | `/auth/refresh`      | Session cookie | Rotate the session id and renew expiry  |
| POST   | `/auth/logout`       | Authenticated  | Revoke the session and clear the cookie |
| GET    | `/users/me`          | Authenticated  | Current user profile                    |
| PATCH  | `/users/me`          | Authenticated  | Update display name / language / script |
| GET    | `/users/me/settings` | Authenticated  | Current language and script settings    |
| PATCH  | `/users/me/settings` | Authenticated  | Update language and script settings     |

The session is a signed HttpOnly cookie named `kh_session`
(`SESSION_SECRET` signs it). Register and login return the public user and set
the cookie; they never return password hashes.

### POST /auth/register

Request:

```json
{
  "email": "learner@example.com",
  "password": "ExamplePassword123!",
  "displayName": "Learner"
}
```

Response `201`:

```json
{
  "data": {
    "user": {
      "id": "6f4c2f8e-6a3d-4b1e-9f2a-1c2d3e4f5a6b",
      "email": "learner@example.com",
      "displayName": "Learner"
    }
  }
}
```

Errors: `400` (password policy / validation), `409` (email already
registered), `429` (rate limit: 5 requests / 60s).

### POST /auth/login

Request:

```json
{ "email": "learner@example.com", "password": "ExamplePassword123!" }
```

Response `200` is the same `AuthResponse` shape as register. Errors: `401`
(`INVALID_CREDENTIALS`), `429` (10 requests / 60s).

### POST /auth/refresh

No body. Rotates the session id and renews expiry, returning the current user.
Returns `401` (`SESSION_EXPIRED`) and clears the cookie if the session is
missing, invalid or expired.

### POST /auth/logout

Requires a session. Revokes it and clears the cookie. Returns:

```json
{ "data": { "loggedOut": true } }
```

### GET /users/me

Returns the full profile (`UserProfile`):

```json
{
  "data": {
    "id": "6f4c2f8e-6a3d-4b1e-9f2a-1c2d3e4f5a6b",
    "email": "learner@example.com",
    "displayName": "Learner",
    "role": "USER",
    "preferredLanguage": "ja",
    "preferredScriptVariant": "JAPANESE_KANJI",
    "createdAt": "2026-12-12T04:00:00.000Z",
    "updatedAt": "2026-12-12T04:00:00.000Z"
  }
}
```

### PATCH /users/me

All fields optional:

```json
{
  "displayName": "Learner",
  "preferredLanguage": "zh",
  "preferredScriptVariant": "CHINESE_SIMPLIFIED"
}
```

Returns the updated `UserProfile`. `preferredLanguage` is `"ja"` or `"zh"`.

### GET /users/me/settings and PATCH /users/me/settings

Settings are the `preferredLanguage` and `preferredScriptVariant` subset:

```json
{
  "data": {
    "preferredLanguage": "ja",
    "preferredScriptVariant": "JAPANESE_KANJI"
  }
}
```

## Languages

| Method | Path         | Auth   | Purpose                               |
| ------ | ------------ | ------ | ------------------------------------- |
| GET    | `/languages` | Public | List supported languages (`ja`, `zh`) |

Response `200`:

```json
{
  "data": [
    { "id": "…", "code": "ja", "name": "Japanese" },
    { "id": "…", "code": "zh", "name": "Chinese" }
  ]
}
```

## Learning tracks, levels and lessons

| Method | Path                  | Auth   | Purpose                                         |
| ------ | --------------------- | ------ | ----------------------------------------------- |
| GET    | `/tracks`             | Public | List learning tracks                            |
| GET    | `/tracks/:id`         | Public | Track detail                                    |
| GET    | `/tracks/:id/levels`  | Public | Ordered levels of a track                       |
| GET    | `/levels/:id/lessons` | Public | Published lessons of a level (paginated)        |
| GET    | `/lessons/:id`        | Public | Published lesson detail with ordered characters |

### GET /tracks

Optional query `?language=ja|zh`.

```json
{
  "data": [
    {
      "id": "…",
      "code": "ja-jlpt",
      "name": "Japanese Kanji",
      "language": "ja",
      "levels": [
        { "code": "N5", "name": "N5 Beginner" },
        { "code": "N4", "name": "N4 Elementary" }
      ]
    }
  ]
}
```

### GET /tracks/:id/levels

Returns `LevelSummary[]` with `id`, `trackId`, `code`, `name`, `sortOrder`,
`description`. Returns `404` (`TRACK_NOT_FOUND`) if the track is missing.

### GET /levels/:id/lessons

Cursor-paginated over published lessons ordered by `sort_order`
([PRD 20.3](../kanjihanzi-studio-prd-system-design.md#203-learning-track-apis)). Query
`?limit=20&cursor=…`. Returns `{ data: LessonSummary[], page }`; `404` if the
level is missing.

```json
{
  "data": [
    {
      "id": "…",
      "levelId": "…",
      "title": "Lesson 01 — Numbers",
      "sortOrder": 0,
      "estimatedMinutes": 8,
      "status": "PUBLISHED"
    }
  ],
  "page": { "limit": 20, "nextCursor": null }
}
```

### GET /lessons/:id

Returns `LessonDetail`, which extends `LessonSummary` with `description` and an
ordered `characters` array:

```json
{
  "data": {
    "id": "…",
    "levelId": "…",
    "title": "Lesson 01 — Numbers",
    "sortOrder": 0,
    "estimatedMinutes": 8,
    "status": "PUBLISHED",
    "description": "Numbers and counting",
    "characters": [
      { "characterId": "…", "glyph": "一", "sortOrder": 0 },
      { "characterId": "…", "glyph": "二", "sortOrder": 1 }
    ]
  }
}
```

## Characters and stroke data

| Method | Path                          | Auth   | Purpose                            |
| ------ | ----------------------------- | ------ | ---------------------------------- |
| GET    | `/characters/:id/stroke-data` | Public | Published stroke-asset metadata    |
| GET    | `/characters/:id/vocabulary`  | Public | Example vocabulary for a character |

### GET /characters/:id/stroke-data

Returns the latest `VERIFIED` stroke set for the character
([PRD 20.5](../kanjihanzi-studio-prd-system-design.md#205-stroke-data-api)). The
current build resolves the script variant to `JAPANESE_KANJI`; the response
includes `scriptVariant` so clients can branch on it. Returns `404`
(`STROKE_DATA_NOT_FOUND`) when no published set exists.

```json
{
  "data": {
    "characterId": "…",
    "scriptVariant": "JAPANESE_KANJI",
    "writingStandard": "JAPANESE_STANDARD",
    "datasetVersion": "seed-2026.01",
    "strokeCount": 4,
    "directionVerified": false,
    "qualityStatus": "VERIFIED",
    "coordinateSystem": { "width": 1000, "height": 1000 },
    "assetUrl": "https://cdn.example.com/strokes/JAPANESE_KANJI/…/seed-2026.01/sha256:….json",
    "checksum": "sha256:…"
  }
}
```

`assetUrl` is an immutable, cacheable public URL. Do not expose private bucket
URLs. The browser fetches the asset from `assetUrl` to render animation and to
evaluate attempts.

### GET /characters/:id/vocabulary

Returns `CharacterVocabularyItem[]` (possibly empty). `400` for a non-UUID id,
`404` if the character does not exist.

```json
{
  "data": [{ "id": "…", "term": "日本", "reading": "にほん", "meaning": "Japan", "language": "ja" }]
}
```

## Practice

Practice attempts are evaluated in the browser, then summarized and posted to
the API for signed-in users ([PRD 17.12](../kanjihanzi-studio-prd-system-design.md#1712-evaluation-location),
[PRD 20.6](../kanjihanzi-studio-prd-system-design.md#206-practice-apis)). Guests
persist attempts locally in IndexedDB and can sync later. None of these
endpoints accepts raw pointer trajectories, only per-stroke scores and error
codes.

| Method | Path                               | Auth          | Purpose                              |
| ------ | ---------------------------------- | ------------- | ------------------------------------ |
| POST   | `/practice/attempts`               | Authenticated | Save a writing attempt               |
| GET    | `/practice/attempts`               | Authenticated | List the user's attempts (paginated) |
| GET    | `/practice/attempts/:id`           | Authenticated | Attempt detail with stroke results   |
| GET    | `/practice/characters/:id/history` | Authenticated | All attempts for one character       |

### POST /practice/attempts

Requires an `Idempotency-Key` header matching `body.idempotencyKey`
([PRD 20.6](../kanjihanzi-studio-prd-system-design.md#206-practice-apis)). If the
same user reuses a key, the API returns the original attempt with
`saved: false` instead of writing a duplicate.

```http
POST /api/v1/practice/attempts
Idempotency-Key: 7e1a2de9-6f2f-48d5-8e2a-123456789abc
```

```json
{
  "idempotencyKey": "7e1a2de9-6f2f-48d5-8e2a-123456789abc",
  "characterId": "…",
  "lessonId": "…",
  "mode": "FREEHAND",
  "datasetVersion": "seed-2026.01",
  "algorithmVersion": "stroke-eval-1.0.0",
  "totalStrokes": 4,
  "passedStrokes": 3,
  "mistakeCount": 1,
  "overallScore": 86,
  "durationMs": 12000,
  "result": "NEEDS_IMPROVEMENT",
  "strokeResults": [
    { "strokeIndex": 0, "score": 100, "passed": true, "errors": [] },
    {
      "strokeIndex": 1,
      "score": 62,
      "passed": false,
      "errors": ["END_POINT_MISMATCH"],
      "metrics": { "endDistance": 0.14 }
    }
  ]
}
```

Response `201`:

```json
{
  "data": {
    "id": "…",
    "result": "NEEDS_IMPROVEMENT",
    "overallScore": 86,
    "saved": true
  }
}
```

Validation rules ([PRD 20.6](../kanjihanzi-studio-prd-system-design.md#206-practice-apis)):
`mode` is `TRACE | FREEHAND | REVIEW`; `result` is
`PASSED | NEEDS_IMPROVEMENT | INCOMPLETE`; scores are `0..100`; stroke indexes
are unique and zero-based; `datasetVersion` must be known for the character
(else `400 UNKNOWN_DATASET_VERSION`). The attempt, its per-stroke rows, and the
progress mastery update are persisted in one transaction.

### GET /practice/attempts

Query: `characterId`, `lessonId`, `mode`, `limit`, `cursor`. Returns
`{ data: PracticeAttemptRecord[], page }`.

### GET /practice/attempts/:id

Returns `AttemptDetail` = attempt record plus `strokeResults[]`. `404`
(`ATTEMPT_NOT_FOUND`) if not owned by the caller.

### GET /practice/characters/:id/history

```json
{
  "data": {
    "characterId": "…",
    "attempts": [],
    "bestScore": 92,
    "practiceCount": 5
  }
}
```

## Review

Spaced-repetition review queue ([PRD 20.8](../kanjihanzi-studio-prd-system-design.md#208-review-apis),
[PRD 24](../kanjihanzi-studio-prd-system-design.md#24-progress-mastery-and-spaced-repetition)).
All endpoints require authentication.

| Method | Path               | Auth          | Purpose                    |
| ------ | ------------------ | ------------- | -------------------------- |
| GET    | `/review/due`      | Authenticated | Due characters (paginated) |
| POST   | `/review/complete` | Authenticated | Submit a review outcome    |
| GET    | `/review/stats`    | Authenticated | Review statistics          |

### GET /review/due

Query: `?language=ja|zh&limit=20&cursor=…`. Returns `ReviewDueItem[]` with
`characterId`, `glyph`, `language`, `scriptVariant`, `strokeCount`, `meanings`,
`dueAt`, `intervalDays`, `suggestedAction` (`PRACTICE | REVIEW | FOCUS_MISTAKES`).

### POST /review/complete

```json
{ "characterId": "…", "outcome": "GOOD" }
```

`outcome` is `FAILED | DIFFICULT | GOOD | EASY`. Response:

```json
{
  "data": {
    "characterId": "…",
    "outcome": "GOOD",
    "nextReviewAt": "2026-12-15T04:00:00.000Z",
    "intervalDays": 3
  }
}
```

Errors: `400` (`INVALID_REVIEW_OUTCOME`), `404` (`REVIEW_ITEM_NOT_FOUND`).

### GET /review/stats

```json
{
  "data": {
    "dueCount": 12,
    "scheduledCount": 40,
    "reviewedLast7Days": 18,
    "averageIntervalDays": 4.2
  }
}
```

## Progress

This group is specified by [PRD 20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)
and is consumed by the web dashboard (`/progress/summary`, `/progress/tracks/:id`,
`/progress/characters`, `/progress/lessons`, `/progress/sync`). See
[Planned and in-progress endpoints](#planned-and-in-progress-endpoints) for
current implementation status.

### POST /progress/sync (guest progress import)

Imports a bounded batch of guest progress records with a client-generated
`batchId` for idempotent import ([PRD 23.2](../kanjihanzi-studio-prd-system-design.md#232-sync-flow)):

```json
{
  "batchId": "…",
  "records": [
    {
      "recordId": "…",
      "schemaVersion": 1,
      "characterId": "…",
      "practiceCount": 3,
      "successfulCount": 2,
      "bestScore": 88,
      "lastPracticedAt": "2026-12-12T04:00:00.000Z",
      "lessonCompleted": false
    }
  ]
}
```

Response:

```json
{
  "data": {
    "batchId": "…",
    "importedRecords": 1,
    "skippedRecords": 0,
    "characters": [],
    "lessons": []
  }
}
```

## Analytics

| Method | Path                       | Auth   | Purpose                          |
| ------ | -------------------------- | ------ | -------------------------------- |
| POST   | `/analytics/events`        | Public | Ingest a batch of product events |
| GET    | `/admin/analytics/summary` | Admin  | Daily event counts by name       |

### POST /analytics/events

Accepts up to 100 events; no PII and no handwriting traces
([PRD 4.4](../kanjihanzi-studio-prd-system-design.md#44-goals-non-goals-and-success-metrics)).
Rate-limited (120 requests / 60s). Returns `202` (partial acceptance possible).

```json
{
  "events": [
    {
      "name": "writing_attempt_submitted",
      "anonymousId": "…",
      "ts": "2026-12-12T04:00:00.000Z",
      "props": { "mode": "FREEHAND", "overallScore": 86 }
    }
  ]
}
```

```json
{ "data": { "accepted": 1, "rejected": 0 } }
```

## Admin

All admin routes require an authenticated `ADMIN` role and record an audit log
entry for every mutation ([PRD 20.9](../kanjihanzi-studio-prd-system-design.md#209-admin-apis),
[PRD 29.3](../kanjihanzi-studio-prd-system-design.md#293-audit-logging)).

| Method | Path                              | Auth  | Purpose                                            |
| ------ | --------------------------------- | ----- | -------------------------------------------------- |
| POST   | `/admin/characters`               | Admin | Create character (with optional readings/meanings) |
| PATCH  | `/admin/characters/:id`           | Admin | Update character                                   |
| POST   | `/admin/lessons`                  | Admin | Create lesson (optional character links)           |
| PATCH  | `/admin/lessons/:id`              | Admin | Update lesson / character links                    |
| POST   | `/admin/stroke-data/import`       | Admin | Import stroke dataset as a draft set               |
| POST   | `/admin/stroke-data/:id/validate` | Admin | Run quality checks                                 |
| POST   | `/admin/stroke-data/:id/publish`  | Admin | Publish the immutable version                      |
| GET    | `/admin/audit-logs`               | Admin | Paginated audit log listing                        |

### POST /admin/characters

```json
{
  "glyph": "日",
  "unicodeSequence": "U+65E5",
  "languageCode": "ja",
  "scriptVariant": "JAPANESE_KANJI",
  "strokeCount": 4,
  "meaningSummary": "sun, day",
  "radical": "日",
  "writingStandard": "JAPANESE_STANDARD",
  "status": "DRAFT",
  "readings": [{ "type": "ONYOMI", "value": "ニチ" }],
  "meanings": [{ "meaning": "sun", "language": "en" }]
}
```

Returns `CharacterSummary`. `409` on duplicate
`(languageCode, scriptVariant, unicodeSequence)`.

### POST /admin/lessons

```json
{
  "levelId": "…",
  "title": "Lesson 01 — Numbers",
  "sortOrder": 0,
  "estimatedMinutes": 8,
  "status": "PUBLISHED",
  "characters": [
    { "characterId": "…", "sortOrder": 0 },
    { "characterId": "…", "sortOrder": 1 }
  ]
}
```

Returns `{ "data": { "id": "…" } }`.

### POST /admin/stroke-data/import

Creates a draft `UNVERIFIED` stroke set with provenance and a generated asset
key/checksum ([PRD 21](../kanjihanzi-studio-prd-system-design.md#21-data-ingestion-provenance-and-licensing)).
Request body is `ImportStrokeDataRequest` (character id, script variant,
writing standard, dataset version, coordinate system, reference strokes, and a
`source` object with name/url/license/notes). Returns
`{ "data": { "strokeSetId": "…" } }`.

### POST /admin/stroke-data/:id/validate

Runs quality checks and moves `UNVERIFIED` to `REVIEWED` when valid:

```json
{ "data": { "strokeSetId": "…", "valid": true, "issues": [] } }
```

### POST /admin/stroke-data/:id/publish

Requires `REVIEWED` or `VERIFIED` status, marks the set `VERIFIED`, and
supersedes prior published versions for the character. Returns
`{ "data": { "strokeSetId": "…", "datasetVersion": "…", "publishedAt": "…" } }`.

### GET /admin/audit-logs

Cursor-paginated (`limit`, `cursor`). Returns `{ data, page }` of audit entries
with `adminUserId`, `action`, `entityId`, `payload`, `createdAt`.

## Health

| Method | Path            | Auth   | Purpose                             |
| ------ | --------------- | ------ | ----------------------------------- |
| GET    | `/health`       | Public | Liveness probe                      |
| GET    | `/health/ready` | Public | Readiness probe (checks PostgreSQL) |

These are served outside `/api/v1`. `/health/ready` returns `503` when the
database is unreachable.

## Planned and in-progress endpoints

The PRD specifies additional endpoints that the web client already calls but
which are not yet implemented on the API side. They are tracked against the
PRD and should be added without changing existing contracts
([PRD 20.11](../kanjihanzi-studio-prd-system-design.md#2011-api-versioning-and-compatibility)):

| Method | Path                                                                        | PRD                                                                       | Status                          |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------- |
| GET    | `/characters`                                                               | [20.4](../kanjihanzi-studio-prd-system-design.md#204-character-apis)      | Not implemented (search/filter) |
| GET    | `/characters/:id`                                                           | [20.4](../kanjihanzi-studio-prd-system-design.md#204-character-apis)      | Not implemented (detail)        |
| GET    | `/characters/:id/related`                                                   | [20.4](../kanjihanzi-studio-prd-system-design.md#204-character-apis)      | Not implemented                 |
| POST   | `/lessons/:id/complete`                                                     | [20.3](../kanjihanzi-studio-prd-system-design.md#203-learning-track-apis) | Not implemented                 |
| GET    | `/progress/summary`                                                         | [20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)       | Not implemented                 |
| GET    | `/progress/tracks/:id`                                                      | [20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)       | Not implemented                 |
| GET    | `/progress/characters`                                                      | [20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)       | Not implemented                 |
| GET    | `/progress/lessons`                                                         | [20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)       | Not implemented                 |
| POST   | `/progress/sync`                                                            | [20.7](../kanjihanzi-studio-prd-system-design.md#207-progress-apis)       | Not implemented                 |
| GET    | `/admin/characters`, `/admin/lessons`, `/admin/stroke-data`, `/admin/users` | [20.9](../kanjihanzi-studio-prd-system-design.md#209-admin-apis)          | Not implemented (list views)    |
| PATCH  | `/admin/users/:id`                                                          | [20.9](../kanjihanzi-studio-prd-system-design.md#209-admin-apis)          | Not implemented                 |

The shared DTOs for these routes already exist in
`packages/shared/src/api/*`, so the frontend types do not need to change when the
API catches up.
