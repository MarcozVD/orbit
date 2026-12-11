#!/usr/bin/env bash
#
# The one condition for any merge (brief T1, `.team/CONTRATOS.md`, PROTOCOLO §4).
#
# Runs, in order: build · tests · clippy · type generation without drift · typecheck · lint ·
# frontend tests. Any failure stops the script with a non-zero exit code.
#
# On Windows run it with Git Bash, which is the only sane bash on the machine
# (`.team/CONOCIDOS.md` → C6):
#
#   "C:\Program Files\Git\bin\bash.exe" scripts/check.sh
#
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

step() {
  printf '\n\033[1m==> %s\033[0m\n' "$1"
}

fail() {
  printf '\n\033[31m✗ %s\033[0m\n' "$1" >&2
  exit 1
}

step "cargo build (whole workspace, all targets)"
cargo build --workspace --all-targets

step "cargo test (whole workspace)"
cargo test --workspace

step "cargo clippy (warnings are errors)"
cargo clippy --workspace --all-targets -- -D warnings

step "regenerate TypeScript types from crates/core (L2.3, L3.7)"
cargo run --quiet -p cli -- gen-types

if [ ! -d packages/shared/types ]; then
  fail "packages/shared/types does not exist after gen-types"
fi

if [ -z "$(ls -A packages/shared/types)" ]; then
  fail "gen-types produced no files"
fi

if [ -n "$(git status --porcelain -- packages/shared/types)" ]; then
  git --no-pager diff -- packages/shared/types || true
  git status --porcelain -- packages/shared/types
  fail "generated types are out of date — commit the result of 'pnpm gen:types'"
fi
echo "generated types are up to date"

step "pnpm install (frozen lockfile, L6.2)"
pnpm install --frozen-lockfile

step "pnpm typecheck"
pnpm typecheck

step "pnpm --filter landing build (static landing)"
pnpm --filter landing build

step "pnpm lint"
pnpm lint

step "pnpm test"
pnpm test

printf '\n\033[32m✓ check passed\033[0m\n'
