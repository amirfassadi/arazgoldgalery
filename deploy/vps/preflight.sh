#!/usr/bin/env bash
# Read-only checks for a FIRST installation. Any existing Araz resource needs review.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo 'STOP: run this read-only check with sudo'; exit 1; }
for tool in nginx node curl ss systemctl getent sha256sum; do
  command -v "$tool" >/dev/null || { echo "STOP: missing $tool"; exit 1; }
done
nginx -t
node --version
node -e 'const v=Number(process.versions.node.split(".")[0]);if(v<22||v>=25)process.exit(1)'
echo '--- Existing web servers (names/listeners only)'
config="$(nginx -T 2>/dev/null)"
printf '%s\n' "$config" | awk '/^# configuration file/ || /^[[:space:]]*(listen|server_name)[[:space:]]/'
echo '--- Active services'
systemctl list-units --type=service --state=running --no-pager
echo '--- Space and memory'
df -h / /srv
free -h
echo '--- DNS'
getent ahostsv4 arazgoldgallery.ir
getent ahostsv6 arazgoldgallery.ir || true
echo '--- First-install collision checks'
for item in /srv/araz /etc/systemd/system/araz-web.service /etc/nginx/conf.d/arazgoldgallery.ir.conf; do
  if [ -e "$item" ] || [ -L "$item" ]; then echo "STOP: inspect existing $item"; exit 1; fi
done
if getent passwd araz-web >/dev/null || getent group araz-web >/dev/null; then
  echo 'STOP: inspect existing araz-web account/group'; exit 1
fi
listeners="$(ss -ltnH 'sport = :4181')"
[ -z "$listeners" ] || { echo 'STOP: port 4181 is occupied'; exit 1; }
if printf '%s\n' "$config" | awk '/^[[:space:]]*server_name[[:space:]]/ {print}' | tr ';' ' ' | tr -s '[:space:]' '\n' | awk '$0 == "arazgoldgallery.ir" {found=1} END {exit !found}'; then
  echo 'STOP: domain already configured; inspect its owner before changing it'; exit 1
fi
echo 'PREFLIGHT PASSED: no resources created or changed.'
