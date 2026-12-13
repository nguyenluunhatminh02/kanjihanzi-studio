# IMPLEMENTATION REPORT — KanjiHanzi Studio

**Date:** 2026-12-12
**Scope:** Final verification pass over the full monorepo against the authoritative
spec [kanjihanzi-studio-prd-system-design.md](./kanjihanzi-studio-prd-system-design.md)
(section 30, Epics E01–E10).
**Status:** Implementation is substantially complete but **not release-green**.
Every claim below was re-checked by running the commands in this pass; failures
are listed honestly.

---

## ⚠️ SEED DATASET DISCLAIMER — READ FIRST

**The stroke data shipped in this repository is synthetic and is NOT a licensed
handwriting corpus. It must not be used in production or shown to real learners
as authoritative stroke-order references until replaced.**

- Stroke assets under `packages/stroke-data/seed/` (ja and zh) are
  **deterministically generated centerlines**, explicitly labeled in code as
  _"Not a licensed handwriting corpus."_
- The dataset source seeded into the database carries license
  `"Synthetic seed - project-internal, CC0"` and every seed stroke set is
  quality status **`UNVERIFIED`** (see `packages/db/prisma/seed.ts` and
  `packages/stroke-data/seed/ja/index.ts`, `license: "UNVERIFIED-SEED"`).
- The seed creates **80 characters / 80 stroke sets / 19 lessons / 2 tracks**
  (measured against the running dev database in this pass) — far below the
  PRD's suggested launch content size, and drawn from synthetic geometry only.
- **License review of real candidate datasets (e.g. KanjiVG and other
  Japanese/Chinese stroke sources) is still pending.** The KanjiVG import
  adapter exists in `packages/stroke-data` but no licensed corpus has been
  ingested or approved.
- **Evaluator calibration has not been done** (PRD E05-11): scoring thresholds
  have never been reviewed against a human-labeled test corpus, so feedback
  quality is unvalidated beyond unit tests on synthetic shapes.

---

## 1. What was built

Monorepo (npm workspaces + Turborepo) with two applications and three packages:

| Workspace              | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web`             | Next.js 15 App Router + React 19 + Tailwind + shadcn/ui + TanStack Query + Zustand + Zod. Routes: marketing/landing, auth (login/register), learning (dashboard, learn tracks/levels/lessons, characters dictionary + detail, practice workspace, review, profile, radicals), admin (characters, lessons, stroke-data, users, analytics, audit). Canvas engine under `src/canvas/` (input controller, renderers, animation, geometry, evaluators, feedback).                                                             |
| `apps/api`             | NestJS modular monolith, global prefix `/api/v1`, Swagger at `/docs`. Modules: auth (Argon2 + session cookies + rate-limit decorators), health, languages, learning-tracks, levels/lessons, characters (list + detail), vocabulary, practice (attempts, idempotency, mastery, history), review (due/complete/stats + scheduler), stroke-data (import/validate/publish + asset serving), admin (characters/lessons CRUD, stroke-data pipeline, audit logs), analytics (event ingestion + admin summary), users (profile). |
| `packages/shared`      | Domain types, API envelopes, DTOs and Zod schemas shared by web and api.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `packages/db`          | Prisma schema covering PRD section 19 (all tables/enums), client singleton, idempotent `seed.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `packages/stroke-data` | Import pipeline: adapters (internal seed, KanjiVG), normalization, geometry validation, checksum, provenance, preview/write tooling, plus the synthetic JA/ZH seed corpus and content-quality test suite.                                                                                                                                                                                                                                                                                                                |
| Root                   | `docker-compose.yml` (PostgreSQL 16 + optional Redis profile), CI workflows, ESLint flat config, Prettier, strict `tsconfig.base.json`, `scripts/dev.sh`, `scripts/generate-seed-assets.mjs`.                                                                                                                                                                                                                                                                                                                            |
| Docs                   | `README.md`, `docs/architecture.md`, `docs/api.md`, `docs/security-review.md`, `docs/backup-restore-test.md`.                                                                                                                                                                                                                                                                                                                                                                                                            |

