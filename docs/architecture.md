# KanjiHanzi Studio — Architecture

System architecture for KanjiHanzi Studio: a web learning platform for Japanese
Kanji and Chinese Hanzi (Simplified and Traditional) with stroke-order
animation, tracing, freehand practice and stroke-level feedback.

- **Authoritative specification:** [kanjihanzi-studio-prd-system-design.md](../kanjihanzi-studio-prd-system-design.md)
- **High-level architecture:** [PRD 14](../kanjihanzi-studio-prd-system-design.md#14-high-level-architecture)
- **Backend module design:** [PRD 18](../kanjihanzi-studio-prd-system-design.md#18-backend-architecture)
- **Data model:** [PRD 19](../kanjihanzi-studio-prd-system-design.md#19-data-model-and-erd)
- **API contracts:** [docs/api.md](./api.md)

## Architectural shape

The MVP is a **modular monolith** ([PRD 14.1](../kanjihanzi-studio-prd-system-design.md#141-architecture-decision)):
one NestJS deployment, one PostgreSQL database, modules separated by domain.
Learning, character and writing modules share relational data, so a single
deployment and transaction boundary keep operations simple. Modules are written
so they can be extracted later if scaling or team ownership justifies it.

```mermaid
flowchart TB
    subgraph CLIENT[Browser]
      WEB[Next.js App Router UI]
      CANVAS[Canvas Writing Engine]
      EVAL[Stroke Evaluation Engine]
      IDB[(Guest IndexedDB)]
      WEB --- CANVAS
      WEB --- EVAL
      WEB --- IDB
    end

    subgraph SERVER[NestJS API - modular monolith]
      HTTP[REST controllers /api/v1]
      AUTH[Auth sessions]
      PRACTICE[Practice]
      REVIEW[Review]
      CONTENT[Tracks / Levels / Lessons / Characters]
      ADMIN[Admin CMS]
      ANALYTICS[Analytics]
      PRISMA[Prisma repositories]
      HTTP --> AUTH
      HTTP --> PRACTICE
      HTTP --> REVIEW
      HTTP --> CONTENT
      HTTP --> ADMIN
      HTTP --> ANALYTICS
      AUTH --> PRISMA
      PRACTICE --> PRISMA
      REVIEW --> PRISMA
      CONTENT --> PRISMA
      ADMIN --> PRISMA
      ANALYTICS --> PRISMA
    end

    subgraph DATA[Data layer]
      PG[(PostgreSQL)]
      OBJ[Object storage]
      CDN[CDN]
    end

    WEB -->|fetch JSON, session cookie| HTTP
    CANVAS -->|which character, stroke counts| HTTP
    CANVAS -->|immutable stroke asset| CDN
    PRISMA --> PG
    ADMIN --> OBJ
    OBJ --> CDN
    EVAL -->|POST /practice/attempts| HTTP
```

The evaluation engine runs in the **browser** ([PRD 17.12](../kanjihanzi-studio-prd-system-design.md#1712-evaluation-location)).
The server validates and stores attempt summaries and per-stroke diagnostics,
not raw pointer trajectories. The browser fetches immutable stroke assets from
object storage / CDN; these assets are cached and versioned by checksum.

## Monorepo module map

```mermaid
flowchart LR
    subgraph apps
      WEB[apps/web<br/>Next.js App Router]
      API[apps/api<br/>NestJS]
    end
    subgraph packages
      SHARED[packages/shared<br/>types + Zod contracts]
      DB[packages/db<br/>Prisma schema + seed]
      STROKE[packages/stroke-data<br/>import pipeline + seed assets]
    end
    WEB --> SHARED
    API --> SHARED
    API --> DB
    DB --> STROKE
    DB --> SHARED
    STROKE --> SHARED
    WEB -.HTTP.-> API
```

| Workspace              | Responsibility                                                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`             | Next.js App Router UI: marketing, learning paths, character dictionary, practice workspace, dashboard, review, profile, admin CMS. Owns the canvas engine and the in-browser evaluation pipeline. |
| `apps/api`             | NestJS REST API: auth/session, content reads, practice persistence, mastery, review scheduling, progress, analytics ingestion, admin CMS, stroke-data import/validate/publish, health.            |
| `packages/shared`      | Integration backbone: domain types, REST DTOs, API envelopes/error codes, and Zod request schemas. Runtime dependency is `zod` only. Imported by both apps.                                       |
| `packages/db`          | Prisma schema, generated client singleton, and the idempotent seed (languages, tracks, levels, lessons, characters, stroke sets, admin user).                                                     |
| `packages/stroke-data` | Stroke-data import pipeline: source adapters (internal seed, KanjiVG), normalization, validation, checksum, provenance, plus the synthetic JA/ZH seed asset corpus.                               |

### Backend module map

`apps/api/src/app.module.ts` imports these feature modules. Each owns its
controller(s), service(s) and Prisma repository ([PRD 18.2](../kanjihanzi-studio-prd-system-design.md#182-nestjs-module-structure)):

| Module          | Folder                    | Controllers / routes                                                               | Responsibility                                                                                              |
| --------------- | ------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Auth            | `auth/`                   | `/auth/*`                                                                          | Register, login, logout, refresh; signed HttpOnly session cookie; password hashing (argon2); rate limiting. |
| Users           | `modules/users`           | `/users/me`, `/users/me/settings`                                                  | Current profile and language/script preferences.                                                            |
| Languages       | `modules/languages`       | `/languages`                                                                       | Supported languages (`ja`, `zh`).                                                                           |
| Learning tracks | `modules/learning-tracks` | `/tracks`, `/tracks/:id`, `/tracks/:id/levels`                                     | Tracks and their levels.                                                                                    |
| Levels          | `modules/levels`          | `/levels/:id/lessons`, `/lessons/:id`                                              | Published lessons of a level and lesson detail with ordered characters.                                     |
| Vocabulary      | `modules/vocabulary`      | `/characters/:id/vocabulary`                                                       | Example words for a character.                                                                              |
| Stroke data     | `modules/stroke-data`     | `/characters/:id/stroke-data`                                                      | Public published stroke-asset metadata; import/validate/publish services used by Admin.                     |
| Practice        | `modules/practice`        | `/practice/attempts`, `/practice/attempts/:id`, `/practice/characters/:id/history` | Attempt persistence with idempotency, mastery computation, atomic progress update, attempt history.         |
| Review          | `modules/review`          | `/review/due`, `/review/complete`, `/review/stats`                                 | Spaced-repetition queue and scheduling.                                                                     |
| Analytics       | `modules/analytics`       | `/analytics/events`, `/admin/analytics/summary`                                    | Product event ingestion (rate-limited, no PII) and admin daily summary.                                     |
| Admin           | `modules/admin`           | `/admin/characters`, `/admin/lessons`, `/admin/stroke-data/*`, `/admin/audit-logs` | CMS mutations, stroke-data pipeline, audit logging, role guard.                                             |
| Health          | `modules/health`          | `/health`, `/health/ready`                                                         | Liveness and database readiness probes.                                                                     |

Shared infrastructure lives in `common/` (exception filter, request-id and
logging interceptors, session/admin guards) and `prisma/` (global
`PrismaService`). `ConfigModule` is global and reads environment variables.

### Frontend feature map

`apps/web/src` is organized by route group and feature slice:

| Area           | Path                 | Responsibility                                                                                                                                                                 |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Canvas engine  | `src/canvas/`        | `CanvasEngine` render loop, input controller, layered renderers, stroke animation, geometry utilities (clean, resample, metrics), and the evaluation pipeline (`evaluators/`). |
| API layer      | `src/lib/api/`       | `apiClient` (fetch wrapper with `credentials: include`), TanStack Query hooks, query keys, providers.                                                                          |
| Stores         | `src/stores/`        | Zustand stores for auth and practice session state.                                                                                                                            |
| Feature slices | `src/features/*`     | `auth`, `characters`, `learning`, `progress` (dashboard + guest sync), `review`, `writing`, `admin`.                                                                           |
| Route groups   | `src/app/`           | `(marketing)`, `(auth)`, `(learning)`, plus `admin/`.                                                                                                                          |
| UI kit         | `src/components/ui/` | shadcn/ui primitives (button, card, dialog, tabs, progress, …).                                                                                                                |

The canvas engine is loaded with `next/dynamic` and `ssr: false` so it stays out
of the shared bundle.

## Practice attempt data flow

This is the core product loop and the most important data path
([PRD 14.5](../kanjihanzi-studio-prd-system-design.md#145-request-flow--submit-practice-result)).

```mermaid
sequenceDiagram
    participant U as Learner
    participant C as Canvas Engine
    participant E as Evaluation Engine (browser)
    participant W as Next.js / TanStack Query
    participant A as NestJS API
    participant P as PostgreSQL

    U->>C: Draw strokes (pointerdown → pointerup)
    C->>C: Normalize to 0..1, clean, resample
    U->>W: Submit
    W->>E: evaluateAttempt(userStrokes, strokeData)
    E-->>W: StrokeEvaluation[] + overall result + feedback
    W-->>U: Result view with per-stroke feedback
    alt Signed in
        W->>A: POST /practice/attempts (Idempotency-Key)
        A->>A: Validate payload, check idempotency key
        A->>P: BEGIN: insert attempt + strokes + update progress
        P-->>A: COMMIT
        A-->>W: { id, result, overallScore, saved: true }
        W-->>U: "Attempt saved to your account"
    else Guest
        W->>W: Persist attempt to IndexedDB
        W-->>U: "Saved on this device. Sign in to sync"
    end
```

Step detail:

1. **Capture.** `InputController` collects pointer samples per stroke using
   Pointer Events, with `touch-action: none` scoped to the canvas only. High
   frequency data stays in refs; React state only receives completed strokes.
2. **Normalize / clean / resample.** Coordinates are mapped into a `0..1`
   space, jitter is removed, and each stroke is resampled to a fixed point count
   (32–64) ([PRD 17.4–17.6](../kanjihanzi-studio-prd-system-design.md#174-step-2--normalize)).
3. **Evaluate.** `evaluateAttempt` matches each user stroke to an expected
   reference stroke, computes geometry metrics (endpoint distance, direction
   similarity, trajectory/shape distance, length ratio, coverage), applies the
   stroke-order hard gate, and produces a score, error codes, and readable
   feedback ([PRD 17.7–17.10](../kanjihanzi-studio-prd-system-design.md#177-step-5--compare-geometry)).
   The algorithm version is `stroke-eval-1.0.0`
   (`apps/web/src/canvas/evaluators/score/ScoreCalculator.ts`).
4. **Persist (signed in).** The client posts a summary of the evaluation
   (`CreateAttemptRequest`), never the raw trajectory. The API enforces
   `(user_id, idempotency_key)` uniqueness, verifies that the submitted
   `datasetVersion` is known for the character, recomputes mastery status
   ([PRD 24.2](../kanjihanzi-studio-prd-system-design.md#242-initial-mastery-rule)),
   and writes the attempt, per-stroke diagnostics and progress row in a single
   transaction.
5. **Persist (guest).** Guests persist attempts in IndexedDB and later sync via
   `/progress/sync`; records are deduplicated by a client-stable `recordId`
   ([PRD 23](../kanjihanzi-studio-prd-system-design.md#23-guest-learning-and-progress-synchronization)).

The server trusts the client for evaluation _scores_ (evaluation is client-side
in the MVP) but validates ranges, consistency, references and idempotency. It
does not trust client input for privileged rewards or rankings.

## Stroke asset versioning

Stroke geometry is treated as immutable, versioned content, independent of the
character record ([PRD 1.3](../kanjihanzi-studio-prd-system-design.md#13-key-product-constraint),
[PRD 16.8](../kanjihanzi-studio-prd-system-design.md#168-stroke-data-format),
[PRD 21.5](../kanjihanzi-studio-prd-system-design.md#215-data-versioning)).

### Why versioning matters

Japanese Kanji, Chinese Simplified Hanzi and Chinese Traditional Hanzi do not
share stroke data even when they use the same Unicode character. The data model
keys a character by `(language_code, script_variant, unicode_sequence)`, and
stroke geometry is a separate versioned asset. A corrected asset becomes a new
version; historical attempts keep the `dataset_version` and `algorithm_version`
they were evaluated with.

### Storage and URL scheme

Published assets are immutable and cacheable ([PRD 21.5](../kanjihanzi-studio-prd-system-design.md#215-data-versioning)):

```text
/strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
```

The API serves only the metadata
(`GET /characters/:id/stroke-data`), including `assetUrl`, `checksum`,
`datasetVersion`, `writingStandard` and `coordinateSystem`. The browser fetches
the geometry from `assetUrl`; private bucket URLs and long-lived credentials are
never exposed.

### Pipeline and state machine

Stroke sets move through an editorial pipeline
([PRD 21.3–21.6](../kanjihanzi-studio-prd-system-design.md#213-import-pipeline),
[PRD 29.2](../kanjihanzi-studio-prd-system-design.md#292-stroke-data-pipeline)):

```mermaid
stateDiagram-v2
    [*] --> UNVERIFIED: import (draft asset + provenance)
    UNVERIFIED --> REVIEWED: validate (quality checks pass)
    REVIEWED --> VERIFIED: publish (immutable)
    UNVERIFIED --> REJECTED: validate fails / rejected
    VERIFIED --> [*]: superseded by newer version
```

- **Import** (`POST /admin/stroke-data/import`): creates a `DatasetSource`
  (name, URL, license, copyright notice, version) if missing, generates the
  immutable asset key and a `sha256` checksum, and stores the set as
  `UNVERIFIED`.
- **Validate** (`POST /admin/stroke-data/:id/validate`): runs quality checks
  (coordinate system, stroke count, direction verification) and promotes to
  `REVIEWED` when valid.
- **Publish** (`POST /admin/stroke-data/:id/publish`): requires `REVIEWED` or
  `VERIFIED`, marks the set `VERIFIED`, and supersedes older published versions
  for the character (they revert to `REVIEWED`).
- **Read** (`GET /characters/:id/stroke-data`): returns the latest `VERIFIED`
  version.
- **Audit**: every admin mutation writes an `AdminAuditLog` entry (no secrets,
  no unnecessary personal data).

The `QualityStatus` enum is `UNVERIFIED | REVIEWED | VERIFIED | REJECTED`
(`packages/db/prisma/schema.prisma`). The seed corpus in
`packages/stroke-data/seed/` is synthetic and deliberately `UNVERIFIED` with
`directionVerified: false`; it exists to exercise the pipeline and must be
replaced by a licensed corpus before production stroke-order strictness.

## Cross-cutting concerns

- **Auth and authorization.** A signed HttpOnly cookie (`kh_session`,
  `SESSION_SECRET`) carries the session; `SessionAuthGuard` protects personal
  routes and `AdminGuard` restricts `/admin/*` to `ADMIN`
  ([PRD 22](../kanjihanzi-studio-prd-system-design.md#22-authentication-authorization-and-security)).
- **Validation.** NestJS `ValidationPipe` with `whitelist` and
  `forbidNonWhitelisted` rejects unknown fields; `packages/shared` ships Zod
  schemas for main request bodies.
- **Errors.** A global exception filter emits the standard error envelope with a
  stable `code`.
- **Observability.** Request-id and logging interceptors plus product analytics
  ingestion (`POST /analytics/events`, additive, PII-free).
- **Testing.** Unit tests with Vitest (web, stroke-data, api) and integration
  tests with Jest against a real PostgreSQL database (`apps/api/test/`).

## Known gaps and follow-ups

- Several PRD-specified routes (`/characters`, `/progress/*`,
  `/lessons/:id/complete`, admin list views) are called by the web client but not
  yet implemented on the API. See the [Planned and in-progress endpoints](./api.md#planned-and-in-progress-endpoints)
  table in `docs/api.md`. Shared DTOs already exist, so the API can catch up
  without changing frontend types.
- The seed stroke corpus is synthetic; integrate a licensed Japanese/Chinese
  stroke-order dataset through the admin import pipeline before enabling strict
  evaluation on real content.
- Optional Redis (cache / rate-limit backend) is available behind the `cache`
  compose profile but not required by the MVP.
