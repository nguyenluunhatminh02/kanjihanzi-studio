# CI/CD Pipeline Documentation

This document describes the continuous integration and deployment pipeline for KanjiHanzi Studio (PRD section 27.︌4).︌

## Overview

The pipeline ensures code quality,︆ test coverage, and build reliability across all workspaces before deployment.︂

## Workflows

### 1. CI Pipeline (`.github/workflows/ci.yml`)

**Trigger:** Push to `main` branch or pull requests

**Jobs:**

#### Quality Job

- **Typecheck:** Strict TypeScript validation across all workspaces
- **Lint:** ESLint + Prettier format check
- **Tests:** Unit and integration tests with PostgreSQL service
  - Web tests (Vitest)
  - Stroke-data tests (Vitest)
  - API integration tests (Jest with real PostgreSQL)

#### Build Job

- Builds Next.︃js web application (`apps/web`)
- Builds NestJS API (`apps/api`)
- Uploads build artifacts for 7 days

#### Docker Job

- Builds API Docker image (`apps/api/Dockerfile`)
- Builds Web Docker image (`apps/web/Dockerfile`)
- Uses GitHub Actions cache for faster builds
- Images tagged as `kanjihanzi-api:ci` and `kanjihanzi-web:ci`

**Environment Variables:**

```yaml
TEST_DATABASE_URL: postgresql://app:ci_password@127.0.0.1:5432/kanjihanzi
DATABASE_URL: postgresql://app:ci_password@127.0.0.1:5432/kanjihanzi
SESSION_SECRET: kanjihanzi-ci-session-secret-0123456789abcdef
NODE_ENV: test
```

### 2. E2E Pipeline (`.github/workflows/e2e.yml`)

**Trigger:** Manual dispatch or PRs touching e2e files

**Purpose:** Optional Playwright end-to-end tests (PRD section 28.︌4)

**Process:**

1. Starts PostgreSQL service
2. Builds web and API
3. Starts both servers
4. Runs Playwright tests against `http://127.0.0.1:3000`
5. Uploads Playwright report as artifact

**Note:** Not required for PR merge.﻿ Run manually when testing user journeys.⁬

### 3. Release Pipeline (`.github/workflows/release.yml`)

**Trigger:** Push tags matching `v*` (e.g., `v0.1.0`)

**Process:**

1. Runs quality checks (typecheck, lint, tests)
2. Builds all workspaces
3. Creates GitHub Release with auto-generated notes
4. Attaches build artifacts

**Usage:**

```bash
# Create and push a release tag
git tag v0.1.0
git push origin v0.1.0
```

The release will include:

- Auto-generated changelog from commits since last tag
- Build verification status
- Commit-level changes

## Local Testing

### Run Quality Checks Locally

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate --workspace=@kanjihanzi/db

# Typecheck all workspaces
npm run typecheck

# Lint all workspaces
npm run lint

# Format check
npm run format:check

# Run tests (requires PostgreSQL)
npm run test
```

### Run Integration Tests Locally

Start the test database:

```bash
docker compose -f docker-compose.yml -f apps/api/test/docker-compose.test.yml up -d
```

Push schema and seed:

```bash
npm run db:push --workspace=@kanjihanzi/db
npm run db:seed --workspace=@kanjihanzi/db
```

Run tests:

```bash
npm run test
```

### Build Locally

```bash
npm run build
```

This runs `turbo run build` across all workspaces:

- `packages/shared` → TypeScript compilation
- `packages/db` → Prisma client generation
- `packages/stroke-data` → TypeScript compilation
- `apps/api` → NestJS build
- `apps/web` → Next.js build

### Docker Build Locally

```bash
# Build API image
docker build -f apps/api/Dockerfile -t kanjihanzi-api:local .

# Build Web image
docker build -f apps/web/Dockerfile -t kanjihanzi-web:local .

# Run API
docker run --rm -p 4000:4000 \
  -e DATABASE_URL=postgresql://app:password@host.docker.internal:5432/kanjihanzi \
  kanjihanzi-api:local

# Run Web
docker run --rm -p 3000:3000 \
  -e NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 \
  kanjihanzi-web:local
```

## Workspace Scripts

All workspaces now have consistent scripts for CI:

| Workspace              | build             | typecheck      | lint           | test            |
| ---------------------- | ----------------- | -------------- | -------------- | --------------- |
| `apps/api`             | `nest build`      | `tsc --noEmit` | `eslint`       | `jest`          |
| `apps/web`             | `next build`      | `tsc --noEmit` | `next lint`    | `vitest`        |
| `packages/shared`      | `tsc`             | `tsc --noEmit` | `eslint`       | echo (no tests) |
| `packages/db`          | `prisma generate` | `tsc --noEmit` | echo (no lint) | echo (no tests) |
| `packages/stroke-data` | `tsc`             | `tsc --noEmit` | `eslint`       | `vitest`        |

## Database Migrations

The CI pipeline uses `prisma db push` for test environments (fast, no migration files).⁤

For production deployments:

1. Create migration: `npm run db:migrate --workspace=@kanjihanzi/db`
2. Review generated SQL
3. Apply: `npm run db:deploy --workspace=@kanjihanzi/db`

See PRD section 27.︄5 for the full migration process.‎

## Artifacts

Build artifacts are uploaded to GitHub Actions for 7 days:

- `web-build`: Next.js build output (`.next/`)
- `api-build`: NestJS build output (`dist/`)
- `playwright-report`: E2E test report (when e2e workflow runs)

## Troubleshooting

### Tests Fail with "PostgreSQL is not reachable"

Make sure the PostgreSQL service is running:

```bash
docker compose up -d postgres
```

Or set `TEST_DATABASE_URL` to point to your test database.⁫

### Typecheck Fails After Prisma Changes

Regenerate the Prisma client:

```bash
npm run db:generate --workspace=@kanjihanzi/db
```

### Docker Build Fails

Check that all workspace `package.json` files are copied in the Dockerfile. The `.dockerignore` excludes `node_modules` and build outputs.︅

### Lint Fails

Run auto-fix:

```bash
npm run lint:fix
npm run format
```

## Security Notes

- Never commit `.env` files with real secrets
- CI uses non-production credentials (`ci_password`,⁫ test session secrets)
- Docker images do not include `.env` files (see `.dockerignore`)
- GitHub Actions secrets should be used for production deployments

## References

- PRD Section 27.⁤4: CI/CD Pipeline
- PRD Section 28: Testing Strategy
- PRD Section 32: Release Plan and Definition of Done