Rough size at verification time: ~92 API source files, ~246 web source files,
46 stroke-data source files, 17 shared files.

### Epic-by-epic status (PRD section 30)

| Epic    | Title                             | Status                                               | Evidence / gaps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------- | --------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **E01** | Project Foundation                | **Done (quality gates red)**                         | Monorepo builds web/api/shared/stroke-data/db; strict TS via `tsconfig.base.json`; lint/format/test scripts; three GitHub workflows (`ci.yml`, `e2e.yml`, `release.yml`). **Caveat:** `turbo run typecheck` fails for `@kanjihanzi/db` and `@kanjihanzi/web`; `turbo run lint` fails for `@kanjihanzi/api` and `@kanjihanzi/stroke-data` (details in §3).                                                                                                                                                                                                                                                                                                                                                    |
| **E02** | Public Platform and Curriculum    | **Implemented; production build broken**             | Landing page, track/level/lesson pages, responsive nav all exist under `apps/web/src/app/(marketing)` and `(learning)`. **Caveat:** `next build` currently fails on a type error in `apps/web/src/features/admin/lessons/LessonForm.tsx:490`, so the production build gate is red.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **E03** | Character Dictionary              | **Mostly done**                                      | `GET /characters` (search/filter) and `GET /characters/:id` implemented in `characters.controller.ts`; Japanese readings, Chinese pinyin, web detail page present; `GET /characters/:id/vocabulary` implemented. **Gap:** `GET /characters/:id/related` not implemented (listed in `docs/api.md` planned table).                                                                                                                                                                                                                                                                                                                                                                                             |
| **E04** | Stroke Data Pipeline              | **Implemented; 4 tests failing; corpus synthetic**   | Versioned internal format, source registry with license/provenance, import adapters (internal seed + KanjiVG), geometry validation, preview, publish with checksum/version, admin import→validate→publish API. **Caveats:** 4 unit tests fail (see §3); E04-07 "initial content curation" is satisfied only by the **synthetic UNVERIFIED** seed corpus — no licensed data ingested.                                                                                                                                                                                                                                                                                                                         |
| **E05** | Writing Engine                    | **Done except calibration**                          | Canvas component, pointer input (mouse/touch/stylus), coordinate normalization 0..1, grid/reference renderer, stroke animation (play/pause/replay/speed), trace + freehand modes, undo/clear, stroke evaluator v1 (order, direction, endpoints, trajectory/DTW/Frechet), per-stroke feedback UI. **Gap:** E05-11 evaluation calibration not performed (no labeled test corpus, thresholds unreviewed).                                                                                                                                                                                                                                                                                                       |
| **E06** | Authentication and Guest Progress | **Partial**                                          | Register/login/logout/refresh/current-user, Argon2 hashing, HttpOnly session cookie, profile page, client-side guest progress (IndexedDB) and merge logic (31 merge-logic unit tests pass). **Gaps:** `POST /progress/sync` (server side of guest-to-account merge) is **not implemented** in the API — the web `syncService` calls it; integration test `guest-sync.integration.spec.ts` exists but cannot currently run (see §3).                                                                                                                                                                                                                                                                          |
| **E07** | Attempts and Progress             | **Partial**                                          | Attempt API with validation, idempotency key (DB unique constraint), stroke-level diagnostics, transactional mastery aggregation, practice history endpoints, dashboard/review UI in web. **Gaps:** `GET /progress/summary`, `GET /progress/tracks/:id`, `GET /progress/characters`, `GET /progress/lessons`, `POST /progress/sync`, and `POST /lessons/:id/complete` are **not implemented** — the `apps/api/src/modules/progress/` directory contains only an empty `dto/` folder and no `ProgressModule` is registered in `app.module.ts`, yet the web dashboard and `progress-summary.integration.spec.ts` already call these routes. E07-05/E07-06 are therefore broken at runtime for logged-in users. |
| **E08** | Review System                     | **Implemented (unverified at runtime in this pass)** | `ReviewSchedule` schema (one per user/character), scheduler producing next-due times, `GET /review/due`, `POST /review/complete`, `GET /review/stats`, web review queue + stats UI, 10 review unit tests pass. Integration coverage exists (`review-due.integration.spec.ts`) but did not execute in this pass (Jest issue below).                                                                                                                                                                                                                                                                                                                                                                           |
| **E09** | Admin CMS                         | **Partial**                                          | Admin guard (session + role), character/lesson create & update, stroke-data import → validate → publish, audit-log API and admin audit UI pages. **Gaps:** list views `GET /admin/characters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | lessons | stroke-data | users`and`PATCH /admin/users/:id`are not implemented (documented as planned in`docs/api.md`); admin pages partly rely on public endpoints. |
| **E10** | Production Readiness              | **Partial**                                          | Structured logging + `x-request-id` interceptor done; rate limiting present but **in-memory only** (TODO in code for Redis); backup/restore **tested with evidence** (`docs/backup-restore-test.md`); security self-review **written** (`docs/security-review.md`, OWASP ASVS L1 pass for MVP); 8 E2E Playwright specs authored with `e2e.yml` workflow. **Gaps:** error reporting (`ERROR_REPORTING_DSN`) is documented in env but **no capture code found** in src; CI has **never run** (repository has zero commits — see §3); no staging deploy pipeline (only build + tag-release workflows); no accessibility review artifact found; API integration/E2E suites not green in this pass.               |

