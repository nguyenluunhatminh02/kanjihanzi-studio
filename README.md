# KanjiHanzi Studio

Interactive web platform for learning, recognizing and practicing the writing of
**Japanese Kanji** and **Chinese Hanzi** (Simplified and Traditional). Learners
watch a character's stroke order, trace the reference, write from memory, and
receive stroke-level feedback that explains specific mistakes rather than only a
score.

> **Authoritative specification:** [kanjihanzi-studio-prd-system-design.md](./kanjihanzi-studio-prd-system-design.md)
> **Architecture:** [docs/architecture.md](./docs/architecture.md) ·
> **API reference:** [docs/api.md](./docs/api.md)

## Product overview

KanjiHanzi Studio is a public learning application built around one complete
loop: understand a character, see how it is written, trace it, write it without
the reference, get stroke-level feedback, and review it later
([PRD 1.2](./kanjihanzi-studio-prd-system-design.md#12-product-differentiator)).

- **Two independent programs on one platform:** Japanese Kanji (JLPT-oriented
  N5–N1) and Chinese Hanzi (Simplified and Traditional; Beginner–Advanced).
- **Stroke-first evaluation:** the MVP evaluates stroke order, direction,
  endpoints and trajectory similarity against versioned reference geometry. It
  does not use AI handwriting recognition.
- **Guest-first:** visitors can practice without registering. Guests persist
  attempts locally in the browser (IndexedDB) and can sync progress after
  creating an account.
- **Explain, do not just score:** each attempt returns per-stroke error codes and
  readable feedback.
- **Respect script differences:** Japanese Kanji and Chinese Simplified/Traditional
  Hanzi are separate character records with independent stroke assets, even when
  they share a Unicode character ([PRD 1.3](./kanjihanzi-studio-prd-system-design.md#13-key-product-constraint)).

### Core features

| Area                    | What it does                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Marketing and discovery | Landing page, language cards, product explainer, guest call-to-action.                                                          |
| Learning paths          | Language → track → level → lesson navigation; lesson detail with ordered characters.                                            |
| Character dictionary    | Browsable character list with reading and meaning filters.                                                                      |
| Writing workspace       | Square drawing canvas with Trace and Freehand modes, grid, guide, hint, undo/clear, stroke counter, and stroke-order animation. |
| Evaluation and feedback | In-browser stroke evaluator producing scores, error codes and human-readable feedback; result view with per-stroke detail.      |
| Progress and review     | Dashboard summary, per-character progress, spaced-repetition review queue with due items and stats.                             |
| Accounts                | Email/password registration, login, session refresh/logout, profile and language/script preferences, guest-to-account sync.     |
| Admin CMS               | Create/update characters and lessons, stroke-data import → validate → publish pipeline with audit logging, analytics summary.   |
| Analytics               | Privacy-conscious product event ingestion (17 event types, no PII, no handwriting traces).                                      |

## Technology stack

| Layer            | Technology                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Frontend         | Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS + shadcn/ui (Radix) + TanStack Query + Zustand + Zod |
| Backend          | NestJS 12 + TypeScript (modular monolith, REST API) + Swagger/OpenAPI                                               |
| Database         | PostgreSQL 16 + Prisma 6                                                                                            |
| Writing engine   | HTML Canvas API + Pointer Events + SVG reference geometry                                                           |
| Shared contracts | TypeScript types, DTOs and Zod schemas in `packages/shared`                                                         |
| Stroke pipeline  | Import adapters (internal seed, KanjiVG), validation, checksum, provenance in `packages/stroke-data`                |
| Monorepo         | npm workspaces + Turborepo                                                                                          |
| Tests            | Vitest (web, stroke-data, api unit) + Jest/Supertest integration tests against PostgreSQL                           |

## Architecture

The MVP is a **modular monolith**: one NestJS deployment and one PostgreSQL
database, with the stroke evaluation engine running in the browser. The browser
fetches immutable, versioned stroke assets from object storage / CDN and posts
attempt summaries to the API for persistence
([PRD 14](./kanjihanzi-studio-prd-system-design.md#14-high-level-architecture)).

```mermaid
flowchart TB
    subgraph BROWSER[Browser]
      WEB[Next.js App Router]
      CANVAS[Canvas Writing Engine]
      EVAL[Stroke Evaluation Engine]
      IDB[(Guest IndexedDB)]
      WEB --- CANVAS
      WEB --- EVAL
      WEB --- IDB
    end

    subgraph API[NestJS API — modular monolith]
      REST[REST /api/v1]
      AUTH[Auth + sessions]
      PRACTICE[Practice + mastery]
      REVIEW[Review scheduler]
      CONTENT[Tracks / Levels / Lessons / Characters]
      ADMIN[Admin CMS + audit]
      ANALYTICS[Analytics]
      REST --> AUTH
      REST --> PRACTICE
      REST --> REVIEW
      REST --> CONTENT
      REST --> ADMIN
      REST --> ANALYTICS
    end

    subgraph DATA[Data layer]
      PG[(PostgreSQL)]
      OBJ[Object storage]
      CDN[CDN]
    end

    CANVAS -->|immutable stroke asset| CDN
    EVAL -->|POST /practice/attempts| REST
    WEB -->|JSON + session cookie| REST
    AUTH --> PG
    PRACTICE --> PG
    REVIEW --> PG
    CONTENT --> PG
    ADMIN --> PG
    ANALYTICS --> PG
    ADMIN --> OBJ
    OBJ --> CDN
```

Practice attempt data flow, the backend module map, and stroke-asset versioning
are documented in detail in [docs/architecture.md](./docs/architecture.md).

## Monorepo structure

```text
.
├── apps/
│   ├── web/                     # Next.js App Router frontend
│   │   └── src/
│   │       ├── app/             # routes: (marketing) (auth) (learning) admin
│   │       ├── canvas/          # canvas engine, renderers, evaluators, animation
│   │       ├── features/        # auth, characters, learning, progress, review, writing, admin
│   │       ├── lib/api/         # fetch client + TanStack Query hooks
│   │       ├── stores/          # Zustand stores
│   │       └── components/      # ui kit, layout, marketing
│   └── api/                     # NestJS REST API
│       ├── src/
│       │   ├── auth/            # register/login/logout/refresh, session guard
│       │   ├── modules/         # users, languages, learning-tracks, levels,
│       │   │                    # vocabulary, stroke-data, practice, review,
│       │   │                    # analytics, admin, health
│       │   ├── common/          # filters, guards, interceptors
│       │   └── prisma/          # global PrismaService
│       └── test/                # integration tests + test db compose override
├── packages/
│   ├── shared/                  # domain types, DTOs, envelopes, Zod schemas
│   ├── db/                      # Prisma schema, client singleton, seed
│   └── stroke-data/             # import pipeline + seed stroke corpus (ja, zh)
├── scripts/
│   ├── dev.sh                   # install + prisma generate + start dev servers
│   └── generate-seed-assets.mjs # regenerate admin seed-asset imports
├── docker-compose.yml           # PostgreSQL (+ optional Redis)
├── turbo.json                   # task pipeline
├── tsconfig.base.json           # strict TypeScript base
├── eslint.config.mjs            # ESLint flat config (root)
└── kanjihanzi-studio-prd-system-design.md
```

Every workspace extends the root strict TypeScript config. Application code
lives only in `apps/*` and `packages/*`; the root holds tooling and
configuration.

## Prerequisites

- **Node.js** >= 24 (see `.nvmrc`; CI uses 24)
- **npm** >= 10
- **Docker** + Docker Compose (for local PostgreSQL)
- **Git**

## Local development setup

### 1. Install dependencies

```bash
npm install
```

### 2. Start PostgreSQL

```bash
# PostgreSQL only (port 5432)
docker compose up -d

# PostgreSQL + optional Redis (cache/rate-limit profile)
docker compose --profile cache up -d

# Stop (keeps data volumes)
docker compose down

# Stop and delete data volumes
docker compose down -v
```

The compose file creates database `kanjihanzi` with user `app` and password
`local_dev_password`, matching the example `DATABASE_URL`.

### 3. Configure environment variables

Copy the templates and adjust values. Never commit `.env` files.

```bash
# API
cp apps/api/.env.example apps/api/.env

# Web (no template ships by default; create it)
# NEXT_PUBLIC_API_URL must point at the API base path including /api/v1
```

Example `apps/web/.env`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

The root [.env.example](./.env.example) lists every variable from PRD
Appendix B in one place. See the [environment variables](#environment-variables)
table below.

### 4. Generate the Prisma client and apply the schema

```bash
# Generate the Prisma client (required before typecheck/build/run)
npm run db:generate --workspace=@kanjihanzi/db

# Apply migrations to your local database:
npm run db:deploy --workspace=@kanjihanzi/db

# (Alternative for rapid prototyping — skips migration history)
# npm run db:push --workspace=@kanjihanzi/db
```

### 5. Seed the database

The seed is idempotent and creates the languages, tracks, levels, lessons,
characters, stroke-set metadata, and one admin user.

```bash
npm run db:seed --workspace=@kanjihanzi/db
```

Seed data includes:

- Languages `ja` and `zh`.
- Tracks `ja-jlpt` (levels N5–N1) and `zh-general` (levels Beginner–Advanced).
- Lessons per level with 5–10 ordered characters each.
- Characters drawn from the `packages/stroke-data` seed indexes, with readings
  and meanings for the most common characters.
- A dataset source plus stroke-set rows. The seed corpus combines licensed
  KanjiVG assets (CC BY-SA 3.0, Japanese) and hanzi-writer-data assets
  (Arphic Public License, Chinese) marked `REVIEWED`/`VERIFIED`; the synthetic
  generator exists only as a fallback for missing glyphs.
- One admin user: **`admin@kanjihanzi.local` / `ChangeMe123!`** (change it
  outside local development).

### 6. Run the apps

```bash
# Everything in watch mode (web + api via Turborepo)
npm run dev

# Or run one workspace
npm run dev --workspace=@kanjihanzi/web
npm run dev --workspace=@kanjihanzi/api
```

Then open:

| Service    | URL                                                               |
| ---------- | ----------------------------------------------------------------- |
| Web app    | http://localhost:3000                                             |
| API        | http://localhost:4000/api/v1                                      |
| Swagger UI | http://localhost:4000/docs                                        |
| Health     | http://localhost:4000/health · http://localhost:4000/health/ready |

`scripts/dev.sh` wraps steps 1, 4 (generate) and 6 (install → `prisma generate`
→ `npm run dev`) in one command:

```bash
./scripts/dev.sh
```

## Environment variables

Defined per app (PRD Appendix B). All values are examples for local development.

| Variable                    | App    | Purpose                                          | Example                                                         |
| --------------------------- | ------ | ------------------------------------------------ | --------------------------------------------------------------- |
| `NODE_ENV`                  | both   | Runtime mode                                     | `development`                                                   |
| `PORT`                      | API    | API listen port                                  | `4000`                                                          |
| `CORS_ORIGINS`              | API    | Comma-separated allowed browser origins          | `http://localhost:3000`                                         |
| `WEB_URL`                   | root   | Web origin                                       | `http://localhost:3000`                                         |
| `API_URL`                   | root   | API origin                                       | `http://localhost:4000`                                         |
| `NEXT_PUBLIC_API_URL`       | Web    | Browser-facing API base URL (includes `/api/v1`) | `http://localhost:4000/api/v1`                                  |
| `DATABASE_URL`              | API/DB | PostgreSQL connection string                     | `postgresql://app:local_dev_password@localhost:5432/kanjihanzi` |
| `SESSION_SECRET`            | API    | Session signing secret (long random string)      | `openssl rand -base64 48`                                       |
| `COOKIE_NAME`               | API    | Session cookie name                              | `kh_session`                                                    |
| `COOKIE_DOMAIN`             | API    | Session cookie domain                            | `localhost`                                                     |
| `COOKIE_SECURE`             | API    | Send cookie over HTTPS only                      | `false` (local)                                                 |
| `COOKIE_SAMESITE`           | API    | Cookie SameSite policy                           | `lax`                                                           |
| `LOG_LEVEL`                 | API    | Log verbosity                                    | `info` / `debug`                                                |
| `ERROR_REPORTING_DSN`       | API    | Error reporting endpoint (optional)              | —                                                               |
| `STORAGE_ENDPOINT`          | API    | Object storage endpoint (stroke assets)          | —                                                               |
| `STORAGE_BUCKET`            | API    | Object storage bucket                            | `kanjihanzi-assets`                                             |
| `STORAGE_REGION`            | API    | Object storage region                            | —                                                               |
| `STORAGE_ACCESS_KEY_ID`     | API    | Object storage access key                        | —                                                               |
| `STORAGE_SECRET_ACCESS_KEY` | API    | Object storage secret                            | —                                                               |
| `PUBLIC_ASSET_BASE_URL`     | API    | Public base URL for stroke assets                | —                                                               |
| `REDIS_URL`                 | API    | Optional Redis (cache/rate-limit/jobs)           | —                                                               |

Per-app templates: [.env.example](./.env.example) (root) and
[apps/api/.env.example](./apps/api/.env.example).

## Root scripts

All orchestration delegates to workspaces through Turborepo.

| Script                 | Description                              |
| ---------------------- | ---------------------------------------- |
| `npm run build`        | Build all workspaces (`turbo run build`) |
| `npm run dev`          | Run all workspaces in watch/dev mode     |
| `npm run lint`         | Lint all workspaces                      |
| `npm run lint:fix`     | Lint and auto-fix all workspaces         |
| `npm run typecheck`    | Type-check all workspaces (strict TS)    |
| `npm run test`         | Run tests in all workspaces              |
| `npm run clean`        | Remove workspace build outputs           |
| `npm run format`       | Format the repository with Prettier      |
| `npm run format:check` | Verify formatting without writing        |

Database scripts live in `@kanjihanzi/db`:

```bash
npm run db:generate --workspace=@kanjihanzi/db  # prisma generate
npm run db:push     --workspace=@kanjihanzi/db  # sync schema (no migrations in repo)
npm run db:migrate  --workspace=@kanjihanzi/db  # prisma migrate dev
npm run db:deploy   --workspace=@kanjihanzi/db  # prisma migrate deploy
npm run db:seed     --workspace=@kanjihanzi/db  # idempotent seed
npm run db:studio   --workspace=@kanjihanzi/db  # Prisma Studio
```

Scope a Turborepo command to one workspace:

```bash
npm run build --workspace=@kanjihanzi/web
npx turbo run test --filter=@kanjihanzi/api
```

## Testing

| Suite                  | Command                                             | What it runs                                                                                                                                              |
| ---------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All workspaces         | `npm run test`                                      | Turborepo fan-out of each workspace's tests                                                                                                               |
| Web (Vitest)           | `npm run test --workspace=@kanjihanzi/web`          | Canvas engine (renderers, input, geometry, evaluators), stores, guest sync, review logic                                                                  |
| Web coverage           | `npm run test:coverage --workspace=@kanjihanzi/web` | Vitest with v8 coverage                                                                                                                                   |
| Stroke data (Vitest)   | `npm run test --workspace=@kanjihanzi/stroke-data`  | Import adapters, normalization, validation, checksum, provenance                                                                                          |
| API unit (Vitest)      | `npx vitest run --config apps/api/vitest.config.ts` | API smoke tests                                                                                                                                           |
| API integration (Jest) | `npm run test --workspace=@kanjihanzi/api`          | Boots the real NestJS app against PostgreSQL (auth, content reads, practice idempotency, review due, guest sync, progress summary, admin publish, health) |

API integration tests need a database. Use the test compose override, which
rebinds PostgreSQL to `127.0.0.1:5438` to avoid clashing with the dev instance:

```bash
docker compose -f docker-compose.yml -f apps/api/test/docker-compose.test.yml up -d
npm run test --workspace=@kanjihanzi/api
```

CI ([.github/workflows/ci.yml](./.github/workflows/ci.yml)) runs install →
`prisma generate` → typecheck → lint → format check → stroke asset verify →
migrations + seed → unit/integration tests → build + Docker on Node 24.

## Code quality

- **TypeScript strict** mode is enforced via `tsconfig.base.json`; every
  workspace extends it.
- **ESLint** (flat config) and **Prettier** are configured at the root and shared
  by all workspaces. Run `npm run format` before committing.
- **Zod** schemas in `packages/shared` mirror the main request bodies; DTOs in the
  API validate at the boundary.

## Documentation map

| Document                                                                           | Contents                                                                    |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [kanjihanzi-studio-prd-system-design.md](./kanjihanzi-studio-prd-system-design.md) | Full product requirements and system design (authoritative).                |
| [docs/architecture.md](./docs/architecture.md)                                     | Module map, practice attempt data flow (PRD 14.5), stroke-asset versioning. |
| [docs/api.md](./docs/api.md)                                                       | Endpoint reference: method, path, auth, request/response examples.          |

## License

UNLICENSED — internal project.

Character stroke data carried in the repository is **licensed third-party
content** and must be attributed, not replaced:

- **KanjiVG** (Japanese stroke data) — © Ulrich Apel, licensed under
  [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- **hanzi-writer-data** (Chinese stroke data) — derived from the
  Make Me a Hanzi project, licensed under the
  [Arphic Public License](http://ftp.gnu.org/gnu/non-gnu/Arphic_Public_License).

See `packages/stroke-data/sources/*/SOURCES.md` for full provenance.
When redistributing or serving this data, preserve the attribution and
share-alike obligations of both licenses.
