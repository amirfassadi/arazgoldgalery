#!/usr/bin/env bash
# One-time root installation; never executes repository application code as root.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
[ "$(id -u)" = 0 ] || { echo 'STOP: run with sudo in your terminal'; exit 1; }
SOURCE="$(cd "$(dirname "$0")" && pwd -P)"
for command in python3 git systemd-run runuser flock useradd; do command -v "$command" >/dev/null; done
exec 9>/run/lock/araz-cicd-setup.lock
flock -n 9 || { echo 'STOP: another Araz CI/CD setup is running'; exit 1; }
grep -qx '# managed-by-araz-vps-20261213' /etc/systemd/system/araz-web.service
systemctl is-active --quiet araz-web.service
test "$(readlink -f /srv/araz/current | xargs dirname)" = /srv/araz/releases
for path in /usr/local/sbin/araz-deploy /etc/systemd/system/araz-deploy.service /etc/systemd/system/araz-deploy.timer; do
  if [ -e "$path" ] || [ -L "$path" ]; then
    grep -q 'managed-by-araz-cicd-20261213\|Root-installed Araz deploy controller' "$path" || { echo "STOP: unexpected $path"; exit 1; }
    test ! -L "$path"
  fi
done
if [ -e /var/lib/araz-deploy ]; then
  grep -qx managed-by-araz-cicd-20261213 /var/lib/araz-deploy/.managed
else
  test ! -e /var/cache/araz-build
  test ! -e /usr/local/lib/araz-deploy
  if getent passwd araz-build >/dev/null || getent group araz-build >/dev/null; then
    echo 'STOP: araz-build already exists without an Araz deployment marker'; exit 1
  fi
fi
# Refuse setup until production has a successful CI marker for its exact HEAD.
PYTHONDONTWRITEBYTECODE=1 python3 "$SOURCE/araz-deploy.py" --check
head="$(git ls-remote --heads https://github.com/amirfassadi/arazgoldgalery.git refs/heads/production | awk '{print $1}')"
[[ "$head" =~ ^[0-9a-f]{40}$ ]]
marker="$(git ls-remote --refs https://github.com/amirfassadi/arazgoldgalery.git "refs/tags/araz-ci/$head")"
test "$marker" = "$head"$'\t'"refs/tags/araz-ci/$head"
install -d -m 755 /var/lib/araz-deploy /var/lib/araz-deploy/builds /usr/local/lib/araz-deploy
printf '%s\n' managed-by-araz-cicd-20261213 > /var/lib/araz-deploy/.managed
if ! getent passwd araz-build >/dev/null; then
  useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin araz-build
fi
install -d -o araz-build -g araz-build -m 700 /var/cache/araz-build
install -o root -g root -m 755 "$SOURCE/araz-deploy.py" /usr/local/sbin/araz-deploy
install -o root -g root -m 755 "$SOURCE/build-verified.sh" /usr/local/lib/araz-deploy/build-verified.sh
install -o root -g root -m 644 "$SOURCE/araz-deploy.service" /etc/systemd/system/araz-deploy.service
install -o root -g root -m 644 "$SOURCE/araz-deploy.timer" /etc/systemd/system/araz-deploy.timer
systemd-analyze verify /etc/systemd/system/araz-deploy.service /etc/systemd/system/araz-deploy.timer
systemctl daemon-reload
systemctl enable --now araz-deploy.timer
systemctl start --no-block araz-deploy.service
systemctl is-active araz-deploy.timer
echo 'ARAZ CI/CD ENABLED. First automatic deployment queued; verify /release.json after the build.'
echo 'Live version remains available during the build. Only araz-web is restarted on activation.'
