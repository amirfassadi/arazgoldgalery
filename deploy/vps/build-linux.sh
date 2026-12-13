#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[ "$(uname -s)" = Linux ] || { echo 'STOP: build the runtime on Linux'; exit 1; }
[ "$(id -u)" != 0 ] || { echo 'STOP: build as an unprivileged user'; exit 1; }
[ ! -e runtime ] || { echo 'STOP: runtime already exists; use a fresh source directory'; exit 1; }
for env_file in .env .env.local .env.production .env.production.local; do
  [ ! -e "$env_file" ] || { echo 'STOP: unexpected environment file in source'; exit 1; }
done
node -e 'const v=Number(process.versions.node.split(".")[0]);if(v<22||v>=25)process.exit(1)'
export NEXT_PUBLIC_BFF_ACCOUNTS_ENABLED=false
export NEXT_TELEMETRY_DISABLED=1
npm ci --no-audit --no-fund
npm run build
npm run typecheck
mkdir runtime
cp -a .next/standalone/. runtime/
mkdir -p runtime/.next
cp -a .next/static runtime/.next/static
cp -a public runtime/public
test -s runtime/server.js
printf '%s\n' 'Runtime built. No server configuration or active release changed.'
