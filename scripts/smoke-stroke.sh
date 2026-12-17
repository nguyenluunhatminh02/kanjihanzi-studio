#!/usr/bin/env bash
# Smoke-check stroke asset delivery over HTTP (W3 Docker deploy + HTTP cache).
#
# Asserts the two cache invariants fixed in StrokeAssetController /
# StrokeDataController:
#   1. a known existing asset  -> 200 + `Cache-Control: public, max-age=31536000, immutable`
#   2. a path that cannot exist -> 404 + `Cache-Control: no-store` (never the
#      immutable policy, which would pin a miss in CDN/browser caches for a year)
#
# Usage:
#   scripts/smoke-stroke.sh                       # defaults, local API on :4000
#   API_BASE_URL=https://api.example.com/api/v1 scripts/smoke-stroke.sh
#   ASSET_KEY=JAPANESE_KANJI/<id>/<version>/<file>.json scripts/smoke-stroke.sh
#
# Exit code 0 = all checks passed.
set -euo pipefail

BASE_URL="${API_BASE_URL:-http://localhost:4000/api/v1}"
# MANIFEST.json lives at the root of apps/api/public/strokes and is served by
# StrokeAssetController like any other asset — a stable, DB-independent probe.
ASSET_KEY="${ASSET_KEY:-MANIFEST.json}"
MISSING_KEY="${MISSING_KEY:-__smoke_missing__/no-such-asset.json}"

pass=0
fail=0

check() {
  local label="$1" ok="$2" detail="$3"
  if [ "$ok" = "1" ]; then
    pass=$((pass + 1))
    printf 'PASS  %s\n' "$label"
  else
    fail=$((fail + 1))
    printf 'FAIL  %s — %s\n' "$label" "$detail"
  fi
}

fetch_headers() {
  # $1 = path under /strokes/, $2 = file to write headers to
  curl -sS -o /dev/null -D "$2" -w '%{http_code}' "${BASE_URL}/strokes/$1" || true
}

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

# --- 1. Existing asset: 200 + long immutable cache -------------------------
code="$(fetch_headers "$ASSET_KEY" "$tmpdir/ok.hdr")"
cc="$(tr -d '\r' < "$tmpdir/ok.hdr" | awk -F': ' 'tolower($1)=="cache-control"{print $2; exit}')"
[ "$code" = "200" ] && ok=1 || ok=0
check "asset $ASSET_KEY returns 200" "$ok" "got HTTP $code"
case "$cc" in
  *"max-age=31536000"*immutable*) ok=1 ;;
  *) ok=0 ;;
esac
check "200 carries immutable 1y cache" "$ok" "Cache-Control: ${cc:-<missing>}"

# --- 2. Missing asset: 404 + no-store -------------------------------------
code="$(fetch_headers "$MISSING_KEY" "$tmpdir/miss.hdr")"
cc="$(tr -d '\r' < "$tmpdir/miss.hdr" | awk -F': ' 'tolower($1)=="cache-control"{print $2; exit}')"
[ "$code" = "404" ] && ok=1 || ok=0
check "missing asset returns 404" "$ok" "got HTTP $code"
case "$cc" in
  *immutable*|*max-age=31536000*) ok=0 ;;
  *"no-store"*) ok=1 ;;
  *) ok=0 ;;
esac
check "404 is not cacheable as immutable" "$ok" "Cache-Control: ${cc:-<missing>}"

printf '\n%s passed, %s failed (base: %s)\n' "$pass" "$fail" "$BASE_URL"
[ "$fail" -eq 0 ]
