#!/bin/sh
# Updates Dyson Nestbox to the newest release and restarts it.
# If the new version does not start, it goes back to the previous one automatically.
#
#   sudo /opt/dyson-nestbox/deploy/update.sh          # newest release (tag); leave out sudo if you are root
#   sudo /opt/dyson-nestbox/deploy/update.sh v0.2.0   # a specific release
#
# SPDX-License-Identifier: EUPL-1.2
set -eu

APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
SERVICE=${SERVICE:-nestbox}
PORT=$(grep -E '^PORT=' "$ENV_FILE" 2>/dev/null | cut -d= -f2 || true)
PORT=${PORT:-8080}

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (with sudo if your server has it)."; exit 1; }
cd "$APP_DIR"
[ -d .git ] || { echo "$APP_DIR is not a git copy. See docs/install/updating.md (switching to git)."; exit 1; }

# Read the settings file the way systemd does (KEY=value per line), without running it as shell
# code, so values such as MAIL_FROM=Dyson Nestbox <no-reply@school.lu> are safe.
load_env() {
  [ -f "$ENV_FILE" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|'#'*|';'*) continue ;; *=*) ;; *) continue ;; esac
    key=${line%%=*}; val=${line#*=}
    case "$key" in *[!A-Za-z0-9_]*|'') continue ;; esac
    case "$val" in \"*\") val=${val#\"}; val=${val%\"} ;; \'*\') val=${val#\'}; val=${val%\'} ;; esac
    export "$key=$val"
  done < "$ENV_FILE"
}
cli() { ( load_env; runuser -u nestbox -- node --no-warnings=ExperimentalWarning server/cli.js "$@" ); }
health() { curl -fsS "http://127.0.0.1:$PORT/api/health" 2>/dev/null; }

echo "1/4  Backing up the database…"
cli backup

echo "2/4  Fetching updates…"
git fetch --quiet --tags --force origin   # --force: take a tag that was moved on Codeberg
OLD=$(git rev-parse HEAD)
TARGET=${1:-$(git describe --tags --abbrev=0 origin/main 2>/dev/null || echo origin/main)}
if [ "$(git rev-parse "$TARGET^{commit}")" = "$OLD" ]; then
  echo "Already up to date ($TARGET)."
  exit 0
fi
git -c advice.detachedHead=false checkout --quiet "$TARGET"

echo "3/4  Restarting…"
systemctl restart "$SERVICE"

echo "4/4  Checking it started…"
i=0
until health >/dev/null; do
  i=$((i + 1))
  if [ $i -ge 20 ]; then
    echo "The new version did not start. Going back to the previous version."
    journalctl -u "$SERVICE" -n 30 --no-pager || true
    git -c advice.detachedHead=false checkout --quiet "$OLD"
    systemctl restart "$SERVICE"
    exit 1
  fi
  sleep 1
done
echo "Done: $(health)"
echo "What changed: $APP_DIR/CHANGELOG.md"