**MVP release gate (PRD 30.11):** not yet met — stroke assets are synthetic and
`UNVERIFIED`, evaluation is uncalibrated, the production web build fails, and the
API integration + E2E suites are not verified green.

---

## 2. Architecture (as built)

Modular monolith per PRD section 14: one NestJS API + one PostgreSQL database;
stroke evaluation runs **in the browser** against immutable, versioned stroke
assets; attempts are POSTed to the API for persistence.

- **Browser:** Next.js App Router fetches content via `apiClient` + TanStack
  Query; canvas engine captures pointer input, normalizes to 0..1, evaluates
  strokes locally (order/direction/endpoints/trajectory), renders per-stroke
  feedback; guests persist to IndexedDB and sync after registration.
- **API:** `/api/v1` REST with cookie sessions, Zod/DTO validation, global
  validation pipe (whitelist), request-id + logging interceptors, exception
  filter, per-module repositories over Prisma.
- **Data:** PostgreSQL 16 via Prisma (schema mirrors PRD 19; **no migrations in
  repo — local flow uses `prisma db push`**), stroke assets served from disk
  root (`StrokeAssetController` with path-traversal guard), object-storage/CDN
  hooks documented but not wired.
- **Contracts:** `packages/shared` types/Zod schemas are the boundary; several
  web files still carry `TODO(shared)` notes where local types remain.
- Detailed flows: [docs/architecture.md](./docs/architecture.md),
  endpoints: [docs/api.md](./docs/api.md).

---

## 3. Test and quality status (re-run in this final pass)

