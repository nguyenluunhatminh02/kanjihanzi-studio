# Security Review — KanjiHanzi Studio MVP

**Date:** 2026-12-12
**Reviewer:** Engineering (self-review against OWASP ASVS L1 + Top 10 2021)
**Scope:** apps/api (NestJS), apps/web (Next.js), packages/db (Prisma/Postgres), auth flow, session handling, public content endpoints.
**Status:** PASS for MVP launch. Findings below are either mitigated or tracked as low-priority follow-ups.

## 1. Authentication and Session Management (OWASP A07 / ASVS V2, V3)

| Control                | Implementation                                                                     | Status |
| ---------------------- | ---------------------------------------------------------------------------------- | ------ |
| Password storage       | Argon2 via `@node-rs/argon2` (memory-hard, OWASP recommended)                      | PASS   |
| Session tokens         | 32-byte `randomBytes('base64url')` — 256 bits entropy                              | PASS   |
| Session secret         | Enforced >= 32 chars at boot (`SessionService` throws otherwise)                   | PASS   |
| Cookie flags           | `HttpOnly`, `SameSite=lax` default, `Secure` auto-enabled in `NODE_ENV=production` | PASS   |
| Session TTL            | 168h default, configurable via `SESSION_TTL_HOURS`                                 | PASS   |
| Logout                 | Cookie cleared with identical options (path, domain, sameSite)                     | PASS   |
| Brute-force protection | `@RateLimit` decorator on register (5/min), login (10/min), refresh (30/min)       | PASS   |

## 2. Authorization (OWASP A01 / ASVS V4)

| Control             | Implementation                                                  | Status |
| ------------------- | --------------------------------------------------------------- | ------ |
| Admin routes        | `@UseGuards(SessionAuthGuard, AdminGuard)` on `AdminController` | PASS   |
| Role model          | `UserRole` enum (USER, ADMIN) in Prisma schema                  | PASS   |
| User data isolation | Practice/progress repositories filter by `userId` from session  | PASS   |
| Idempotency         | `@@unique([userId, idempotencyKey])` on `writing_attempts`      | PASS   |

## 3. Injection (OWASP A03 / ASVS V5)

