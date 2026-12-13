#!/usr/bin/env bash
# scripts/publish-pages.sh
#
# Publishes the portfolio to GitHub Pages without GitHub Actions.
#
# GitHub Pages serves the branch `gh-pages` ("Deploy from a branch").
# This script runs the quality gate and the browser tests locally, builds
# `dist/`, checks that `dist/index.html` is byte-identical to the released
# page, commits exactly `dist/` (plus `.nojekyll`) on top of `gh-pages`
# and pushes it (fast-forward only, never --force). It then waits for the
# Pages build and runs the production smoke test against the live URL.
#
# Usage: bash scripts/publish-pages.sh            (full run)
#        SKIP_E2E=1 bash scripts/publish-pages.sh (skip the local browser tests)
#
# Requirements: clean working tree on master, pushed to origin; Node 22,
# pnpm 12 (via scripts/pnpm22.sh); `gh` signed in for the build status.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [[ -x /opt/homebrew/opt/node@22/bin/node ]]; then PATH="/opt/homebrew/opt/node@22/bin:$PATH"; fi

REPO="Benriez/portfolio"
LIVE_URL="https://benriez.github.io/portfolio/"
RELEASE="src/release/portfolio.html"
PNPM=(bash scripts/pnpm22.sh)

say() { printf '\n== %s ==\n' "$*"; }
die() { printf 'publish-pages: %s\n' "$*" >&2; exit 1; }

say "Source state"
[[ "$(git rev-parse --abbrev-ref HEAD)" == "master" ]] || die "not on master"
[[ -z "$(git status --porcelain)" ]] || die "working tree is not clean"
git fetch --quiet origin master
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/master)" ]] ||
  die "master is not identical to origin/master; push the source first"
SOURCE_SHA="$(git rev-parse HEAD)"
echo "source commit: $SOURCE_SHA"

say "Quality gate"
"${PNPM[@]}" install --frozen-lockfile
"${PNPM[@]}" check
"${PNPM[@]}" verify:docs
"${PNPM[@]}" verify:public-release

say "Build"
rm -rf dist
"${PNPM[@]}" build
cmp dist/index.html "$RELEASE" || die "dist/index.html differs from $RELEASE"
echo "dist/index.html is byte-identical to $RELEASE"

if [[ "${SKIP_E2E:-}" != "1" ]]; then
  say "Browser tests"
  node scripts/static-server.mjs 4321 /portfolio >/dev/null 2>&1 &
  SERVER=$!
  trap 'kill "$SERVER" 2>/dev/null || true' EXIT
  sleep 1
  "${PNPM[@]}" exec playwright test
  kill "$SERVER" 2>/dev/null || true
  trap - EXIT
fi

say "Commit to gh-pages"
STAGE="$(mktemp -d)"
cleanup_stage() { rm -rf "$STAGE"; }
trap cleanup_stage EXIT
REMOTE_URL="$(git remote get-url origin)"
if git ls-remote --exit-code --heads origin gh-pages >/dev/null 2>&1; then
  git clone --quiet --depth 1 --branch gh-pages --single-branch "$REMOTE_URL" "$STAGE"
else
  git -C "$STAGE" init --quiet --initial-branch gh-pages
  git -C "$STAGE" remote add origin "$REMOTE_URL"
fi
find "$STAGE" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$STAGE"/
touch "$STAGE/.nojekyll"
git -C "$STAGE" add -A
if git -C "$STAGE" diff --cached --quiet; then
  echo "gh-pages already holds this build; nothing to publish"
else
  git -C "$STAGE" -c user.name="$(git config user.name)" -c user.email="$(git config user.email)" \
    commit --quiet -m "publish: portfolio from ${SOURCE_SHA:0:7}" -m "Source: $REPO@$SOURCE_SHA"
  git -C "$STAGE" push --quiet origin HEAD:gh-pages
fi
PAGES_SHA="$(git -C "$STAGE" rev-parse HEAD)"
echo "gh-pages commit: $PAGES_SHA"

say "Wait for GitHub Pages"
for _ in $(seq 1 60); do
  read -r status commit < <(gh api "repos/$REPO/pages/builds/latest" --jq '"\(.status) \(.commit)"')
  if [[ "$commit" == "$PAGES_SHA" && "$status" == "built" ]]; then break; fi
  [[ "$commit" == "$PAGES_SHA" && "$status" == "errored" ]] && die "Pages build failed"
  sleep 10
done
[[ "$commit" == "$PAGES_SHA" && "$status" == "built" ]] || die "Pages build not finished in time"
echo "Pages build: $status ($commit)"

say "Production smoke"
for attempt in $(seq 1 12); do
  live_sum="$(curl -fsS -H 'Cache-Control: no-cache' "$LIVE_URL?v=$PAGES_SHA" | shasum -a 256 | cut -d' ' -f1)"
  [[ "$live_sum" == "$(shasum -a 256 "$RELEASE" | cut -d' ' -f1)" ]] && break
  echo "live page not updated yet (attempt $attempt), waiting for the CDN"
  sleep 15
done
PLAYWRIGHT_PRODUCTION_URL="$LIVE_URL" "${PNPM[@]}" exec playwright test \
  tests/e2e/production-smoke.spec.ts --project desktop-1440

say "Published"
echo "live: $LIVE_URL"
echo "source: $SOURCE_SHA"
echo "gh-pages: $PAGES_SHA"