| Check                        | Command                                                  | Result                                                                                                                                                                                                                                                                                               |
| ---------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typecheck                    | `npx turbo run typecheck --continue`                     | **5/7 pass.** FAIL `@kanjihanzi/db` — `prisma/seed.ts` imports stroke-data seed files outside `rootDir` (TS6059). FAIL `@kanjihanzi/web` — `LessonForm.tsx:490` (`filter` on `never[] \| InfiniteData<…>`), implicit-`any` params at 490/560.                                                        |
| Lint                         | `npx turbo run lint --continue`                          | **3/5 pass** (web, shared, db). FAIL `@kanjihanzi/api` — many `consistent-type-imports`, `no-explicit-any`, unused-import errors. FAIL `@kanjihanzi/stroke-data` — 9 errors (unused vars, missing `error.cause`).                                                                                    |
| Web unit tests               | `turbo run test --filter=@kanjihanzi/web`                | **PASS — 23 files, 336/336 tests.** (Canvas geometry, evaluators incl. corpus, renderers, input controller, stores, guest merge/sync, review logic.)                                                                                                                                                 |
| Stroke-data unit tests       | `turbo run test --filter=@kanjihanzi/stroke-data`        | **FAIL — 4/182 tests** (178 pass): `internal-seed.adapter.test.ts` and `kanjivg.adapter.test.ts` ("warns on records that do not match schema"), `pipeline.test.ts` ×2 ("processes a single valid record", "handles parse warnings").                                                                 |
| API integration tests (Jest) | `npm run test --workspace=@kanjihanzi/api`               | **FAIL — all 8 suites fail to load, 0 tests executed.** Jest cannot require ESM `@nestjs/common` ("Must use import to load ES Module"); needs transform/ESM config fix. Affected suites: auth, content-reads, practice-idempotency, review-due, guest-sync, progress-summary, admin-publish, health. |
| API unit tests (Vitest)      | `npx vitest run --config apps/api/vitest.config.ts`      | **FAIL — no test files found** (include pattern `test/**/*.spec.ts` matches only integration specs, which are Jest's).                                                                                                                                                                               |
| Build                        | `npx turbo run build --continue`                         | **4/5 pass** (api, db, shared, stroke-data). FAIL `@kanjihanzi/web` — `next build` type error at `LessonForm.tsx:490`.                                                                                                                                                                               |
| E2E (Playwright)             | 8 specs in `apps/web/e2e/` + `.github/workflows/e2e.yml` | **Not re-verified in this pass.** An HTML report artifact exists (`apps/web/playwright-report/index.html`, generated 19:52 today) but its results could not be parsed from the static file; treat E2E status as **unknown/unproven**.                                                                |
| Runtime smoke                | `curl localhost:4100/health`                             | **PASS** — `{"status":"ok"}` (API running via tsx against Postgres on `127.0.0.1:5438`). Web dev responds on `:3000`.                                                                                                                                                                                |
| Seed data                    | `docker exec kanjihanzi-postgres psql …`                 | **PASS (idempotent seed ran):** 80 characters, 80 stroke sets, 19 lessons, 2 tracks, 1 admin user.                                                                                                                                                                                                   |

**CI:** `.github/workflows/ci.yml` (install → prisma generate → typecheck →
lint → format:check → push schema → seed → test → build → docker build) and
`e2e.yml` / `release.yml` are written, **but the repository has zero git
commits** (`git log` → "does not have any commits yet"; everything is
untracked). CI has therefore never executed, and none of the above gates are
enforced anywhere yet.

---

## 4. How to run

Prerequisites: Node >= 20, npm >= 10, Docker + Docker Compose.

```bash
# 1. Install
npm install

# 2. PostgreSQL (port 5432; or --profile cache for Redis too)
docker compose up -d

# 3. Environment
cp .env.example .env                       # root vars
cp apps/api/.env.example apps/api/.env     # API vars
# apps/web: NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1

# 4. Prisma client + schema (repo ships no migrations; use db push locally)
npm run db:generate --workspace=@kanjihanzi/db
npm run db:push     --workspace=@kanjihanzi/db

# 5. Seed (idempotent: languages, tracks, levels, lessons, characters,
#    synthetic UNVERIFIED stroke sets, admin user)
npm run db:seed --workspace=@kanjihanzi/db
# admin@kanjihanzi.local / ChangeMe123!  (local dev only — change it)

# 6. Dev servers (or ./scripts/dev.sh for install+generate+dev)
npm run dev
```

| Service | URL                                            |
| ------- | ---------------------------------------------- |
| Web     | http://localhost:3000                          |
| API     | http://localhost:4000/api/v1                   |
| Swagger | http://localhost:4000/docs                     |
| Health  | http://localhost:4000/health · `/health/ready` |

Tests:

```bash
npm run test                    # all workspaces (currently red — see §3)
npm run test --workspace=@kanjihanzi/web
npm run test --workspace=@kanjihanzi/stroke-data

# API integration tests need their own Postgres on 5438:
docker compose -f docker-compose.yml -f apps/api/test/docker-compose.test.yml up -d
npm run test --workspace=@kanjihanzi/api     # currently fails to load (Jest ESM)

# E2E (starts API on 4100 + web on 3100 unless already running):
npm run test:e2e --workspace=@kanjihanzi/web
```

Other quality commands: `npm run typecheck`, `npm run lint`,
`npm run format:check`, `npm run build`.

---

## 5. Known limitations (honest list)

1. **Synthetic stroke data (critical).** Seed corpus is generated centerlines,
   labeled `UNVERIFIED-SEED` / "not a licensed handwriting corpus"; only 80
   characters seeded. **Must be replaced with a licensed, curated corpus before
   any public launch.**
2. **Calibration not done (E05-11).** Evaluator thresholds have never been
   reviewed against a human-labeled corpus; feedback quality is unvalidated.
3. **License review pending.** KanjiVG adapter exists but no third-party
   dataset has been license-approved or ingested; radical data is a placeholder
   (TODO in `radicals/page.tsx`).
4. **Production build red.** `next build` fails on `LessonForm.tsx` type
   errors → E02/E10 build gate fails.
5. **Typecheck/lint not green.** `@kanjihanzi/db` rootDir error;
   `@kanjihanzi/web` admin form type errors; API and stroke-data lint errors.
6. **API integration tests do not run at all** (Jest ESM transform issue) —
   auth, idempotency, review, guest-sync, progress, admin-publish coverage is
   currently decorative.
7. **`/progress/*` API and `POST /lessons/:id/complete` unimplemented** while
   the web dashboard and tests already depend on them; `modules/progress/` is
   an empty shell. Guest-to-account sync server side is missing.
8. **Admin list endpoints and `PATCH /admin/users/:id` unimplemented**;
   `GET /characters/:id/related` unimplemented; `DELETE /users/me` is a web
   TODO.
9. **Rate limiting and session store are in-memory** — not multi-instance
   safe; Redis profile exists in compose but is not wired (code TODOs).
10. **Error reporting not wired** (`ERROR_REPORTING_DSN` documented only).
11. **No staging deploy pipeline**; **CI never ran** (no git commits yet).
12. **E2E suite status unknown** — specs authored, not proven green in this
    pass.
13. **No migrations in repo** (local `db push` only) — production migration
    strategy still to be established.
14. **No accessibility review artifact** (E10-08 pending).
15. Object storage/CDN for stroke assets documented but assets are served from
    local disk in the MVP.

---

## 6. Recommended next steps (priority order)

1. **Fix the red gates:** `LessonForm.tsx` type errors (unblocks `next build`),
   `packages/db` tsconfig `rootDir`, API + stroke-data lint errors, the 4
   failing stroke-data tests, and the Jest ESM config so the 8 API integration
   suites actually execute.
2. **Implement the missing progress surface:** register a `ProgressModule`
   (`/progress/summary`, `/progress/tracks/:id`, `/progress/characters`,
   `/progress/lessons`, `POST /progress/sync`) and `POST /lessons/:id/complete`
   — or, if deferred, remove/update `docs/api.md`'s stale rows (the planned
   table still lists `GET /characters` as unimplemented although it now exists)
   and disable the dependent tests.
3. **Commit the repository and turn on CI** so typecheck/lint/test/build run on
   every push; fix failures until `ci.yml` is green.
4. **Run and stabilize the Playwright E2E suite** (8 core-journey specs) and
   make it a required check.
5. **Content path:** license-review candidate stroke datasets, ingest through
   the existing KanjiVG adapter, curate the launch character set, promote
   stroke sets beyond `UNVERIFIED` through validate → publish.
6. **Calibration (E05-11):** build a small human-labeled attempt corpus, tune
   evaluator thresholds, record results.
7. **Finish E09/E10 leftovers:** admin list endpoints, user PATCH, error
   reporting wiring, Redis-backed rate limit/session store, accessibility
   review, and a staging deploy job.
8. **Before public launch:** re-run the PRD 30.11 release gate end-to-end.

---

_Generated during the final verification pass. All test/typecheck/build numbers
in §3 were produced by running the stated commands against this working tree on
2026-12-12._
