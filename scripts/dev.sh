#!/usr/bin/env bash
# Boot the full local development stack for KanjiHanzi Studio:
#   1. install workspace dependencies
#   2. generate the Prisma client
#   3. start the API and web dev servers via the root `dev` pipeline
#
# Usage: ./scripts/dev.sh
# Stop with Ctrl+C.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "error: Node.js is required (>= 20). See README prerequisites." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "error: npm is required (>= 10). See README prerequisites." >&2
  exit 1
fi

echo "==> Installing dependencies"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

if [ -f packages/db/prisma/schema.prisma ]; then
  echo "==> Generating Prisma client"
  npm run db:generate --workspace=@kanjihanzi/db
else
  echo "==> Skipping Prisma generate (packages/db/prisma/schema.prisma not found)"
fi

# The README documents per-app env files; warn early if they are missing.
missing_env=0
for env_file in apps/api/.env apps/web/.env; do
  if [ ! -f "$env_file" ]; then
    echo "warning: $env_file not found — copy the app's .env.example if available" >&2
    missing_env=1
  fi
done
if [ "$missing_env" -eq 1 ]; then
  echo "       Root .env.example lists every variable from PRD Appendix B." >&2
fi

echo "==> Starting API (http://localhost:4000) and Web (http://localhost:3000)"
echo "    Press Ctrl+C to stop."
exec npm run dev
