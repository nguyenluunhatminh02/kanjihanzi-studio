# KanjiHanzi Studio — Web (Next.js) multi-stage image.
#
# Build context must be the repository root:
#   docker build -f apps/web/Dockerfile -t kanjihanzi-web .
# Run:
#   docker run --rm -p 3000:3000 \
#     -e NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 \
#     kanjihanzi-web
#
# Assumes npm workspaces with apps/web exposing `build` (next build) and
# `start` (next start) scripts — provided by the web module.
#
# Note: this image runs `next start` from the full workspace output, so it
# works whether or not next.config sets `output: 'standalone'`. If standalone
# output is enabled later, the runner stage can be slimmed to .next/standalone.

ARG NODE_VERSION=24

# ---------------------------------------------------------------------------
# Base: shared Node image and workdir
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat

# ---------------------------------------------------------------------------
# Stage 1: deps — install workspace dependencies from the lockfile.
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
# Stage 2: build — next build (includes type checking and bundling).
# NEXT_PUBLIC_* values are inlined at build time; override via build args.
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

ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build --workspace apps/web

# ---------------------------------------------------------------------------
# Stage 3: runner — production runtime only.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN apk add --no-cache libc6-compat \
  && addgroup -S nodejs \
  && adduser -S nextjs -G nodejs

COPY --from=build --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=build --chown=nextjs:nodejs /app/package-lock.json ./package-lock.json
COPY --from=build --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nextjs:nodejs /app/apps/web ./apps/web
COPY --from=build --chown=nextjs:nodejs /app/packages ./packages

USER nextjs
EXPOSE 3000

CMD ["npm", "run", "start", "--workspace", "apps/web"]
