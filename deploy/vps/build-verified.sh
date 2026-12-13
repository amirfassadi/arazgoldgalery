#!/usr/bin/env bash
# Installed root-owned; runs only as the isolated araz-build account.
set -euo pipefail
[ "$(id -un)" = araz-build ]
[[ "${1:-}" =~ ^[0-9a-f]{40}$ ]]
export GIT_TERMINAL_PROMPT=0 NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_BFF_ACCOUNTS_ENABLED=false
git -c core.hooksPath=/dev/null init -q .
git remote add origin https://github.com/amirfassadi/arazgoldgalery.git
git -c core.hooksPath=/dev/null fetch --quiet --depth=1 origin "$1"
git -c core.hooksPath=/dev/null checkout --quiet --detach "$1"
test "$(git rev-parse HEAD)" = "$1"
printf '{"commit":"%s","accountsEnabled":false}\n' "$1" > public/release.json
npm ci --no-audit --no-fund
npm run build
npm run typecheck
mkdir runtime
cp -a .next/standalone/. runtime/
mkdir -p runtime/.next
cp -a .next/static runtime/.next/static
cp -a public runtime/public
test -s runtime/server.js