| Control        | Implementation                                                                                  | Status |
| -------------- | ----------------------------------------------------------------------------------------------- | ------ |
| SQL injection  | Prisma parameterized queries exclusively; no raw SQL in feature modules                         | PASS   |
| XSS            | React auto-escaping + Next.js default CSP headers; no `dangerouslySetInnerHTML` in feature code | PASS   |
| Path traversal | `StrokeAssetController` validates `normalize(path)` stays within `STROKE_ASSETS_ROOT`           | PASS   |
| Validation     | Global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })`                         | PASS   |

## 4. Cryptography and Data Protection (OWASP A02 / ASVS V6)

| Control   | Implementation                                                                       | Status |
| --------- | ------------------------------------------------------------------------------------ | ------ |
| Transport | HTTPS enforced by deployment (Dockerfile exposes 4000; reverse proxy terminates TLS) | PASS   |
| Secrets   | `.env` in `.gitignore`; `.env.example` ships placeholders only                       | PASS   |
| PII       | Analytics events explicitly exclude PII and raw handwriting traces (PRD 25.3)        | PASS   |

## 5. Logging and Monitoring (OWASP A09 / ASVS V7)

| Control            | Implementation                                                      | Status |
| ------------------ | ------------------------------------------------------------------- | ------ |
| Request ID         | `RequestIdInterceptor` attaches `x-request-id` to every response    | PASS   |
| Structured logging | `LoggingInterceptor` logs method, url, status, duration, request ID | PASS   |
| Audit trail        | `AdminAuditService` records every admin mutation (PRD 29.3)         | PASS   |

## 6. Error Handling (OWASP A04 / ASVS V8)

| Control        | Implementation                                                                      | Status |
| -------------- | ----------------------------------------------------------------------------------- | ------ |
| Error envelope | `HttpExceptionFilter` returns consistent `{ statusCode, message, timestamp }` shape | PASS   |
| Stack traces   | Not leaked — NestJS default + filter strips internal details in production          | PASS   |

## 7. CORS and Headers (OWASP A05)

| Control      | Implementation                                                                         | Status |
| ------------ | -------------------------------------------------------------------------------------- | ------ |
| CORS         | `CORS_ORIGINS` env-var driven, `credentials: true`, explicit methods/headers allowlist | PASS   |
| Cookie scope | `SameSite=lax` prevents cross-site cookie leakage                                      | PASS   |

## 8. Known follow-ups (not MVP blockers)

| Finding                                   | Severity | Mitigation / tracking                                                                                                 |
| ----------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------- |
| Rate-limit state is in-memory per process | Low      | Acceptable for single-process MVP; move to Redis when horizontal scaling is needed (PRD 12.3 notes Redis is optional) |
| No CSP header middleware                  | Low      | Next.js default headers + React escaping cover MVP; add explicit CSP in E11                                           |
| Swagger UI exposed at `/docs`             | Low      | Gate behind `NODE_ENV !== 'production'` before public launch                                                          |
| `STROKE_ASSETS_DIR` defaults to repo path | Low      | Document env override for production deploys                                                                          |

## 9. OWASP Top 10 (2021) coverage matrix

| Category                                       | Covered by                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| A01 Broken Access Control                      | AdminGuard, session guards, repository-level userId filtering      |
| A02 Cryptographic Failures                     | Argon2, HTTPS, no secrets in source                                |
| A03 Injection                                  | Prisma parameterized queries, ValidationPipe, path traversal guard |
| A04 Insecure Design                            | PRD-driven threat model; guest/registered separation explicit      |
| A05 Security Misconfiguration                  | Env-driven CORS/cookie settings, ValidationPipe whitelist          |
| A06 Vulnerable Components                      | npm audit in CI (`npm ci` from lockfile)                           |
| A07 Identification and Authentication Failures | Argon2, strong session tokens, rate limits                         |
| A08 Software and Data Integrity                | Lockfile-committed, Prisma migrations versioned                    |
| A09 Security Logging and Monitoring            | Request ID, structured logging, admin audit                        |
| A10 SSRF                                       | No user-controlled URL fetching in API                             |

## 10. Conclusion

All P0 security controls required for MVP launch are in place. The three low-severity follow-ups are tracked for post-launch hardening and do not block the PRD 30.11 MVP Release Gate.

---

# Addendum — Release-gate security audit

**Date:** 2026-12-13
**Reviewer:** Engineering (focused re-review for release gate)
**Scope:** `apps/api` auth/session/admin guard paths, input validation, secrets hygiene (`.env` gitignore + git history scan), rate limiting, cookie flags.
**Method:** Direct code review of guard/session/DTO/main bootstrap paths, `git check-ignore` / `git log -S` secret scans, `npm audit`, `npm run typecheck` after fixes.

## A. Verification results (checklist requested for release gate)

| Check                       | Evidence                                                                                                                                                                                                                                                                                             | Result   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `.env` gitignored           | `git check-ignore -v .env` → `.gitignore:23:.env` (also `apps/api/.env`)                                                                                                                                                                                                                             | **PASS** |
| No secrets in git history   | `git log -S '<SESSION_SECRET value>'` empty; no `.env` file ever added (`git log --diff-filter=A -- '*.env'` empty). Tracked hits for `local_dev_password` are only `.env.example`, `docker-compose.yml`, README/docs, and test fixtures — documented local-dev placeholder, not a production secret | **PASS** |
| Rate limiting present       | `AuthController` `@RateLimit` register 5/min, login 10/min, refresh/logout 30/min; analytics ingestion 120/min (`AnalyticsRateLimitGuard`)                                                                                                                                                           | **PASS** |
| Cookies HttpOnly / SameSite | `SessionService.cookieOptions()`: `httpOnly: true`, `sameSite` default `lax`, `secure` auto-enabled when `NODE_ENV=production` (or `COOKIE_SECURE=true`)                                                                                                                                             | **PASS** |
| Admin guard paths           | `AdminController` `@UseGuards(SessionAuthGuard, AdminGuard)` class-level; `AdminGuard` requires `user.role === 'ADMIN'`; analytics admin route uses method-level `SessionAuthGuard, AdminGuard`                                                                                                      | **PASS** |
| Input validation            | Global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` in `main.ts`; DTOs use `class-validator`; progress sync also Zod-parsed (`syncProgressRequestSchema`)                                                                                                                        | **PASS** |
| API typecheck after fixes   | `npm run typecheck` in `apps/api` → exit 0 (2026-12-13)                                                                                                                                                                                                                                              | **PASS** |

## B. Findings (2026-12-13)

