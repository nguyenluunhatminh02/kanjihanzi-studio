---
name: aioptimiz-stack
description: Full-stack development for aioptimiz (Next.js 15 FE + NestJS 11 BE + Prisma 6 + PostgreSQL + Redis/Bull). Use when building features, fixing bugs, running migrations, writing tests, or working with any aioptimiz module.
---
# AIOptimiz Stack

## Architecture
- **FE** (`aioptimiz-fe/`): Next.js 15 App Router, React 19, Framer Motion, Vitest+Testing Library, pnpm
- **BE** (`aioptimiz-be/`): NestJS 11, Prisma 6, Bull+Redis, Passport JWT/Google OAuth, Zod, Jest, npm
- **DB**: PostgreSQL via Docker (host port 15432 to avoid conflicts)
- **Infra**: `docker-compose.yml` in BE root, Kafka in separate dir

## BE Modules (`src/modules/`)
answers, auth, billing, brand, competitor, credits, insights, monitoring, onboarding, opportunity, prompt, prompt-run, report, scan, scoring

## FE Routes (`src/app/`)
`(app)/` main layout, `(auth)/` login, `onboarding/`, `layout.tsx`, `globals.css`

## Commands
```bash
# FE
cd aioptimiz-fe && pnpm dev | pnpm build | pnpm test | pnpm typecheck

# BE
cd aioptimiz-be
npm run dev          # nest start --watch
npm run build        # nest build
npm run test         # jest --passWithNoTests
npm run test:e2e
npm run db:migrate   # prisma migrate dev
npm run db:deploy    # prisma migrate deploy
npm run db:seed
npm run db:studio
npm run db:generate
```

## Prisma Notes
- `@db.Citext` requires `CREATE EXTENSION IF NOT EXISTS citext` (raw SQL migration)
- Custom CHECK constraints via raw SQL (see schema header)
- `DATABASE_URL` in `.env`, never commit
- `prisma mcp` available as MCP server for AI-assisted DB queries

## Env Keys (BE `.env`, never hardcode)
Runtime, Session/Cookie, CORS, JWT (min 32 chars), Postgres (USER/PASSWORD/DB/PORT/DATABASE_URL/DATABASE_URL_TEST)

## Testing
- BE: Jest + supertest, always `--passWithNoTests`
- FE: Vitest + @testing-library/react + jsdom
- Both have `openapi.yaml` for contract verification
