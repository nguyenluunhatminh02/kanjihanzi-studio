# KanjiHanzi Studio — API (NestJS) multi-stage image.
#
# Build context must be the repository root:
#   docker build -f apps/api/Dockerfile -t kanjihanzi-api .
# Run (with DATABASE_URL set, DB reachable):
#   docker run --rm -p 4000:4000 -e DATABASE_URL=... kanjihanzi-api
#
# Assumes npm workspaces with a root `build` script (Turborepo) and a
# packages/db Prisma schema — provided by the Foundation/db modules.

ARG NODE_VERSION=24

# ---------------------------------------------------------------------------
# Base: shared Node image and workdir
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat

# ---------------------------------------------------------------------------
# Stage 1: deps — install workspace dependencies from the lockfile.
# Workspace manifests are copied first so this layer is cached until
# a package.json changes.
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
# Every workspace manifest must exist so package-lock.json stays in sync
# with the workspaces globs (apps/*, packages/*) during npm ci.
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/stroke-data/package.json packages/stroke-data/
RUN npm ci

# ---------------------------------------------------------------------------
# Stage 2: build — generate the Prisma client, then build all workspaces.
# ---------------------------------------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/package-lock.json ./package-lock.json
COPY --from=deps /app/apps/api/package.json ./apps/api/package.json
COPY --from=deps /app/apps/web/package.json ./apps/web/package.json
COPY --from=deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=deps /app/packages/db/package.json ./packages/db/package.json
COPY --from=deps /app/packages/stroke-data/package.json ./packages/stroke-data/package.json
COPY . .

# Prisma client must exist before TypeScript compiles code that imports it.
RUN npx prisma generate --schema packages/db/prisma/schema.prisma

# Root build script runs `turbo run build` for every workspace (api + shared + db).
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 3: runner — production runtime only.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4000

RUN apk add --no-cache libc6-compat \
  && addgroup -S app \
  && adduser -S app -G app

COPY --from=build --chown=app:app /app/package.json ./package.json
COPY --from=build --chown=app:app /app/package-lock.json ./package-lock.json
# Full node_modules is kept so the Prisma CLI stays available for
# `npx prisma migrate deploy` when migrations are applied at deploy time.
COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=app:app /app/apps/api/package.json ./apps/api/package.json
# Stroke assets (apps/api/public/strokes, ~270MB) are required at runtime:
# StrokeAssetController and PracticeService read them from
# <cwd>/apps/api/public/strokes. They are NOT in .dockerignore, so `COPY . .`
# in the build stage carries them; copy them into the runner explicitly or
# the production image serves 404 for every stroke asset.
COPY --from=build --chown=app:app /app/apps/api/public ./apps/api/public
COPY --from=build --chown=app:app /app/packages ./packages

USER app
EXPOSE 4000

# Apply pending migrations as a separate deploy step, e.g.:
#   npx prisma migrate deploy --schema packages/db/prisma/schema.prisma
CMD ["node", "apps/api/dist/main.js"]