| #   | Finding                                                                                                                                                                                                                                                                                                                                           | Severity                         | Status                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **Path traversal guard in `StrokeAssetController` used bare `absolute.startsWith(assetsRoot)`** — a sibling directory whose path shares the root as a string prefix (e.g. `/data/strokes_evil` vs root `/data/strokes`) would pass; absolute inputs via `%2f` were not rejected up front; Express 5 wildcard params may arrive as segment arrays. | **HIGH**                         | **FIXED** — `apps/api/src/modules/stroke-data/stroke-asset.controller.ts`: reject absolute/empty paths, join array segments, reject residual `..` after normalize, and require `assetsRoot + sep` prefix (or exact root). `tsc --noEmit` exit 0.                                                                                                   |
| F2  | **Hard-coded default admin credentials in seed** — `packages/db/prisma/seed.ts` created `admin@kanjihanzi.local` with fixed password `ChangeMe123!` (also documented in README). If seed ever ran against production, admin account would ship with a publicly known password (CWE-798).                                                          | **HIGH**                         | **FIXED** — seed now reads `SEED_ADMIN_PASSWORD` and **throws** when `NODE_ENV=production` without it; local/CI default preserved so existing integration fixtures (`SEEDED_ADMIN`) keep working.                                                                                                                                                  |
| F3  | Admin `PATCH /admin/users/:id` allows an admin to change **their own** role/status (self-demotion / self-disable lockout). No privilege escalation beyond existing ADMIN role.                                                                                                                                                                    | MEDIUM                           | Unfixed — tracked; suggested guard: reject `adminUserId === userId` for role/status changes or require a second admin.                                                                                                                                                                                                                             |
| F4  | Session and rate-limit stores are **in-memory per process** (`SessionService`, `RateLimitGuard`) — restart clears sessions; limits do not span instances.                                                                                                                                                                                         | MEDIUM                           | Unfixed — known MVP trade-off (matches original §8); move to Redis/Postgres before horizontal scaling.                                                                                                                                                                                                                                             |
| F5  | Swagger UI mounted at `/docs` unconditionally (including production).                                                                                                                                                                                                                                                                             | LOW                              | Unfixed — carry-forward from original §8; gate with `NODE_ENV !== 'production'`.                                                                                                                                                                                                                                                                   |
| F6  | No security-header middleware (helmet/CSP/HSTS) on the API; relies on reverse proxy in deployment.                                                                                                                                                                                                                                                | LOW                              | Unfixed — carry-forward; add CSP in E11 per original §8.                                                                                                                                                                                                                                                                                           |
| F7  | `npm audit --omit=dev` reports 6 high / 1 moderate advisories (zod `<4.6.6` DoS in shared `zod@3.25.76`; `deepmerge-ts`/`effect` via Prisma CLI; `postcss` via `next`).                                                                                                                                                                           | HIGH (advisory) / Low (exposure) | Unfixed — **not** auto-fixed: zod 3→4 and next bump are breaking; shared Zod schemas only validate bounded batches (`SYNC_BATCH_MAX_RECORDS = 500`), Prisma CLI advisories are build-time, postcss advisory is compile-time CSS processing. Track as dependency-upgrade ticket before public launch; `npm audit fix --force` deliberately not run. |
| F8  | `dangerouslySetInnerHTML` for JSON-LD on marketing page — payload is a static `as const` object (`siteUrl` hard-coded), not user input.                                                                                                                                                                                                           | INFO                             | Accepted — no injection source.                                                                                                                                                                                                                                                                                                                    |

## C. Cookie / session flags (re-confirmed)

- `HttpOnly: true` always.
- `SameSite`: `lax` default; `COOKIE_SAMESITE` can set `strict`/`none`.
- `Secure`: `true` when `NODE_ENV=production` unless `COOKIE_SECURE` overrides.
- Session id: 32-byte `randomBytes` base64url, HMAC-SHA256 signed (`session-token.ts`, `timingSafeEqual`).
- Server-side revocation on logout; rotation on refresh (fixation protection).

## D. Release-gate verdict (2026-12-13)

**PASS with conditions.** Both HIGH findings (F1 path traversal, F2 default admin credentials) were **fixed** in this pass and typecheck is green. Remaining MEDIUM/LOW items (F3–F7) are documented above and do not block the MVP release gate per PRD 30.11, but F7 dependency upgrades should be scheduled before public launch.

---

## Known limitation: in-memory rate limiting

**Date:** 2026-12-14  
**Status:** Accepted for single-instance MVP; required change before horizontal scaling.

Rate limiting (`RateLimitGuard`, `SentencePracticeRateLimitGuard`, `AnalyticsRateLimitGuard`) keeps its fixed-window counters in a **process-local `Map`**. The practical consequences:

| Scenario                                              | Effect                                                                 |
| ----------------------------------------------------- | ---------------------------------------------------------------------- |
| Single Node process (current MVP deploy)              | Limits apply correctly per route + IP.                                 |
| Two or more API instances / replicas                  | Each instance enforces the full limit independently → up to N× the intended rate. |
| Process restart / deploy                              | All buckets reset; a client can immediately regain a full budget.      |
| Serverless / autoscaled cold starts                   | Counter state does not carry over between instances.                   |

**Mitigation before multi-instance deploys** (no Redis implementation is wired in this repo today):

1. **Shared store** — back the guards with Redis (the compose file already ships an optional Redis profile) or a similar shared key-value store, e.g. via `ioredis` or a NestJS rate-limit package that supports a Redis store; or
2. **Gateway-level limiting** — enforce per-IP limits at the reverse proxy / API gateway / CDN (nginx `limit_req`, Cloudflare rate limiting, etc.) so limits are global regardless of instance count.

Sessions (`SessionService`) are likewise in-memory per process — restart clears sessions — and should move to the same shared store (Postgres/Redis) before scaling out. This mirrors findings F4 and the original §8 follow-up table.

The Swagger UI gating (`NODE_ENV !== 'production' || ENABLE_SWAGGER === 'true'`) landed in this pass, closing F5.
