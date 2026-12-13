#!/usr/bin/env bash
# FIRST installation only. Requires an operator's interactive sudo authentication.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
[ "$(id -u)" = 0 ] || { echo 'STOP: run with sudo in your terminal'; exit 1; }
SOURCE="$(cd "$(dirname "$0")/../.." && pwd -P)"
BASE=/srv/araz
UNIT=/etc/systemd/system/araz-web.service
CONF=/etc/nginx/conf.d/arazgoldgallery.ir.conf
DOMAIN=arazgoldgallery.ir
REL="$BASE/releases/20261213-first"
exec 9>/run/lock/araz-first-install.lock
flock -n 9 || { echo 'STOP: another Araz installation is running'; exit 1; }
test -s "$SOURCE/runtime/server.js"
for command in certbot flock useradd install openssl; do command -v "$command" >/dev/null; done
mode="${1:-first}"
case "$mode" in
  first) bash "$SOURCE/deploy/vps/preflight.sh" ;;
  --resume)
    # Resume only the exact failed first installation produced by this script.
    test "$(readlink -f "$BASE/current")" = "$REL"
    test "$(stat -c %U "$BASE" "$REL" "$UNIT" | sort -u)" = root
    cmp -s "$SOURCE/runtime/server.js" "$REL/server.js"
    grep -qx '# managed-by-araz-vps-20261213' "$UNIT"
    node_bin="$(readlink -f "$(command -v node)")"
    cmp -s <(sed "s|ExecStart=/usr/bin/node |ExecStart=$node_bin |" "$SOURCE/deploy/vps/araz-web.service") "$UNIT"
    nginx -t
    test ! -e "$CONF" || grep -qx '# managed-by-araz-vps-20261213' "$CONF"
    # Do not create a duplicate name in another active virtual host.
    active_config="$(nginx -T 2>/dev/null)"
    printf '%s\n' "$active_config" | awk -v own="$CONF:" '/^# configuration file / {ours=($4==own)} !ours && /^[[:space:]]*server_name[[:space:]]/ {print}' | tr ';' ' ' | tr -s '[:space:]' '\n' | awk '$0 == "arazgoldgallery.ir" {found=1} END {exit found}'
    unset active_config
    if [ -n "$(ss -ltnH 'sport = :4181')" ]; then systemctl is-active --quiet araz-web; fi
    ;;
  *) echo 'STOP: usage: install-first.sh [--resume]'; exit 1 ;;
esac
actual_v4="$(getent ahostsv4 "$DOMAIN" | awk '{print $1}' | sort -u)"
[ "$actual_v4" = 87.107.54.244 ] || { echo 'STOP: review DNS A records'; exit 1; }
actual_v6="$(getent ahostsv6 "$DOMAIN" 2>/dev/null | awk '$1 !~ /^::ffff:/ {print $1}' | sort -u || true)"
[ -z "$actual_v6" ] || { echo 'STOP: review DNS AAAA records before TLS'; exit 1; }
backup="$(mktemp -d /var/backups/araz-first-install.XXXXXX)"
chmod 700 "$backup"
added_unit=0
added_conf=0
rollback() {
  local original_status=$?
  trap - ERR
  set +e
  echo "INSTALL FAILED; preserving diagnostics in $backup"
  if [ "$added_conf" = 1 ] && [ -f "$CONF" ] && grep -qx '# managed-by-araz-vps-20261213' "$CONF"; then
    mv "$CONF" "$backup/failed-araz.conf"
    if nginx -t; then systemctl reload nginx || echo 'STOP: check Nginx reload manually'; fi
  fi
  if [ "$added_unit" = 1 ]; then
    systemctl disable --now araz-web || echo 'STOP: check Araz service shutdown manually'
  fi
  echo 'Araz files/account are preserved. No existing site configuration was replaced.'
  exit "$original_status"
}
trap rollback ERR
if [ "$mode" = first ]; then
install -d -m 755 "$BASE/releases" "$REL"
useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin araz-web
cp -a "$SOURCE/runtime/." "$REL/"
chown -R root:root "$REL"
chmod -R u=rwX,go=rX "$REL"
ln -s "$REL" "$BASE/current"
node_bin="$(readlink -f "$(command -v node)")"
case "$node_bin" in /usr/*|/opt/*) ;; *) echo 'STOP: Node must be system-wide'; false;; esac
sed "s|ExecStart=/usr/bin/node |ExecStart=$node_bin |" "$SOURCE/deploy/vps/araz-web.service" > "$UNIT"
chmod 644 "$UNIT"
added_unit=1
systemd-analyze verify "$UNIT"
systemctl daemon-reload
fi
added_unit=1
systemctl enable --now araz-web
healthy=0
for attempt in $(seq 1 20); do
  if curl --noproxy '*' -fsS -o /dev/null http://127.0.0.1:4181/; then healthy=1; break; fi
  sleep 1
done
[ "$healthy" = 1 ]
curl --noproxy '*' -fsS -o /dev/null http://127.0.0.1:4181/preview
install -d -m 755 /var/www/araz-acme/.well-known/acme-challenge
install -m 644 "$SOURCE/deploy/vps/araz-http.conf" "$CONF"
added_conf=1
nginx -t
systemctl reload nginx
wait_http_body() {
  local url="$1" expected="$2" body attempt
  shift 2
  for attempt in $(seq 1 20); do
    if body="$(curl --noproxy '*' --connect-timeout 2 --max-time 5 -fsS "$@" "$url" 2>/dev/null)" && [[ "$body" == *"$expected"* ]]; then return 0; fi
    sleep 1
  done
  echo "STOP: expected Araz response was not served at $url" >&2
  return 1
}
# Nginx reload returns before new workers necessarily serve requests. Check content,
# not just a 200 from the old default virtual host, and allow the reload to settle.
wait_http_body "http://$DOMAIN/" 'ARAZ GOLD GALLERY' --resolve "$DOMAIN:80:127.0.0.1"
challenge="araz-check-$(date +%s)"
printf '%s' "$challenge" > "/var/www/araz-acme/.well-known/acme-challenge/$challenge"
wait_http_body "http://$DOMAIN/.well-known/acme-challenge/$challenge" "$challenge"
# Reuse an existing ACME account. Stop if account setup or operator input is needed.
certbot certonly --non-interactive --webroot -w /var/www/araz-acme \
  --cert-name "$DOMAIN" -d "$DOMAIN" --keep-until-expiring
openssl x509 -in "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" -noout -checkhost "$DOMAIN"
cp -a "$CONF" "$backup/araz-http.conf"
install -m 644 "$SOURCE/deploy/vps/araz-https.conf" "$CONF"
nginx -t
systemctl reload nginx
wait_http_body "https://$DOMAIN/" 'ARAZ GOLD GALLERY' --resolve "$DOMAIN:443:127.0.0.1"
wait_http_body "https://$DOMAIN/preview" 'DEMO-000'
systemctl is-active nginx araz-web
trap - ERR
printf 'ARAZ VPS READY: https://%s\nBackup directory: %s\n' "$DOMAIN" "$backup"
echo 'Existing site configurations, DNS, databases and other application services were not changed.'
